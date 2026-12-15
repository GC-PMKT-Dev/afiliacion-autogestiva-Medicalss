const jwt = require('jsonwebtoken');

// Token firmado para la página pública de estado de una solicitud de autogestión
// (/autogestion/estado#token=…). No requiere sesión de cliente: se manda por
// email al crear la póliza y da acceso de sólo lectura + re-subida de documentos
// a ESA póliza. Reusa el secreto del JWT de cliente pero con scope propio, así
// un token de estado nunca sirve como sesión ni viceversa.
//
// Seguridad:
// - Viaja en el fragmento (#token=) y en el header X-Estado-Token, nunca en la
//   query string: así no queda en los access logs de nginx ni en Referer.
// - Va atado al created_at de la póliza (claim `pc`), no sólo al id: si la tabla
//   se vacía y los ids se reusan, un token viejo no abre la solicitud de otra
//   persona. Los tokens emitidos antes de este cambio (sin `pc`) se rechazan.
// - Vigencia acotada: 30 días para el link del email (cada email de cambio de
//   estado emite uno nuevo) y 2 horas para el que se emite tras validar OTP en
//   "Ver mi solicitud". Vencido, el cliente pide otro por esa misma pantalla.
const SECRET = process.env.CLIENTE_JWT_SECRET;
const ISSUER = `${process.env.BUSINESS_UNIT}-cliente`;
const SCOPE = 'poliza-estado';

const VIGENCIA_EMAIL = '30d';
const VIGENCIA_SESION = '2h';

const epochSegundos = (fecha) => Math.floor(new Date(fecha).getTime() / 1000);

/**
 * @param {{ id: number, created_at: Date|string }} poliza
 * @param {string} [expiresIn]
 */
function firmarTokenEstado(poliza, expiresIn = VIGENCIA_EMAIL) {
  return jwt.sign(
    { pid: Number(poliza.id), pc: epochSegundos(poliza.created_at), scope: SCOPE },
    SECRET,
    { issuer: ISSUER, expiresIn }
  );
}

/** @returns {{ polizaId: number, polizaCreadaEn: number } | null} */
function verificarTokenEstado(token) {
  try {
    const d = jwt.verify(token, SECRET, { issuer: ISSUER });
    if (d.scope !== SCOPE || !d.pid || !d.pc) return null;
    return { polizaId: Number(d.pid), polizaCreadaEn: Number(d.pc) };
  } catch {
    return null;
  }
}

/** true si el token corresponde a esta fila de póliza (misma creación). */
function tokenCorrespondeAPoliza(payload, poliza) {
  return payload.polizaCreadaEn === epochSegundos(poliza.created_at);
}

module.exports = {
  firmarTokenEstado,
  verificarTokenEstado,
  tokenCorrespondeAPoliza,
  VIGENCIA_EMAIL,
  VIGENCIA_SESION,
};
