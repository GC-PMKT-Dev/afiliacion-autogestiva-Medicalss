// ─── Hand-off del Cober Flow a la landing de autogestión ─────────────────────
//
// El formulario de póliza (/autogestion/poliza) exige una sesión de cliente y
// una cotización real del prospecto. El flujo:
//   1. Asegura una fila `clientes` para el teléfono, linkeada al prospecto que
//      creó el flujo.
//   2. Arma un "acceso directo": link firmado a /autogestion/acceso?t=<token>
//      que canjea la sesión de cliente sin OTP (el link se mandó por WhatsApp al
//      número ya contactado). El usuario cae directo en la póliza precargada.
//   Si no se pudo linkear (cuenta verificada de otro teléfono / de otro
//   prospecto), se cae al link clásico con OTP (/autogestion/iniciar).

const db = require('../../config/db');
const { firmarTokenAcceso } = require('../../utils/accesoDirectoToken');

function baseUrl() {
  return (process.env.BASE_URL || 'https://360.cober.online/afiliaciones-venta-autogestiva').replace(/\/+$/, '');
}

async function findClienteByDni(dni) {
  const [rows] = await db.query('SELECT * FROM clientes WHERE dni = ? LIMIT 1', [dni]);
  return rows[0] || null;
}

// Compara dos teléfonos ignorando formato (+, 54, 549…): mismo número real si
// coinciden los últimos 10 dígitos.
function mismaLinea(a, b) {
  const da = String(a || '').replace(/\D/g, '').slice(-10);
  const dbb = String(b || '').replace(/\D/g, '').slice(-10);
  return !!da && da === dbb;
}

/**
 * Vincula (o crea) el cliente al prospecto del flujo.
 * @returns {{ linked: boolean, clienteId: number|null }}
 */
async function asegurarClienteLinkeado({ dni, telefono, nombre, apellido, localidad, correo, prospectoId }) {
  if (!dni) return { linked: false, clienteId: null };

  const emailLimpio = correo && String(correo).includes('@') ? String(correo).slice(0, 150) : null;
  const existente = await findClienteByDni(dni);

  // Alta web por teléfono (la landing ya no pide DNI) con esta misma línea: es la
  // misma persona. Se le asigna el DNI del flujo y se re-apunta al prospecto del
  // flujo (igual que el caso mismo DNI + misma línea), en vez de crear otra cuenta.
  if (!existente) {
    const linea = String(telefono || '').replace(/\D/g, '').slice(-10);
    if (linea) {
      const [sinDni] = await db.query(
        `SELECT * FROM clientes
          WHERE dni IS NULL AND RIGHT(REGEXP_REPLACE(telefono, '[^0-9]', ''), 10) = ?
          ORDER BY telefono_verificado DESC, id DESC
          LIMIT 1`,
        [linea]
      );
      if (sinDni.length > 0) {
        const c = sinDni[0];
        await db.query(
          `UPDATE clientes
              SET dni = ?, prospecto_id = ?, nombre = ?, apellido = ?, telefono = ?, localidad = ?,
                  correo = COALESCE(?, correo)
            WHERE id = ?`,
          [
            dni,
            prospectoId,
            nombre || c.nombre,
            apellido || c.apellido,
            telefono,
            (localidad || c.localidad || 'CABA').slice(0, 100),
            emailLimpio,
            c.id,
          ]
        );
        return { linked: true, clienteId: c.id };
      }
    }
  }

  // Una cuenta por teléfono: si la línea ya es de otra cuenta verificada (otro
  // DNI), no se crea ni se re-apunta nada; cae al link clásico con OTP, donde
  // /clientes/iniciar le avisa que retome su solicitud.
  if (!existente || !mismaLinea(existente.telefono, telefono)) {
    const linea = String(telefono || '').replace(/\D/g, '').slice(-10);
    if (linea) {
      const [otra] = await db.query(
        `SELECT id FROM clientes
         WHERE dni <> ? AND telefono_verificado = 1
           AND RIGHT(REGEXP_REPLACE(telefono, '[^0-9]', ''), 10) = ?
         LIMIT 1`,
        [dni, linea]
      );
      if (otra.length > 0) return { linked: false, clienteId: null };
    }
  }

  if (!existente) {
    const [result] = await db.query(
      `INSERT INTO clientes (nombre, apellido, dni, telefono, localidad, correo, prospecto_id, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente_verificacion')`,
      [nombre || 'Sin nombre', apellido || '.', dni, telefono, (localidad || 'CABA').slice(0, 100), emailLimpio, prospectoId]
    );
    return { linked: true, clienteId: result.insertId };
  }

  // Cuenta ya verificada con OTRA línea real: no se toca (regla anti-secuestro).
  // La comparación es por los últimos 10 dígitos: `+542394402347` y
  // `5492394402347` son la MISMA línea aunque el string difiera.
  if (existente.telefono_verificado && !mismaLinea(existente.telefono, telefono)) {
    return { linked: false, clienteId: null };
  }

  // Es la misma persona (mismo DNI + misma línea): re-apuntamos el cliente al
  // prospecto nuevo del flujo (el viejo NO se borra, sólo se desvincula) y
  // normalizamos el teléfono guardado al formato correcto.
  await db.query(
    `UPDATE clientes
       SET prospecto_id = ?, nombre = ?, apellido = ?, telefono = ?, localidad = ?,
           correo = COALESCE(?, correo)
     WHERE id = ?`,
    [
      prospectoId,
      nombre || existente.nombre,
      apellido || existente.apellido,
      telefono,
      (localidad || existente.localidad || 'CABA').slice(0, 100),
      emailLimpio,
      existente.id,
    ]
  );
  return { linked: true, clienteId: existente.id };
}

/** Link de acceso directo (sin OTP) a la póliza precargada. */
function linkAccesoDirecto(clienteId, cotizacionId) {
  return `${baseUrl()}/autogestion/acceso?t=${encodeURIComponent(firmarTokenAcceso(clienteId, cotizacionId))}`;
}

/** Fallback clásico: el usuario mete DNI + teléfono y hace OTP. */
function linkConOtp(cotizacionId) {
  const next = cotizacionId ? `/autogestion/poliza?cotizacion_id=${cotizacionId}` : '/autogestion/cotizador';
  return `${baseUrl()}/autogestion/iniciar?next=${encodeURIComponent(next)}`;
}

module.exports = { asegurarClienteLinkeado, linkAccesoDirecto, linkConOtp };
