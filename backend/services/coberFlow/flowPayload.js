// ─── Parseo del payload de un WhatsApp Flow completado ───────────────────────
//
// Port textual de bot-wss-baileys/poliza-form/src/bot/cober.flow.ts.
// Twilio manda el FlowData como JSON doblemente codificado y, según cómo esté
// armado el Flow, con las respuestas anidadas por pantalla. Se aplana todo y se
// busca cada campo con tolerancia a acentos, mayúsculas y prefijos de Twilio.

function flattenFlowPayload(obj) {
  const flat = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value) && key !== 'flow_token') {
      Object.assign(flat, flattenFlowPayload(value));
      flat[key] = value;
    } else {
      flat[key] = value;
    }
  }
  return flat;
}

function tryParseJson(text) {
  try {
    let parsed = JSON.parse(text);
    if (typeof parsed === 'string') parsed = JSON.parse(parsed); // FlowData doble-encoded
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return flattenFlowPayload(parsed);
  } catch {
    return null;
  }
}

function norm(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Busca un campo en el payload aplanado por nombre exacto o por substring
 * normalizado (sin distinción de acentos/mayúsculas). Acepta varios alias.
 */
function extractField(obj, ...keys) {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return String(obj[key]);
    }
    const normKey = norm(key);
    const found = Object.keys(obj).find(
      (k) => norm(k).includes(normKey) && obj[k] !== undefined && obj[k] !== null && obj[k] !== ''
    );
    if (found) return String(obj[found]);
  }
  return undefined;
}

module.exports = { tryParseJson, flattenFlowPayload, extractField };
