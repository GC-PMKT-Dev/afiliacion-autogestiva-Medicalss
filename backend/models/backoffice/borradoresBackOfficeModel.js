const db = require('../../config/db');

// Solicitudes de autogestión que todavía no se enviaron (polizas_borrador),
// vistas desde el backoffice: listado con avance, métricas y detalle. Las
// escribe el cliente desde el form (clientesController.borrador*); al generar
// la póliza el borrador se elimina.

/** Días sin cambios a partir de los cuales una solicitud se considera inactiva. */
const DIAS_INACTIVIDAD = 7;

const SECCIONES = ['datos', 'integrantes', 'salud', 'confirmacion', 'documentos'];

const TRAMOS = {
  '0-24': 'b.progreso < 25',
  '25-49': 'b.progreso BETWEEN 25 AND 49',
  '50-74': 'b.progreso BETWEEN 50 AND 74',
  '75-99': 'b.progreso BETWEEN 75 AND 99',
  100: 'b.progreso = 100',
};

const ORDENES = {
  recientes: 'b.updated_at DESC',
  antiguos: 'b.updated_at ASC',
  progreso_desc: 'b.progreso DESC, b.updated_at DESC',
  progreso_asc: 'b.progreso ASC, b.updated_at DESC',
  creados: 'b.created_at DESC',
};

// Borradores guardados antes de la columna `paso`: se toma de datos.step.
const PASO_SQL = "COALESCE(b.paso, CAST(JSON_VALUE(b.datos, '$.step') AS UNSIGNED))";

const SELECT_BASE = `
  SELECT
    b.id, b.cliente_id, b.cotizacion_id, b.progreso, b.progreso_detalle, ${PASO_SQL} AS paso,
    COALESCE(JSON_LENGTH(b.datos, '$.integrantes'), 0) AS integrantes,
    JSON_VALUE(b.datos, '$.terminosAceptados') AS terminos_aceptados,
    b.created_at, b.updated_at, TIMESTAMPDIFF(DAY, b.updated_at, NOW()) AS dias_inactivo,
    cl.prospecto_id, cl.nombre, cl.apellido, cl.dni, cl.telefono, cl.correo, cl.localidad, cl.ultimo_acceso_at,
    c.total_final, c.medio_pago, pl.nombre AS plan_nombre,
    (SELECT COUNT(*) FROM polizas_borrador_documentos d WHERE d.borrador_id = b.id) AS documentos
  FROM polizas_borrador b
  JOIN clientes cl ON cl.id = b.cliente_id
  LEFT JOIN cotizaciones c ON c.id = b.cotizacion_id
  LEFT JOIN planes pl ON pl.id = c.plan_id
`;

const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function parseJson(raw, fallback) {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw ?? fallback;
  } catch {
    return fallback;
  }
}

function construirFiltros({ buscar, paso, tramo, actividad, desde, hasta } = {}) {
  const where = [];
  const params = [];
  const texto = typeof buscar === 'string' ? buscar.trim() : '';
  if (texto) {
    const q = `%${texto}%`;
    where.push("(CONCAT_WS(' ', cl.nombre, cl.apellido) LIKE ? OR cl.dni LIKE ? OR cl.telefono LIKE ? OR cl.correo LIKE ?)");
    params.push(q, q, q, q);
  }
  if (['1', '2', '3', '4'].includes(String(paso))) {
    where.push(`${PASO_SQL} = ?`);
    params.push(Number(paso));
  }
  if (TRAMOS[tramo]) where.push(TRAMOS[tramo]);
  if (actividad === 'hoy') where.push('b.updated_at >= NOW() - INTERVAL 1 DAY');
  else if (actividad === 'semana') where.push(`b.updated_at >= NOW() - INTERVAL ${DIAS_INACTIVIDAD} DAY`);
  else if (actividad === 'inactivos') where.push(`b.updated_at < NOW() - INTERVAL ${DIAS_INACTIVIDAD} DAY`);
  if (esFecha(desde)) {
    where.push('b.created_at >= ?');
    params.push(`${desde} 00:00:00`);
  }
  if (esFecha(hasta)) {
    where.push('b.created_at <= ?');
    params.push(`${hasta} 23:59:59`);
  }
  return { sql: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '', params };
}

function formatear(row) {
  return {
    id: row.id,
    cliente_id: row.cliente_id,
    prospecto_id: row.prospecto_id,
    cotizacion_id: row.cotizacion_id,
    cliente: {
      nombre: row.nombre,
      apellido: row.apellido,
      dni: row.dni,
      telefono: row.telefono,
      correo: row.correo,
      localidad: row.localidad,
      ultimo_acceso_at: row.ultimo_acceso_at,
    },
    plan_nombre: row.plan_nombre || null,
    total_final: row.total_final != null ? Number(row.total_final) : null,
    medio_pago: row.medio_pago || null,
    progreso: Number(row.progreso) || 0,
    progreso_detalle: parseJson(row.progreso_detalle, null),
    paso: row.paso ? Number(row.paso) : null,
    integrantes: Number(row.integrantes) || 0,
    documentos: Number(row.documentos) || 0,
    terminos_aceptados: row.terminos_aceptados === 'true',
    dias_inactivo: Number(row.dias_inactivo) || 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const BorradoresBackOfficeModel = {
  DIAS_INACTIVIDAD,

  async listar(filtros = {}) {
    const page = Math.max(1, Number.parseInt(filtros.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(filtros.limit, 10) || 20));
    const { sql, params } = construirFiltros(filtros);
    const orden = ORDENES[filtros.orden] || ORDENES.recientes;

    const [rows] = await db.query(`${SELECT_BASE} ${sql} ORDER BY ${orden} LIMIT ? OFFSET ?`, [
      ...params,
      limit,
      (page - 1) * limit,
    ]);
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM polizas_borrador b JOIN clientes cl ON cl.id = b.cliente_id ${sql}`,
      params
    );

    return {
      data: rows.map(formatear),
      pagination: { current_page: page, per_page: limit, total, total_pages: Math.ceil(total / limit) },
    };
  },

  /**
   * Métricas de avance de las solicitudes en curso. `desde`/`hasta` filtran por
   * fecha de inicio del borrador y de envío de las solicitudes de autogestión.
   */
  async metricas({ desde, hasta } = {}) {
    const { sql, params } = construirFiltros({ desde, hasta });
    const [rows] = await db.query(
      `SELECT b.progreso, b.progreso_detalle, ${PASO_SQL} AS paso,
         b.updated_at >= NOW() - INTERVAL 1 DAY AS activo_24h,
         b.updated_at < NOW() - INTERVAL ${DIAS_INACTIVIDAD} DAY AS inactivo
       FROM polizas_borrador b ${sql}`,
      params
    );

    // Solicitudes de autogestión ya enviadas: sin vendedor que la cargó y con
    // prospecto del alta self-service (mismo criterio que el filtro de origen).
    const wherePol = ['p.deleted_at IS NULL', 'p.created_by IS NULL', "pr.origen = 'Autogestión Web'"];
    const paramsPol = [];
    if (esFecha(desde)) {
      wherePol.push('p.created_at >= ?');
      paramsPol.push(`${desde} 00:00:00`);
    }
    if (esFecha(hasta)) {
      wherePol.push('p.created_at <= ?');
      paramsPol.push(`${hasta} 23:59:59`);
    }
    const [[{ enviadas }]] = await db.query(
      `SELECT COUNT(*) AS enviadas FROM polizas p JOIN prospectos pr ON pr.id = p.prospecto_id WHERE ${wherePol.join(' AND ')}`,
      paramsPol
    );

    const porTramo = Object.keys(TRAMOS).map((tramo) => ({ tramo, cantidad: 0 }));
    const indiceTramo = (p) => (p >= 100 ? 4 : p >= 75 ? 3 : p >= 50 ? 2 : p >= 25 ? 1 : 0);
    const porPaso = [1, 2, 3, 4].map((paso) => ({ paso, cantidad: 0 }));
    const sumas = {};
    const cuentas = {};
    let sumaProgreso = 0;
    let listos = 0;
    let inactivos = 0;
    let activos24h = 0;

    for (const r of rows) {
      const progreso = Number(r.progreso) || 0;
      sumaProgreso += progreso;
      porTramo[indiceTramo(progreso)].cantidad++;
      if (progreso === 100) listos++;
      if (Number(r.inactivo)) inactivos++;
      if (Number(r.activo_24h)) activos24h++;
      const paso = Number(r.paso);
      if (paso >= 1 && paso <= 4) porPaso[paso - 1].cantidad++;
      const detalle = parseJson(r.progreso_detalle, null);
      if (!detalle) continue;
      for (const seccion of SECCIONES) {
        const pct = Number(detalle[seccion]?.porcentaje);
        if (!Number.isFinite(pct)) continue;
        sumas[seccion] = (sumas[seccion] || 0) + pct;
        cuentas[seccion] = (cuentas[seccion] || 0) + 1;
      }
    }

    const activos = rows.length;
    const totalEnviadas = Number(enviadas) || 0;
    return {
      activos,
      progreso_promedio: activos > 0 ? Math.round(sumaProgreso / activos) : 0,
      listos,
      inactivos,
      activos_24h: activos24h,
      dias_inactividad: DIAS_INACTIVIDAD,
      por_tramo: porTramo,
      por_paso: porPaso,
      por_seccion: Object.fromEntries(
        SECCIONES.map((s) => [s, cuentas[s] ? Math.round(sumas[s] / cuentas[s]) : null])
      ),
      enviadas: totalEnviadas,
      tasa_finalizacion:
        activos + totalEnviadas > 0 ? Math.round((totalEnviadas / (activos + totalEnviadas)) * 100) : null,
    };
  },

  async obtenerDetalle(id) {
    const [rows] = await db.query(`${SELECT_BASE} WHERE b.id = ? LIMIT 1`, [id]);
    if (rows.length === 0) return null;
    const borrador = formatear(rows[0]);
    const [[{ datos }]] = await db.query('SELECT datos FROM polizas_borrador WHERE id = ?', [id]);
    const [documentos] = await db.query(
      'SELECT id, slot, nombre_original, tipo_mime, tamano_bytes, created_at FROM polizas_borrador_documentos WHERE borrador_id = ? ORDER BY id',
      [id]
    );
    let cotizacionDetalles = [];
    if (borrador.cotizacion_id) {
      [cotizacionDetalles] = await db.query(
        'SELECT persona, vinculo, edad, precio_final FROM cotizaciones_detalles WHERE cotizacion_id = ? ORDER BY id',
        [borrador.cotizacion_id]
      );
    }
    return { ...borrador, datos: parseJson(datos, {}), documentos, cotizacion_detalles: cotizacionDetalles };
  },

  async obtenerDocumento(borradorId, documentoId) {
    const [rows] = await db.query(
      'SELECT * FROM polizas_borrador_documentos WHERE id = ? AND borrador_id = ? LIMIT 1',
      [documentoId, borradorId]
    );
    return rows[0] || null;
  },

  async obtenerClienteId(borradorId) {
    const [rows] = await db.query('SELECT cliente_id FROM polizas_borrador WHERE id = ? LIMIT 1', [borradorId]);
    return rows[0]?.cliente_id ?? null;
  },
};

module.exports = BorradoresBackOfficeModel;
