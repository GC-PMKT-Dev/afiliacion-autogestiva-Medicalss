// ─── Capa de envío segura para el Cober Flow ────────────────────────────────
//
// Envuelve el sender del flujo (services/coberFlow/sender.js — cuenta/número del
// OTP) agregando: chequeo de opt-out, deduplicación de texto plano en ventana de
// 30s y registro del último mensaje del bot.

const sender = require('./sender');
const sessionStore = require('./sessionStore');

const DUPLICATE_WINDOW_MS = 30_000;

async function sendText(telefono, text) {
  const session = await sessionStore.get(telefono);
  if (session && session.optOut) {
    console.log(`[CoberFlow] sendText bloqueado (opt-out): ${telefono}`);
    return;
  }
  if (
    session &&
    session.lastBotMessage === text &&
    session.lastBotAt &&
    Date.now() - session.lastBotAt.getTime() < DUPLICATE_WINDOW_MS
  ) {
    console.log(`[CoberFlow] sendText duplicado evitado: ${telefono}`);
    return;
  }

  try {
    await sender.enviarTexto(telefono, text);
    await sessionStore.recordBotMessage(telefono, text);
  } catch (err) {
    console.error(`[CoberFlow] Error enviando texto a ${telefono}:`, err.message);
  }
}

async function sendTemplate(telefono, contentSid, variables = {}) {
  const session = await sessionStore.get(telefono);
  if (session && session.optOut) {
    console.log(`[CoberFlow] sendTemplate bloqueado (opt-out): ${telefono}`);
    return;
  }
  // Se deja propagar el error: el caller decide si hace fallback a texto plano.
  await sender.enviarTemplate(telefono, contentSid, variables);
}

async function sendMedia(telefono, mediaUrl, caption) {
  const session = await sessionStore.get(telefono);
  if (session && session.optOut) return;
  await sender.enviarMedia(telefono, mediaUrl, caption);
}

module.exports = { sendText, sendTemplate, sendMedia };
