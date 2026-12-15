// ─── Sender del Cober Flow ─────────────────────────────────────────────────
//
// Cliente Twilio propio del flujo. Usa la MISMA cuenta/número que el OTP de la
// landing (TWILIO_OTP_ACCOUNT_SID / TWILIO_OTP_AUTH_TOKEN / TWILIO_OTP_WHATSAPP_NUMBER,
// WABA "Medical's"), NO el número productivo del CRM.
//
// Se mantiene separado de:
//   · services/whatsappService.js  → número productivo (cotizaciones/pólizas/contacto)
//   · services/whatsappOtpService.js → sólo códigos OTP (categoría authentication)
//
// El webhook de inbound de este número debe apuntar a
//   {BASE_URL}/api/webhooks/whatsapp   (configurar en la consola de Twilio de esa cuenta)

const twilio = require('twilio');

const accountSid = process.env.TWILIO_OTP_ACCOUNT_SID;
const authToken = process.env.TWILIO_OTP_AUTH_TOKEN;
const whatsappNumber = process.env.TWILIO_OTP_WHATSAPP_NUMBER;

let client = null;
if (accountSid && authToken && whatsappNumber && accountSid.startsWith('AC')) {
  try {
    client = twilio(accountSid, authToken);
    console.log(`✅ Cober Flow sender listo — número ${whatsappNumber}`);
  } catch (err) {
    console.error('❌ Cober Flow sender: error inicializando Twilio:', err.message);
  }
} else {
  console.warn('⚠️  Cober Flow sender sin configurar (faltan TWILIO_OTP_* en el .env).');
}

function isConfigured() {
  return !!client;
}

// Normalización AR, igual que whatsappOtpService (duplicada a propósito para no
// acoplar este módulo aislado).
function formatearNumero(telefono) {
  let n = String(telefono || '').replace(/[^0-9]/g, '');
  if (!n || n.length < 8) throw new Error('Número de teléfono inválido o muy corto');
  if (!n.startsWith('54')) {
    n = n.startsWith('9') ? '54' + n : '549' + n;
  } else if (!n.startsWith('549')) {
    n = '549' + n.slice(2);
  }
  return '+' + n;
}

async function enviarTexto(telefono, mensaje) {
  if (!client) throw new Error('Cober Flow sender no configurado');
  const msg = await client.messages.create({
    from: `whatsapp:${whatsappNumber}`,
    to: `whatsapp:${formatearNumero(telefono)}`,
    body: mensaje,
  });
  return { sid: msg.sid };
}

async function enviarTemplate(telefono, contentSid, variables = {}) {
  if (!client) throw new Error('Cober Flow sender no configurado');
  const msg = await client.messages.create({
    from: `whatsapp:${whatsappNumber}`,
    to: `whatsapp:${formatearNumero(telefono)}`,
    contentSid,
    contentVariables: JSON.stringify(variables || {}),
  });
  return { sid: msg.sid };
}

async function enviarMedia(telefono, mediaUrl, caption) {
  if (!client) throw new Error('Cober Flow sender no configurado');
  const msg = await client.messages.create({
    from: `whatsapp:${whatsappNumber}`,
    to: `whatsapp:${formatearNumero(telefono)}`,
    mediaUrl: [mediaUrl],
    ...(caption ? { body: caption } : {}),
  });
  return { sid: msg.sid };
}

module.exports = { isConfigured, enviarTexto, enviarTemplate, enviarMedia, formatearNumero };
