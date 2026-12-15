const axios = require('axios');
const db = require('../config/db');

/**
 * Resumen de Microsoft Clarity para la pestaña «Mapa caliente» del admin.
 *
 * Usa la Data Export API (https://www.clarity.ms/export-data/api/v1/project-live-insights):
 * sólo métricas agregadas de las últimas 24/48/72 h y como máximo 10 llamadas por
 * proyecto por día. Por eso cada respuesta se guarda en `clarity_export_cache` y
 * se refresca a lo sumo cada REFRESCO_HORAS (dos llamadas por refresco: totales
 * y desglose por URL), sin pasar de MAX_LLAMADAS_DIA.
 *
 * Los mapas de calor visuales y las grabaciones no se pueden exportar: se ven en
 * clarity.microsoft.com.
 *
 * Env: CLARITY_API_TOKEN (Clarity → Settings → Data Export → Generate new API token).
 */

const API_URL = 'https://www.clarity.ms/export-data/api/v1/project-live-insights';
const DIAS = 3;
const REFRESCO_HORAS = 6;
const MAX_LLAMADAS_DIA = 8; // margen sobre el límite de 10 de Clarity

let tablaLista = null;
let refrescando = null;
function asegurarTabla() {
  if (!tablaLista) {
    tablaLista = db
      .query(`
        CREATE TABLE IF NOT EXISTS clarity_export_cache (
          id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
          dimension VARCHAR(30) NOT NULL,
          num_dias TINYINT UNSIGNED NOT NULL,
          http_status SMALLINT NULL,
          payload LONGTEXT NULL,
          creado_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_dimension_fecha (dimension, creado_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `)
      .catch((err) => {
        tablaLista = null;
        throw err;
      });
  }
  return tablaLista;
}

// Misma convención que pantallaActual() del front (lib/analytics.ts).
function pantallaDesdeUrl(url) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/autogestion(?:\/([^/?#]+))?/);
    if (!m) return null;
    const base = m[1] || 'landing';
    const paso = u.searchParams.get('paso');
    return paso ? `${base}:${paso}` : base;
  } catch {
    return null;
  }
}

// Clave interna por métrica de Clarity y campos candidatos (la API no documenta
// todos los nombres: se toma el primero que venga numérico).
const METRICAS = {
  Traffic: { key: 'sesiones', campos: ['totalSessionCount', 'sessionsCount'] },
  'Dead Click Count': { key: 'dead_clicks', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Rage Click Count': { key: 'rage_clicks', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Quickback Click': { key: 'quickbacks', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Excessive Scroll': { key: 'scroll_excesivo', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Script Error Count': { key: 'errores_js', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Error Click Count': { key: 'clicks_con_error', campos: ['subTotal', 'sessionsCount'], pct: true },
  'Scroll Depth': { key: 'scroll_promedio_pct', campos: ['averageScrollDepth', 'avgScrollDepth', 'scrollDepth'] },
  'Engagement Time': { key: 'tiempo_activo_s', campos: ['activeTime', 'totalTime'] },
};

const numero = (v) => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};
const primerNumero = (fila, campos) => {
  for (const c of campos) {
    const n = numero(fila[c]);
    if (n !== null) return n;
  }
  return null;
};

/** Totales del proyecto (respuesta sin dimensión). */
function parsearTotales(payload) {
  const totales = {};
  for (const m of Array.isArray(payload) ? payload : []) {
    const def = METRICAS[m.metricName];
    const fila = Array.isArray(m.information) ? m.information[0] : null;
    if (!def || !fila) continue;
    totales[def.key] = primerNumero(fila, def.campos);
    if (def.pct) totales[`${def.key}_sesiones_pct`] = numero(fila.sessionsWithMetricPercentage);
  }
  return totales;
}

/** Métricas por pantalla del funnel (respuesta con dimension1=URL). */
function parsearPorPantalla(payload) {
  const porPantalla = new Map();
  for (const m of Array.isArray(payload) ? payload : []) {
    const def = METRICAS[m.metricName];
    if (!def || !Array.isArray(m.information)) continue;
    for (const fila of m.information) {
      const pantalla = pantallaDesdeUrl(fila.URL || fila.Url || fila.url || '');
      if (!pantalla) continue;
      if (!porPantalla.has(pantalla)) porPantalla.set(pantalla, { pantalla });
      const acc = porPantalla.get(pantalla);
      const v = primerNumero(fila, def.campos);
      if (v === null) continue;
      // Conteos: se suman (varias URLs caen en la misma pantalla por la query).
      // Promedios (scroll, tiempo): se promedian simple.
      if (def.key === 'scroll_promedio_pct' || def.key === 'tiempo_activo_s') {
        acc[`_${def.key}`] = (acc[`_${def.key}`] || []).concat(v);
      } else {
        acc[def.key] = (acc[def.key] || 0) + v;
      }
    }
  }
  return [...porPantalla.values()].map((acc) => {
    const out = { ...acc };
    for (const k of ['scroll_promedio_pct', 'tiempo_activo_s']) {
      const vals = out[`_${k}`];
      delete out[`_${k}`];
      if (vals?.length) out[k] = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    }
    return out;
  });
}

async function llamadasUltimoDia() {
  const [rows] = await db.query(
    'SELECT COUNT(*) AS n FROM clarity_export_cache WHERE creado_at > NOW() - INTERVAL 1 DAY',
  );
  return Number(rows[0]?.n) || 0;
}

async function ultima(dimension) {
  const [rows] = await db.query(
    `SELECT payload, http_status, creado_at FROM clarity_export_cache
      WHERE dimension = ? AND http_status = 200
      ORDER BY creado_at DESC LIMIT 1`,
    [dimension],
  );
  return rows[0] || null;
}

async function pedir(dimension) {
  const params = { numOfDays: DIAS };
  if (dimension !== 'total') params.dimension1 = dimension;
  let status = null;
  let payload = null;
  try {
    const res = await axios.get(API_URL, {
      params,
      headers: { Authorization: `Bearer ${process.env.CLARITY_API_TOKEN}`, 'Content-Type': 'application/json' },
      timeout: 20000,
    });
    status = res.status;
    payload = res.data;
  } catch (err) {
    status = err.response?.status || 0;
    console.error(`❌ Clarity export (${dimension}): HTTP ${status}`, err.response?.data || err.message);
  }
  // Cada intento cuenta para el límite diario, salga bien o mal.
  await db.query('INSERT INTO clarity_export_cache (dimension, num_dias, http_status, payload) VALUES (?, ?, ?, ?)', [
    dimension,
    DIAS,
    status,
    status === 200 ? JSON.stringify(payload) : null,
  ]);
  return status;
}

/**
 * @param {{ forzar?: boolean }} opts  forzar: refresca aunque el cache sea reciente (si hay cupo).
 */
async function obtenerResumen({ forzar = false } = {}) {
  if (!process.env.CLARITY_API_TOKEN) {
    return { configurado: false };
  }
  await asegurarTabla();

  const [total, porUrl] = await Promise.all([ultima('total'), ultima('URL')]);
  const masViejo = [total, porUrl].reduce(
    (min, r) => (r ? Math.min(min, new Date(r.creado_at).getTime()) : 0),
    Infinity,
  );
  const vencido = !total || !porUrl || Date.now() - masViejo > REFRESCO_HORAS * 3600 * 1000;
  let llamadas = await llamadasUltimoDia();
  let errorRefresco = null;

  if ((vencido || forzar) && llamadas + 2 <= MAX_LLAMADAS_DIA) {
    // Un solo refresco a la vez: dos pestañas abiertas no gastan el doble de cupo.
    if (!refrescando) {
      refrescando = (async () => [await pedir('total'), await pedir('URL')])().finally(() => {
        refrescando = null;
      });
    }
    const [sTotal, sUrl] = await refrescando;
    llamadas = await llamadasUltimoDia();
    if (sTotal !== 200 || sUrl !== 200) {
      errorRefresco =
        sTotal === 401 || sUrl === 401
          ? 'Token de Clarity inválido o vencido'
          : sTotal === 429 || sUrl === 429
            ? 'Se alcanzó el límite diario de consultas de Clarity'
            : `Clarity respondió ${sTotal}/${sUrl}`;
    }
  } else if (forzar) {
    errorRefresco = 'Sin cupo de consultas a Clarity por hoy (máximo 10 por día)';
  }

  const [t, u] = await Promise.all([ultima('total'), ultima('URL')]);
  const actualizado = [t, u].filter(Boolean).map((r) => new Date(r.creado_at).getTime());

  return {
    configurado: true,
    dias: DIAS,
    actualizado_at: actualizado.length ? new Date(Math.min(...actualizado)).toISOString() : null,
    llamadas_ultimo_dia: llamadas,
    puede_actualizar: llamadas + 2 <= MAX_LLAMADAS_DIA,
    error: errorRefresco,
    totales: t ? parsearTotales(JSON.parse(t.payload)) : null,
    por_pantalla: u ? parsearPorPantalla(JSON.parse(u.payload)) : [],
    // Métricas tal cual vienen (para ajustar el parseo si Clarity cambia nombres).
    metricas_disponibles: t ? JSON.parse(t.payload).map((m) => m.metricName) : [],
  };
}

module.exports = { obtenerResumen, pantallaDesdeUrl };
