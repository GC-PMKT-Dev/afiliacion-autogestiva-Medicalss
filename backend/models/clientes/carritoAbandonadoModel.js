const db = require('../../config/db');

// Carrito abandonado de la autogestión web — ver
// migrations/20261216_create_carrito_abandonado_envios.sql y
// jobs/carritoAbandonadoJob.js.
//
// Dónde está cada dato del lead a lo largo del funnel:
//   POST /clientes/iniciar     -> clientes (nombre, apellido, teléfono, email, localidad)
//   POST /clientes/validar-codigo -> clientes.telefono_verificado = 1
//   POST /clientes/cotizar     -> prospectos + cotizaciones (clientes.prospecto_id)
//   PUT  /clientes/borrador    -> polizas_borrador (paso 1-4, progreso)
//   POST /clientes/polizas     -> polizas  ==> conversión, deja de ser abandono
//
// La "última actividad" es la más reciente entre clientes.updated_at (alta,
// reenvío de código, validación, ingreso), la última cotización y el último
// autoguardado del borrador. Se mide desde ahí y no desde el alta para no
// marcar a alguien que lleva más de una hora completando la solicitud.

const SQL_ULTIMA_ACTIVIDAD = `GREATEST(
  c.updated_at,
  COALESCE(pb.updated_at, c.updated_at),
  COALESCE((SELECT MAX(co.fecha) FROM cotizaciones co WHERE co.prospecto_id = c.prospecto_id), c.updated_at)
)`;

const SQL_TIENE_POLIZA = `EXISTS(
  SELECT 1 FROM polizas p WHERE p.prospecto_id = c.prospecto_id AND p.deleted_at IS NULL
)`;

// Estado de la asignación vigente del prospecto (la misma que toma
// autogestionNotificacionesService.vendedorAsignado).
const SQL_ESTADO_ASIGNACION = `(
  SELECT a.estado FROM asignaciones a
  WHERE a.id_prospecto = c.prospecto_id
  ORDER BY a.fecha_estado DESC, a.id DESC LIMIT 1
)`;

// Estados (de prospectos o de la asignación) que indican que el lead ya se
// resolvió por otra vía: venta o póliza en curso con el vendedor, o descartado.
// Con cualquiera de ellos el lead no es un carrito abandonado.
const ESTADOS_RESUELTOS = [
  'Venta',
  'Póliza generada',
  'Póliza enviada a supervisor',
  'Póliza pendiente a firma',
  'Póliza firmada',
  'No Interesado',
  'Fuera de zona',
  'Fuera de edad',
  'Preexistencia',
  'Reafiliación',
  'prueba interna',
  'Ya es socio',
  'Busca otra Cobertura',
  'Teléfono erróneo',
  'No le interesa (económico)',
  'No le interesa cartilla',
  'No busca cobertura médica',
  'Dato repetido',
];

// Inicio de la jornada hábil de hoy (09:00 de Buenos Aires, UTC-3 fijo) llevado
// a la zona horaria de la base, que es la de los timestamps guardados con NOW().
// El parámetro es ese instante en UTC ('YYYY-MM-DD 12:00:00').
const SQL_INICIO_JORNADA = `(CAST(? AS DATETIME) + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE)`;

function pasoAbandonado(row) {
  if (!row.telefono_verificado) return 'verificacion_telefono';
  if (!row.prospecto_id) return 'cotizacion';
  if (!row.borrador_id) return 'seleccion_plan';
  return 'solicitud';
}

function armarPayload(row) {
  return {
    evento: 'carrito_abandonado',
    origen: 'Autogestión Web',
    cliente_id: row.cliente_id,
    prospecto_id: row.prospecto_id || null,
    nombre: row.nombre,
    apellido: row.apellido,
    telefono: row.telefono,
    telefono_verificado: Boolean(row.telefono_verificado),
    email: row.correo || null,
    dni: row.dni || null,
    localidad: row.localidad,
    paso: pasoAbandonado(row),
    // Sólo con borrador: paso del form de solicitud (1-4) y % completado.
    solicitud_paso: row.borrador_paso ?? null,
    solicitud_progreso: row.borrador_id ? row.borrador_progreso : null,
    edad: row.edad ?? null,
    prospecto_estado: row.prospecto_estado || null,
    asignacion_estado: row.asignacion_estado || null,
    planes_cotizados: Number(row.planes_cotizados) || 0,
    // Plan elegido en la solicitud (borrador). Sin borrador, no hay elección.
    cotizacion_elegida: row.cot_id
      ? {
          cotizacion_id: row.cot_id,
          plan: row.cot_plan,
          total_final: Number(row.cot_total_final),
          medio_pago: row.cot_medio_pago || null,
        }
      : null,
    registrado_at: row.registrado_at,
    ultima_actividad_at: row.ultima_actividad_at,
  };
}

const CarritoAbandonadoModel = {
  /**
   * Clientes sin póliza ni estado resuelto, con >= `minutos` HÁBILES sin
   * actividad, dados de alta en las últimas `ventanaHoras` (para no informar
   * leads históricos al activarlo) y que todavía no tienen fila en
   * carrito_abandonado_envios.
   *
   * Minutos hábiles (misma regla que la reasignación automática de cober360):
   * si la última actividad es anterior a las 09:00 de hoy (noche, fin de semana
   * o feriado), se cuenta desde las 09:00 de hoy. `inicioJornadaUtc` es ese
   * instante en UTC; el job sólo llama a detectar() en horario hábil.
   */
  async detectar({ minutos, ventanaHoras, soloVerificados, lote, inicioJornadaUtc }) {
    const [rows] = await db.query(
      `SELECT
         c.id AS cliente_id, c.prospecto_id, c.nombre, c.apellido, c.dni, c.telefono,
         c.correo, c.localidad, c.telefono_verificado, c.created_at AS registrado_at,
         pb.id AS borrador_id, pb.paso AS borrador_paso, pb.progreso AS borrador_progreso,
         pr.edad, pr.estado AS prospecto_estado,
         ${SQL_ESTADO_ASIGNACION} AS asignacion_estado,
         (SELECT COUNT(*) FROM cotizaciones co WHERE co.prospecto_id = c.prospecto_id) AS planes_cotizados,
         cot.id AS cot_id, cot.total_final AS cot_total_final, cot.medio_pago AS cot_medio_pago,
         pl.nombre AS cot_plan,
         ${SQL_ULTIMA_ACTIVIDAD} AS ultima_actividad_at
       FROM clientes c
       LEFT JOIN polizas_borrador pb ON pb.cliente_id = c.id
       LEFT JOIN prospectos pr ON pr.id = c.prospecto_id
       LEFT JOIN cotizaciones cot ON cot.id = pb.cotizacion_id AND cot.prospecto_id = c.prospecto_id
       LEFT JOIN planes pl ON pl.id = cot.plan_id
       LEFT JOIN carrito_abandonado_envios e ON e.cliente_id = c.id
       WHERE e.id IS NULL
         AND c.estado <> 'bloqueado'
         AND (? = 0 OR c.telefono_verificado = 1)
         AND c.created_at >= NOW() - INTERVAL ? HOUR
         AND NOT ${SQL_TIENE_POLIZA}
         AND COALESCE(pr.estado, '') NOT IN (?)
       HAVING COALESCE(asignacion_estado, '') NOT IN (?)
         AND GREATEST(ultima_actividad_at, ${SQL_INICIO_JORNADA}) <= NOW() - INTERVAL ? MINUTE
       ORDER BY ultima_actividad_at
       LIMIT ?`,
      [
        soloVerificados ? 1 : 0,
        ventanaHoras,
        ESTADOS_RESUELTOS,
        ESTADOS_RESUELTOS,
        inicioJornadaUtc,
        minutos,
        lote,
      ]
    );
    return rows.map((row) => ({
      clienteId: row.cliente_id,
      prospectoId: row.prospecto_id || null,
      paso: pasoAbandonado(row),
      ultimaActividadAt: row.ultima_actividad_at,
      payload: armarPayload(row),
    }));
  },

  /** Encola un abandono. INSERT IGNORE: si ya estaba (otra instancia), no hace nada. */
  async registrar({ clienteId, prospectoId, paso, ultimaActividadAt, payload }, estado = 'pendiente') {
    const [result] = await db.query(
      `INSERT IGNORE INTO carrito_abandonado_envios
         (cliente_id, prospecto_id, paso, estado, payload, ultima_actividad_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [clienteId, prospectoId, paso, estado, JSON.stringify(payload), ultimaActividadAt]
    );
    return result.affectedRows === 1;
  },

  /** Pendientes cuyo (re)intento ya venció. */
  async pendientes(limite) {
    const [rows] = await db.query(
      `SELECT e.id, e.cliente_id, e.intentos, e.payload, ${SQL_TIENE_POLIZA} AS tiene_poliza
       FROM carrito_abandonado_envios e
       INNER JOIN clientes c ON c.id = e.cliente_id
       WHERE e.estado = 'pendiente'
         AND (e.proximo_intento_at IS NULL OR e.proximo_intento_at <= NOW())
       ORDER BY e.id
       LIMIT ?`,
      [limite]
    );
    return rows;
  },

  async marcarEnviado(id, status, detalle) {
    await db.query(
      `UPDATE carrito_abandonado_envios
       SET estado = 'enviado', intentos = intentos + 1, respuesta_status = ?, respuesta_detalle = ?,
           enviado_at = NOW(), proximo_intento_at = NULL
       WHERE id = ?`,
      [status, detalle, id]
    );
  },

  /** Falla de envío: reintenta en `reintentoMinutos` o pasa a 'fallido' si se agotaron. */
  async marcarFalla(id, { status, detalle, agotado, reintentoMinutos }) {
    await db.query(
      `UPDATE carrito_abandonado_envios
       SET intentos = intentos + 1, respuesta_status = ?, respuesta_detalle = ?,
           estado = IF(?, 'fallido', 'pendiente'),
           proximo_intento_at = IF(?, NULL, NOW() + INTERVAL ? MINUTE)
       WHERE id = ?`,
      [status, detalle, agotado ? 1 : 0, agotado ? 1 : 0, reintentoMinutos, id]
    );
  },

  async marcarDescartado(id) {
    await db.query(
      `UPDATE carrito_abandonado_envios
       SET estado = 'descartado', proximo_intento_at = NULL, respuesta_detalle = 'Generó la póliza antes del envío'
       WHERE id = ?`,
      [id]
    );
  },
};

module.exports = CarritoAbandonadoModel;
