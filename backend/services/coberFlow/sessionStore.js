// ─── Persistencia de sesiones del Cober Flow (tabla cober_flow_sesiones) ──────
//
// Reemplaza el Map en RAM del bot original. Una fila por teléfono. `data` es un
// blob JSON con todo lo temporal del flujo (datos del titular, integrantes,
// medio de pago, plan elegido, prospecto_id, conversacion_id y el transcript).

const db = require('../../config/db');
const { STATES, TERMINAL_STATES } = require('./states');

function parseData(raw) {
  if (raw == null) return {};
  if (typeof raw === 'object') return raw; // mysql2 ya devuelve JSON parseado
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function hydrate(row) {
  if (!row) return null;
  return {
    telefono: row.telefono,
    estado: row.estado,
    data: parseData(row.data),
    planesOfrecerAt: row.planes_ofrecer_at ? new Date(row.planes_ofrecer_at) : null,
    optOut: !!row.opt_out,
    lastBotMessage: row.last_bot_message || null,
    lastBotAt: row.last_bot_at ? new Date(row.last_bot_at) : null,
  };
}

async function get(telefono) {
  const [rows] = await db.query('SELECT * FROM cober_flow_sesiones WHERE telefono = ? LIMIT 1', [telefono]);
  return hydrate(rows[0]);
}

async function getOrCreate(telefono) {
  const existing = await get(telefono);
  if (existing) return existing;
  await db.query(
    'INSERT INTO cober_flow_sesiones (telefono, estado, data) VALUES (?, ?, ?) ' +
      'ON DUPLICATE KEY UPDATE telefono = telefono',
    [telefono, STATES.START, JSON.stringify({})]
  );
  return get(telefono);
}

/**
 * Actualiza estado y/o data (merge superficial) y/o el timer de planes.
 * patch: {
 *   estado?, data?, optOut?,
 *   planesOfrecerAt?: null,          // null = limpiar el timer
 *   planesOfrecerInSec?: number,     // programa el timer a NOW() + N segundos (reloj de MySQL)
 * }
 * El timer se calcula siempre con NOW() de MySQL para no depender de la zona
 * horaria del proceso Node vs. la del servidor de base de datos.
 */
async function update(telefono, patch = {}) {
  const current = (await get(telefono)) || (await getOrCreate(telefono));
  const nextData = patch.data ? { ...current.data, ...patch.data } : current.data;
  const sets = ['data = ?'];
  const params = [JSON.stringify(nextData)];

  if (patch.estado !== undefined) {
    sets.push('estado = ?');
    params.push(patch.estado);
  }
  if (patch.planesOfrecerInSec !== undefined && patch.planesOfrecerInSec !== null) {
    sets.push('planes_ofrecer_at = DATE_ADD(NOW(), INTERVAL ? SECOND)');
    params.push(Math.max(0, Math.round(patch.planesOfrecerInSec)));
  } else if (patch.planesOfrecerAt === null) {
    sets.push('planes_ofrecer_at = NULL');
  }
  if (patch.optOut !== undefined) {
    sets.push('opt_out = ?');
    params.push(patch.optOut ? 1 : 0);
  }

  params.push(telefono);
  await db.query(`UPDATE cober_flow_sesiones SET ${sets.join(', ')} WHERE telefono = ?`, params);
  return get(telefono);
}

async function setState(telefono, estado) {
  return update(telefono, { estado });
}

async function patchData(telefono, partial) {
  return update(telefono, { data: partial });
}

async function recordBotMessage(telefono, text) {
  await db.query(
    'UPDATE cober_flow_sesiones SET last_bot_message = ?, last_bot_at = NOW() WHERE telefono = ?',
    [text, telefono]
  );
}

async function markOptOut(telefono) {
  await getOrCreate(telefono);
  return update(telefono, { optOut: true, estado: STATES.DERIVADO });
}

/** Borra la sesión (fin de flujo). */
async function reset(telefono) {
  await db.query('DELETE FROM cober_flow_sesiones WHERE telefono = ?', [telefono]);
}

/** Sesiones cuyo timer de "ofrecer planes" ya venció y siguen esperando. */
async function dueForPlanes() {
  const [rows] = await db.query(
    `SELECT * FROM cober_flow_sesiones
     WHERE estado = ? AND planes_ofrecer_at IS NOT NULL AND planes_ofrecer_at <= NOW()`,
    [STATES.PLANES_COMPARTIDOS]
  );
  return rows.map(hydrate);
}

/** Borra sesiones abandonadas (sin actividad en N horas) que no estén terminadas. */
async function expireStale(hours = 24) {
  const [res] = await db.query(
    `DELETE FROM cober_flow_sesiones
     WHERE updated_at < (NOW() - INTERVAL ? HOUR)
       AND estado NOT IN (?, ?)`,
    [hours, STATES.FINALIZADO_WHATSAPP, STATES.DERIVADO]
  );
  return res.affectedRows || 0;
}

/** Borra sesiones ya terminadas con más de N horas (se conservan un rato por idempotencia). */
async function expireTerminal(hours = 72) {
  const [res] = await db.query(
    `DELETE FROM cober_flow_sesiones
     WHERE updated_at < (NOW() - INTERVAL ? HOUR)
       AND estado IN (?, ?)`,
    [hours, STATES.FINALIZADO_WHATSAPP, STATES.DERIVADO]
  );
  return res.affectedRows || 0;
}

module.exports = {
  get,
  getOrCreate,
  update,
  setState,
  patchData,
  recordBotMessage,
  markOptOut,
  reset,
  dueForPlanes,
  expireStale,
  expireTerminal,
  isTerminal: (estado) => TERMINAL_STATES.has(estado),
};
