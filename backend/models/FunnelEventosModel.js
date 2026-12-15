const db = require('../config/db');

/**
 * Eventos del funnel de autogestión (pestaña «Mapa caliente» del admin).
 *
 * Los manda el navegador del lead (lib/analytics.ts del front, y
 * /analytics/funnel.js en las landings estáticas). Son anónimos y se cuentan en
 * tres niveles:
 *   - entrada: cada evento «vista» (cada vez que se abre una pantalla, incluso
 *     recargando o volviendo atrás);
 *   - sesión (`sesion_id`): una visita continua; el front la corta tras 30 min sin
 *     actividad y la comparte entre pestañas;
 *   - persona (`visitante_id`): el mismo navegador (id persistente). Los eventos
 *     viejos sin visitante cuentan por su sesión.
 * NUNCA valores cargados (DNI, nombres, teléfonos, respuestas de salud).
 */

// Pasos del embudo, en orden. `pantalla` acota los eventos «vista».
const EMBUDO = [
  { key: 'landing', label: 'Vio la landing', evento: 'vista', pantalla: 'landing' },
  { key: 'iniciar', label: 'Abrió el formulario de inicio', evento: 'vista', pantalla: 'iniciar' },
  { key: 'iniciar_submit', label: 'Pidió el código', evento: 'iniciar_submit' },
  { key: 'otp_verificado', label: 'Verificó el código', evento: 'otp_verificado' },
  // Cotizó: generó una cotización, retomó una guardada o eligió un plan (elegir
  // implica haber visto la cotización; así cuenta también el historial).
  { key: 'cotizacion_generada', label: 'Cotizó', eventos: ['cotizacion_generada', 'cotizacion_retomada', 'plan_elegido'] },
  { key: 'plan_elegido', label: 'Eligió un plan', evento: 'plan_elegido' },
  { key: 'poliza_paso_datos', label: 'Solicitud · Datos', evento: 'poliza_paso_datos' },
  { key: 'poliza_paso_integrantes', label: 'Solicitud · Integrantes', evento: 'poliza_paso_integrantes' },
  { key: 'poliza_paso_salud', label: 'Solicitud · Salud', evento: 'poliza_paso_salud' },
  { key: 'poliza_paso_resumen', label: 'Solicitud · Resumen', evento: 'poliza_paso_resumen' },
  { key: 'poliza_generada', label: 'Envió la solicitud', evento: 'poliza_generada' },
];

// Orden de las pantallas en la tabla de calor (las que no estén van al final).
const ORDEN_PANTALLAS = [
  'landing',
  'iniciar',
  'verificar',
  'continuar',
  'cotizador',
  'poliza:datos',
  'poliza:integrantes',
  'poliza:salud',
  'poliza:resumen',
  'poliza:enviada',
  'poliza:documentos_pendientes',
  'terminos',
  'estado',
  'consultar',
  'acceso',
];

// Pantallas del alta, en orden: para saber hasta dónde llegó cada recorrido.
const PANTALLAS_ALTA = [
  'landing',
  'iniciar',
  'verificar',
  'cotizador',
  'poliza:datos',
  'poliza:integrantes',
  'poliza:salud',
  'poliza:resumen',
  'poliza:enviada',
];

const EVENTOS_ERROR = ['iniciar_error', 'otp_error', 'cotizacion_error', 'poliza_error'];

// Tiempos por encima de esto (pestaña olvidada abierta) no cuentan para el promedio.
const TIEMPO_MAX_MS = 30 * 60 * 1000;

// Persona = visitante; eventos anteriores a medir visitantes cuentan por su sesión.
const PERSONA = 'COALESCE(visitante_id, sesion_id)';

// Abandono real: salir de la página sin volver a abrir una pantalla de la misma
// sesión en los 30 s siguientes. Al recargar (o ir atrás/adelante) el navegador
// también avisa que se fue, pero enseguida llega una «vista» nueva: no es abandono.
// Se aplica al leer, así corrige también los eventos ya guardados.
const VENTANA_REGRESO_S = 30;
const ABANDONO_REAL = `(evento = 'abandono' AND NOT EXISTS (
    SELECT 1 FROM funnel_eventos regreso
     WHERE regreso.sesion_id = funnel_eventos.sesion_id
       AND regreso.evento = 'vista'
       AND regreso.creado_at BETWEEN funnel_eventos.creado_at
                                 AND funnel_eventos.creado_at + INTERVAL ${VENTANA_REGRESO_S} SECOND))`;

let tablaLista = null;

class FunnelEventosModel {
  static EMBUDO = EMBUDO;

  static asegurarTabla() {
    if (!tablaLista) {
      tablaLista = (async () => {
        await db.query(`
          CREATE TABLE IF NOT EXISTS funnel_eventos (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            sesion_id VARCHAR(40) NOT NULL,
            visitante_id VARCHAR(40) NULL,
            evento VARCHAR(40) NOT NULL,
            pantalla VARCHAR(60) NULL,
            campo VARCHAR(100) NULL,
            etiqueta VARCHAR(120) NULL,
            valor INT UNSIGNED NULL,
            motivo VARCHAR(60) NULL,
            dispositivo VARCHAR(10) NULL,
            creado_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            INDEX idx_fecha (creado_at),
            INDEX idx_evento_fecha (evento, creado_at),
            INDEX idx_sesion (sesion_id, creado_at),
            INDEX idx_visitante (visitante_id, creado_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
        // Tabla creada antes de medir personas: se le agrega la columna.
        const [cols] = await db.query("SHOW COLUMNS FROM funnel_eventos LIKE 'visitante_id'");
        if (!cols.length) {
          await db.query(
            'ALTER TABLE funnel_eventos ADD COLUMN visitante_id VARCHAR(40) NULL AFTER sesion_id, ADD INDEX idx_visitante (visitante_id, creado_at)',
          );
        }
        // Mapa visual: dónde cayó el clic (milésimos dentro del elemento tocado) y
        // el ancho de la pantalla. Los clics viejos quedan en NULL (se dibujan al centro).
        const [pos] = await db.query("SHOW COLUMNS FROM funnel_eventos LIKE 'pos_x'");
        if (!pos.length) {
          await db.query(
            'ALTER TABLE funnel_eventos ADD COLUMN pos_x SMALLINT UNSIGNED NULL, ADD COLUMN pos_y SMALLINT UNSIGNED NULL, ADD COLUMN ancho_vista SMALLINT UNSIGNED NULL',
          );
        }
      })().catch((err) => {
        tablaLista = null; // se reintenta en la próxima llamada
        throw err;
      });
    }
    return tablaLista;
  }

  /**
   * Inserta una tanda de eventos ya validados. `ocurrido_s` = momento real del
   * evento en el navegador (epoch en segundos); sin él, la hora de llegada.
   */
  static async insertar(eventos) {
    if (!eventos.length) return;
    await this.asegurarTabla();
    const fila = '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(FROM_UNIXTIME(?), NOW(3)))';
    await db.query(
      `INSERT INTO funnel_eventos
         (sesion_id, visitante_id, evento, pantalla, campo, etiqueta, valor, motivo, dispositivo,
          pos_x, pos_y, ancho_vista, creado_at)
       VALUES ${eventos.map(() => fila).join(', ')}`,
      eventos.flatMap((e) => [
        e.sesion_id,
        e.visitante_id,
        e.evento,
        e.pantalla,
        e.campo,
        e.etiqueta,
        e.valor,
        e.motivo,
        e.dispositivo,
        e.pos_x ?? null,
        e.pos_y ?? null,
        e.ancho_vista ?? null,
        e.ocurrido_s,
      ]),
    );
  }

  /**
   * Todo lo que muestra la pestaña «Mapa caliente» para un período.
   * @param {{ desde: string, hasta: string, dispositivo?: 'mobile'|'desktop' }} f  fechas YYYY-MM-DD (hasta inclusive)
   */
  static async resumen({ desde, hasta, dispositivo }) {
    await this.asegurarTabla();

    // Filtro común: [desde, hasta + 1 día) y dispositivo opcional.
    const where = ['creado_at >= ?', 'creado_at < DATE_ADD(?, INTERVAL 1 DAY)'];
    const params = [desde, hasta];
    if (dispositivo) {
      where.push('dispositivo = ?');
      params.push(dispositivo);
    }
    const W = where.join(' AND ');
    // `antes`: parámetros de placeholders que aparecen ANTES del WHERE en el SQL.
    const q = async (sql, { antes = [], despues = [] } = {}) =>
      (await db.query(sql, [...antes, ...params, ...despues]))[0];
    const enErrores = EVENTOS_ERROR.map(() => '?').join(',');

    const [
      porEvento,
      vistasPorPantalla,
      senales,
      tiempos,
      faltantes,
      lentos,
      abandonoCampos,
      errores,
      dispositivos,
      serie,
      totales,
      recorridos,
    ] = await Promise.all([
      // Por evento: veces, sesiones y personas (embudo).
      q(`SELECT evento, COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones, COUNT(DISTINCT ${PERSONA}) AS personas
           FROM funnel_eventos WHERE ${W}
          GROUP BY evento`),
      q(`SELECT pantalla, COUNT(*) AS entradas, COUNT(DISTINCT sesion_id) AS sesiones, COUNT(DISTINCT ${PERSONA}) AS personas
           FROM funnel_eventos WHERE ${W} AND evento = 'vista' AND pantalla IS NOT NULL
          GROUP BY pantalla`),
      // Señales de fricción por pantalla.
      q(
        `SELECT pantalla,
                COUNT(DISTINCT CASE WHEN ${ABANDONO_REAL} THEN sesion_id END) AS abandonos,
                SUM(evento = 'recarga') AS recargas,
                SUM(evento IN (${enErrores})) AS errores,
                SUM(evento = 'poliza_paso_incompleto') AS bloqueos_siguiente,
                SUM(evento = 'campo_lento') AS campos_lentos,
                COUNT(DISTINCT CASE WHEN evento = 'pestana_oculta' THEN sesion_id END) AS salio_de_pestana
           FROM funnel_eventos WHERE ${W} AND pantalla IS NOT NULL
          GROUP BY pantalla`,
        { antes: EVENTOS_ERROR },
      ),
      // El front informa el tiempo activo por tramos (cambio de pantalla, pestaña
      // oculta, cierre): se suma por sesión y pantalla, y se promedia entre sesiones.
      q(`SELECT pantalla, AVG(total_ms) AS promedio_ms, COUNT(*) AS muestras
           FROM (SELECT sesion_id, pantalla, SUM(valor) AS total_ms
                   FROM funnel_eventos WHERE ${W} AND evento = 'tiempo_pantalla' AND pantalla IS NOT NULL
                  GROUP BY sesion_id, pantalla) t
          WHERE total_ms <= ${TIEMPO_MAX_MS}
          GROUP BY pantalla`),
      q(`SELECT pantalla, campo, MAX(etiqueta) AS etiqueta, COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND evento = 'campo_faltante' AND campo IS NOT NULL
          GROUP BY pantalla, campo ORDER BY sesiones DESC, veces DESC LIMIT 15`),
      q(`SELECT pantalla, campo, MAX(etiqueta) AS etiqueta, COUNT(*) AS veces, AVG(LEAST(valor, ${TIEMPO_MAX_MS})) AS promedio_ms
           FROM funnel_eventos WHERE ${W} AND evento = 'campo_lento' AND campo IS NOT NULL
          GROUP BY pantalla, campo ORDER BY veces DESC, promedio_ms DESC LIMIT 15`),
      q(`SELECT pantalla, campo, MAX(etiqueta) AS etiqueta, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND ${ABANDONO_REAL} AND campo IS NOT NULL
          GROUP BY pantalla, campo ORDER BY sesiones DESC LIMIT 15`),
      q(
        `SELECT evento, pantalla, COALESCE(motivo, 'sin_motivo') AS motivo, COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND evento IN (${enErrores})
          GROUP BY evento, pantalla, motivo ORDER BY veces DESC LIMIT 20`,
        { despues: EVENTOS_ERROR },
      ),
      q(`SELECT COALESCE(dispositivo, 'desconocido') AS dispositivo, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W}
          GROUP BY dispositivo`),
      q(`SELECT DATE_FORMAT(creado_at, '%Y-%m-%d') AS fecha,
                SUM(evento = 'vista' AND pantalla = 'landing') AS entradas_landing,
                COUNT(DISTINCT sesion_id) AS sesiones,
                COUNT(DISTINCT CASE WHEN evento = 'poliza_generada' THEN sesion_id END) AS solicitudes
           FROM funnel_eventos WHERE ${W}
          GROUP BY fecha ORDER BY fecha`),
      q(`SELECT COUNT(DISTINCT sesion_id) AS sesiones,
                COUNT(DISTINCT ${PERSONA}) AS personas,
                SUM(evento = 'vista' AND pantalla = 'landing') AS entradas_landing,
                SUM(evento = 'vista') AS entradas
           FROM funnel_eventos WHERE ${W}`),
      // Últimos recorridos (una fila por sesión) para revisarlos de punta a punta.
      q(
        `SELECT sesion_id,
                MAX(visitante_id) AS visitante_id,
                MIN(creado_at) AS inicio,
                MAX(creado_at) AS fin,
                MAX(dispositivo) AS dispositivo,
                GROUP_CONCAT(CASE WHEN evento = 'vista' THEN pantalla END ORDER BY creado_at, id SEPARATOR '>') AS pantallas,
                SUM(evento = 'poliza_generada') > 0 AS completo,
                SUM(evento IN (${enErrores})) AS errores,
                SUM(evento = 'poliza_paso_incompleto') AS bloqueos_siguiente
           FROM funnel_eventos WHERE ${W}
          GROUP BY sesion_id
          ORDER BY fin DESC
          LIMIT 30`,
        { antes: EVENTOS_ERROR },
      ),
    ]);

    const num = (v) => Number(v) || 0;

    // Pasos del embudo que cuentan varios eventos: sesiones distintas entre todos ellos.
    const pasosMultiples = EMBUDO.filter((p) => p.eventos);
    const multiples = await Promise.all(
      pasosMultiples.map((p) =>
        q(
          `SELECT COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones, COUNT(DISTINCT ${PERSONA}) AS personas
             FROM funnel_eventos WHERE ${W} AND evento IN (${p.eventos.map(() => '?').join(',')})`,
          { despues: p.eventos },
        ),
      ),
    );
    const multiplesMap = new Map(pasosMultiples.map((p, i) => [p.key, multiples[i][0]]));

    // ── Embudo ──────────────────────────────────────────────────────────────
    const porEventoMap = new Map(porEvento.map((r) => [r.evento, r]));
    const vistasMap = new Map(vistasPorPantalla.map((r) => [r.pantalla, r]));
    const embudo = EMBUDO.map((paso) => {
      const r = paso.pantalla
        ? vistasMap.get(paso.pantalla)
        : paso.eventos
          ? multiplesMap.get(paso.key)
          : porEventoMap.get(paso.evento);
      return {
        key: paso.key,
        label: paso.label,
        sesiones: num(r?.sesiones),
        personas: num(r?.personas),
        // Entradas: cuántas veces pasó (recargas, reintentos y volver atrás incluidos).
        entradas: num(paso.pantalla ? r?.entradas : r?.veces),
      };
    });
    // Base: el primer paso con datos (en testing se puede entrar directo a /iniciar).
    const base = embudo.find((p) => p.sesiones > 0)?.sesiones || 0;
    embudo.forEach((p, i) => {
      const previo = i > 0 ? embudo[i - 1].sesiones : null;
      p.porcentaje_inicio = base ? Math.round((p.sesiones / base) * 1000) / 10 : 0;
      p.caida_vs_anterior =
        previo && previo > 0 ? Math.round(((previo - p.sesiones) / previo) * 1000) / 10 : null;
    });

    // ── Tabla de calor por pantalla ─────────────────────────────────────────
    const pantallas = new Map();
    const fila = (pantalla) => {
      if (!pantallas.has(pantalla)) {
        pantallas.set(pantalla, {
          pantalla,
          entradas: 0,
          vistas: 0, // sesiones que la vieron
          personas: 0,
          tiempo_promedio_s: null,
          abandonos: 0,
          abandono_pct: null,
          recargas: 0,
          errores: 0,
          bloqueos_siguiente: 0,
          campos_lentos: 0,
          salio_de_pestana: 0,
        });
      }
      return pantallas.get(pantalla);
    };
    vistasPorPantalla.forEach((r) => {
      const f = fila(r.pantalla);
      f.entradas = num(r.entradas);
      f.vistas = num(r.sesiones);
      f.personas = num(r.personas);
    });
    senales.forEach((r) => {
      const f = fila(r.pantalla);
      f.abandonos = num(r.abandonos);
      f.recargas = num(r.recargas);
      f.errores = num(r.errores);
      f.bloqueos_siguiente = num(r.bloqueos_siguiente);
      f.campos_lentos = num(r.campos_lentos);
      f.salio_de_pestana = num(r.salio_de_pestana);
    });
    tiempos.forEach((r) => (fila(r.pantalla).tiempo_promedio_s = Math.round(num(r.promedio_ms) / 100) / 10));
    const filasPantallas = [...pantallas.values()]
      .map((f) => ({ ...f, abandono_pct: f.vistas ? Math.round((f.abandonos / f.vistas) * 1000) / 10 : null }))
      .sort((a, b) => {
        const ia = ORDEN_PANTALLAS.indexOf(a.pantalla);
        const ib = ORDEN_PANTALLAS.indexOf(b.pantalla);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.pantalla.localeCompare(b.pantalla);
      });

    // ── Recorridos ──────────────────────────────────────────────────────────
    const segundos = (a, b) =>
      Math.max(0, Math.round((new Date(String(b).replace(' ', 'T')) - new Date(String(a).replace(' ', 'T'))) / 1000));
    const listaRecorridos = recorridos.map((r) => {
      // Pantallas en orden, sin repetir consecutivas («landing > landing» = 1 paso, 2 entradas).
      const vistas = (r.pantallas || '').split('>').filter(Boolean);
      const camino = vistas.filter((p, i) => p !== vistas[i - 1]);
      const masLejos = camino.reduce((max, p) => Math.max(max, PANTALLAS_ALTA.indexOf(p)), -1);
      return {
        sesion_id: r.sesion_id,
        sesion: String(r.sesion_id).slice(0, 6),
        persona: r.visitante_id ? String(r.visitante_id).slice(0, 6) : null,
        inicio: r.inicio,
        duracion_s: segundos(r.inicio, r.fin),
        dispositivo: r.dispositivo,
        camino,
        entradas: vistas.length,
        llego_a: masLejos >= 0 ? PANTALLAS_ALTA[masLejos] : null,
        completo: num(r.completo) > 0,
        errores: num(r.errores),
        bloqueos_siguiente: num(r.bloqueos_siguiente),
      };
    });

    const t = totales[0] || {};
    const sesiones = num(t.sesiones);
    const iniciaron = embudo.find((p) => p.key === 'iniciar')?.sesiones || 0;
    const solicitudes = embudo.find((p) => p.key === 'poliza_generada')?.sesiones || 0;
    const critica = filasPantallas
      .filter((f) => f.vistas >= 3 && f.abandono_pct !== null)
      .sort((a, b) => b.abandono_pct - a.abandono_pct)[0];

    return {
      periodo: { desde, hasta, dispositivo: dispositivo || null },
      kpis: {
        entradas_landing: num(t.entradas_landing),
        entradas: num(t.entradas),
        personas: num(t.personas),
        sesiones,
        iniciaron,
        solicitudes,
        conversion_pct: base ? Math.round((solicitudes / base) * 1000) / 10 : 0,
        pantalla_critica: critica ? { pantalla: critica.pantalla, abandono_pct: critica.abandono_pct } : null,
      },
      embudo,
      pantallas: filasPantallas,
      recorridos: listaRecorridos,
      campos: {
        faltantes: faltantes.map((r) => ({ ...r, veces: num(r.veces), sesiones: num(r.sesiones) })),
        lentos: lentos.map((r) => ({
          pantalla: r.pantalla,
          campo: r.campo,
          etiqueta: r.etiqueta,
          veces: num(r.veces),
          promedio_s: Math.round(num(r.promedio_ms) / 1000),
        })),
        abandono: abandonoCampos.map((r) => ({ ...r, sesiones: num(r.sesiones) })),
      },
      errores: errores.map((r) => ({ ...r, veces: num(r.veces), sesiones: num(r.sesiones) })),
      dispositivos: dispositivos.map((r) => ({ dispositivo: r.dispositivo, sesiones: num(r.sesiones) })),
      serie: serie.map((r) => ({
        fecha: r.fecha,
        entradas_landing: num(r.entradas_landing),
        sesiones: num(r.sesiones),
        solicitudes: num(r.solicitudes),
      })),
    };
  }

  /**
   * Detalle de una pantalla: cada botón/enlace clickeado, clicks sin acción,
   * cada campo (tiempo con el foco y cómo quedó), tiempos en la pantalla y
   * esperas del servidor.
   */
  static async detallePantalla({ desde, hasta, dispositivo, pantalla }) {
    await this.asegurarTabla();
    const where = ['creado_at >= ?', 'creado_at < DATE_ADD(?, INTERVAL 1 DAY)', 'pantalla = ?'];
    const params = [desde, hasta, pantalla];
    if (dispositivo) {
      where.push('dispositivo = ?');
      params.push(dispositivo);
    }
    const W = where.join(' AND ');
    const q = async (sql) => (await db.query(sql, params))[0];
    const num = (v) => Number(v) || 0;

    const [base, clicks, sinAccion, campos, tiempos, esperas, faltantes] = await Promise.all([
      q(`SELECT SUM(evento = 'vista') AS entradas,
                COUNT(DISTINCT CASE WHEN evento = 'vista' THEN sesion_id END) AS sesiones,
                COUNT(DISTINCT CASE WHEN evento = 'vista' THEN ${PERSONA} END) AS personas,
                SUM(evento = 'click') AS clicks,
                SUM(evento = 'click_sin_accion') AS clicks_sin_accion,
                COUNT(DISTINCT CASE WHEN ${ABANDONO_REAL} THEN sesion_id END) AS abandonos,
                SUM(evento = 'recarga') AS recargas
           FROM funnel_eventos WHERE ${W}`),
      q(`SELECT campo, MAX(etiqueta) AS etiqueta, MAX(motivo) AS tipo, COUNT(*) AS clicks, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND evento = 'click'
          GROUP BY campo ORDER BY clicks DESC, sesiones DESC LIMIT 60`),
      q(`SELECT COALESCE(etiqueta, '') AS etiqueta, COUNT(*) AS clicks, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND evento = 'click_sin_accion'
          GROUP BY etiqueta ORDER BY clicks DESC LIMIT 20`),
      // Campos en el orden en que se suelen completar (primera aparición).
      q(`SELECT campo, MAX(etiqueta) AS etiqueta, MIN(id) AS orden, COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones,
                AVG(CASE WHEN motivo <> 'archivo_cargado' THEN LEAST(valor, ${TIEMPO_MAX_MS}) END) AS promedio_ms,
                MAX(CASE WHEN motivo <> 'archivo_cargado' THEN LEAST(valor, ${TIEMPO_MAX_MS}) END) AS maximo_ms,
                SUM(motivo = 'completado') AS completado,
                SUM(motivo = 'corregido') AS corregido,
                SUM(motivo = 'vacio') AS vacio,
                SUM(motivo = 'con_error') AS con_error,
                SUM(motivo = 'sin_cambios') AS sin_cambios,
                SUM(motivo = 'archivo_cargado') AS archivos
           FROM funnel_eventos WHERE ${W} AND evento = 'campo'
          GROUP BY campo ORDER BY orden LIMIT 80`),
      q(`SELECT sesion_id, SUM(valor) AS total_ms
           FROM funnel_eventos WHERE ${W} AND evento = 'tiempo_pantalla'
          GROUP BY sesion_id`),
      q(`SELECT campo AS endpoint, COUNT(*) AS veces, AVG(valor) AS promedio_ms, MAX(valor) AS maximo_ms,
                SUM(motivo NOT LIKE '2%') AS errores
           FROM funnel_eventos WHERE ${W} AND evento = 'espera_api'
          GROUP BY campo ORDER BY veces DESC LIMIT 20`),
      q(`SELECT campo, MAX(etiqueta) AS etiqueta, COUNT(*) AS veces, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND evento = 'campo_faltante'
          GROUP BY campo ORDER BY sesiones DESC, veces DESC LIMIT 30`),
    ]);

    // Tiempo activo por sesión en la pantalla: promedio, mediana, p90 y máximo.
    const ms = tiempos
      .map((r) => num(r.total_ms))
      .filter((v) => v > 0 && v <= TIEMPO_MAX_MS)
      .sort((a, b) => a - b);
    const percentil = (p) => (ms.length ? ms[Math.min(ms.length - 1, Math.floor(p * ms.length))] : null);
    const aSeg = (v) => (v === null || v === undefined ? null : Math.round(v / 100) / 10);
    const b = base[0] || {};

    return {
      pantalla,
      entradas: num(b.entradas),
      sesiones: num(b.sesiones),
      personas: num(b.personas),
      abandonos: num(b.abandonos),
      recargas: num(b.recargas),
      total_clicks: num(b.clicks),
      clicks_sin_accion: num(b.clicks_sin_accion),
      tiempo: {
        muestras: ms.length,
        promedio_s: ms.length ? aSeg(ms.reduce((a, v) => a + v, 0) / ms.length) : null,
        mediana_s: aSeg(percentil(0.5)),
        p90_s: aSeg(percentil(0.9)),
        maximo_s: ms.length ? aSeg(ms[ms.length - 1]) : null,
      },
      clicks: clicks.map((r) => ({
        campo: r.campo,
        etiqueta: r.etiqueta,
        tipo: r.tipo,
        clicks: num(r.clicks),
        sesiones: num(r.sesiones),
      })),
      sin_accion: sinAccion.map((r) => ({ etiqueta: r.etiqueta || null, clicks: num(r.clicks), sesiones: num(r.sesiones) })),
      campos: campos.map((r) => ({
        campo: r.campo,
        etiqueta: r.etiqueta,
        veces: num(r.veces),
        sesiones: num(r.sesiones),
        promedio_s: aSeg(r.promedio_ms === null ? null : num(r.promedio_ms)),
        maximo_s: aSeg(r.maximo_ms === null ? null : num(r.maximo_ms)),
        completado: num(r.completado),
        corregido: num(r.corregido),
        vacio: num(r.vacio),
        con_error: num(r.con_error),
        sin_cambios: num(r.sin_cambios),
        archivos: num(r.archivos),
      })),
      esperas: esperas.map((r) => ({
        endpoint: r.endpoint,
        veces: num(r.veces),
        promedio_s: aSeg(num(r.promedio_ms)),
        maximo_s: aSeg(num(r.maximo_ms)),
        errores: num(r.errores),
      })),
      faltantes: faltantes.map((r) => ({ ...r, veces: num(r.veces), sesiones: num(r.sesiones) })),
    };
  }

  /** Todos los eventos de una sesión, en orden, con el tiempo desde el inicio. */
  /**
   * Mapa visual de una pantalla: dónde hicieron clic (posición dentro de cada
   * elemento), clics en cosas que no hacen nada y el último campo antes de irse.
   * Los tiempos y errores por campo salen de detallePantalla().
   */
  static async visual({ desde, hasta, dispositivo, pantalla }) {
    await this.asegurarTabla();
    const where = ['creado_at >= ?', 'creado_at < DATE_ADD(?, INTERVAL 1 DAY)', 'pantalla = ?'];
    const params = [desde, hasta, pantalla];
    if (dispositivo) {
      where.push('dispositivo = ?');
      params.push(dispositivo);
    }
    const W = where.join(' AND ');
    const q = async (sql) => (await db.query(sql, params))[0];
    const num = (v) => (v === null || v === undefined ? null : Number(v));
    const [clicks, sinAccion, abandono] = await Promise.all([
      q(`SELECT campo, pos_x, pos_y, COUNT(*) AS veces
           FROM funnel_eventos WHERE ${W} AND evento = 'click' AND campo IS NOT NULL
          GROUP BY campo, pos_x, pos_y`),
      q(`SELECT campo, pos_x, pos_y, MAX(etiqueta) AS etiqueta, COUNT(*) AS veces
           FROM funnel_eventos WHERE ${W} AND evento = 'click_sin_accion'
          GROUP BY campo, pos_x, pos_y`),
      q(`SELECT campo, MAX(etiqueta) AS etiqueta, COUNT(DISTINCT sesion_id) AS sesiones
           FROM funnel_eventos WHERE ${W} AND ${ABANDONO_REAL} AND campo IS NOT NULL
          GROUP BY campo`),
    ]);
    return {
      pantalla,
      clicks: clicks.map((r) => ({ campo: r.campo, px: num(r.pos_x), py: num(r.pos_y), veces: Number(r.veces) })),
      sin_accion: sinAccion.map((r) => ({
        campo: r.campo,
        etiqueta: r.etiqueta,
        px: num(r.pos_x),
        py: num(r.pos_y),
        veces: Number(r.veces),
      })),
      abandono: abandono.map((r) => ({ campo: r.campo, etiqueta: r.etiqueta, sesiones: Number(r.sesiones) })),
    };
  }

  static async recorrido(sesion) {
    await this.asegurarTabla();
    const [rows] = await db.query(
      `SELECT evento, pantalla, campo, etiqueta, valor, motivo, dispositivo, creado_at
         FROM funnel_eventos WHERE sesion_id = ?
        ORDER BY creado_at, id LIMIT 3000`,
      [sesion],
    );
    const ms = (f) => new Date(String(f).replace(' ', 'T')).getTime();
    const t0 = rows.length ? ms(rows[0].creado_at) : 0;
    // Mismo criterio que ABANDONO_REAL: si en 30 s vuelve a abrir una pantalla, fue
    // una recarga o volver atrás, y no se muestra como abandono.
    const volvio = (i) =>
      rows.slice(i + 1).some(
        (o) => o.evento === 'vista' && ms(o.creado_at) - ms(rows[i].creado_at) <= VENTANA_REGRESO_S * 1000,
      );
    const visibles = rows.filter((r, i) => r.evento !== 'abandono' || !volvio(i));
    return {
      sesion,
      eventos: visibles.map((r) => ({
        evento: r.evento,
        pantalla: r.pantalla,
        campo: r.campo,
        etiqueta: r.etiqueta,
        valor: r.valor === null ? null : Number(r.valor),
        motivo: r.motivo,
        hora: r.creado_at,
        desde_inicio_ms: ms(r.creado_at) - t0,
      })),
    };
  }
}

module.exports = FunnelEventosModel;
