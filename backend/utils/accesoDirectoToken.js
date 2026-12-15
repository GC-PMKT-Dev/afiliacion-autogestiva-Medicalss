const jwt = require('jsonwebtoken');

// Token firmado para el "acceso directo" desde el Cober Flow (WhatsApp) a la
// página de póliza de autogestión, SIN pasar por el OTP. Se manda por WhatsApp
// al número que ya contactamos; al canjearlo, la cuenta de cliente queda
// verificada y se emite la sesión de cliente normal.
//
// Reusa el secreto del JWT de cliente pero con scope propio ('cliente-acceso'),
// así un token de acceso nunca sirve como sesión y viceversa. Mismo patrón que
// utils/estadoPolizaToken.js.
const SECRET = process.env.CLIENTE_JWT_SECRET;
const ISSUER = `${process.env.BUSINESS_UNIT}-cliente`;
const SCOPE = 'cliente-acceso';

// Ventana para clickear el link (re-usable dentro de ella).
const TTL = process.env.COBER_FLOW_ACCESO_TTL || '24h';

function firmarTokenAcceso(clienteId, cotizacionId) {
  return jwt.sign(
    { cid: Number(clienteId), cotId: cotizacionId ? Number(cotizacionId) : null, scope: SCOPE },
    SECRET,
    { issuer: ISSUER, expiresIn: TTL }
  );
}

/** @returns {{ clienteId: number, cotizacionId: number|null } | null} */
function verificarTokenAcceso(token) {
  try {
    const d = jwt.verify(token, SECRET, { issuer: ISSUER });
    if (d.scope !== SCOPE || !d.cid) return null;
    return { clienteId: Number(d.cid), cotizacionId: d.cotId ? Number(d.cotId) : null };
  } catch {
    return null;
  }
}

module.exports = { firmarTokenAcceso, verificarTokenAcceso };
