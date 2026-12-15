const db = require('../config/db');
const NotificationsService = require('./notificationsService');
const emailService = require('./emailService');
const { firmarTokenEstado } = require('../utils/estadoPolizaToken');

// Notificaciones de la afiliación self-service (autogestión). Antes, al completar
// una solicitud de póliza NO se enteraba nadie: ni el vendedor asignado, ni el
// backoffice, ni el cliente (Etapa 5 / Corte B de la auditoría 2026-08-28).
// Todo acá es best-effort: si falla una notificación, no rompe el alta.

const AUTOGESTION_PUBLIC_URL = (
  process.env.AUTOGESTION_PUBLIC_URL || 'https://360.cober.online/afiliaciones-venta-autogestiva'
).replace(/\/$/, '');

// El token va en el fragmento (#), que el navegador no envía al servidor: así no
// queda en los access logs. Ver utils/estadoPolizaToken.js.
async function urlEstado(polizaId) {
  const [rows] = await db.query('SELECT id, created_at FROM polizas WHERE id = ? LIMIT 1', [polizaId]);
  if (rows.length === 0) return null;
  return `${AUTOGESTION_PUBLIC_URL}/autogestion/estado#token=${firmarTokenEstado(rows[0])}`;
}

// Estados internos → etiqueta que ve el cliente. Colapsa el pipeline interno
// (asesor/supervisor/back_office) en "en revisión". El rechazo NO se le muestra
// al cliente como tal: se enmascara como "En revisión final" y no se lo notifica.
const ESTADO_LABEL_CLIENTE = {
  borrador: 'En preparación',
  asesor: 'En revisión',
  supervisor: 'En revisión',
  back_office: 'En revisión final',
  venta_cerrada: 'Aprobada',
  venta_rechazada: 'En revisión final',
  rechazada: 'En revisión final',
};

function estadoLabelCliente(estado) {
  return ESTADO_LABEL_CLIENTE[estado] || 'En revisión';
}

/** Estados de rechazo: nunca se notifican al cliente ni se le muestran como tal. */
function esRechazada(estado) {
  return estado === 'venta_rechazada' || estado === 'rechazada';
}

const ROLE_BACK_OFFICE = 4;

async function idsBackofficeActivos() {
  const [rows] = await db.query(
    'SELECT id FROM users WHERE role = ? AND is_enabled = 1',
    [ROLE_BACK_OFFICE],
  );
  return rows.map((r) => r.id);
}

async function vendedorAsignado(prospectoId) {
  const [rows] = await db.query(
    'SELECT id_vendedor FROM asignaciones WHERE id_prospecto = ? ORDER BY fecha_estado DESC, id DESC LIMIT 1',
    [prospectoId],
  );
  return rows[0]?.id_vendedor || null;
}

/**
 * Se llama al crear una póliza por autogestión (clientesController.crearPoliza).
 * Dispara: push al vendedor asignado + push a la cola de backoffice + email de
 * confirmación al cliente. Google Sheets queda detrás de un flag (ver abajo).
 */
async function notificarNuevaSolicitud(polizaId) {
  try {
    const [rows] = await db.query(
      `SELECT p.numero_poliza, p.prospecto_id,
              pr.nombre, pr.apellido, pr.correo
       FROM polizas p
       JOIN prospectos pr ON pr.id = p.prospecto_id
       WHERE p.id = ? LIMIT 1`,
      [polizaId],
    );
    const poliza = rows[0];
    if (!poliza) return;

    const titulo = 'Nueva solicitud de afiliación online';
    const mensaje = `${poliza.nombre} ${poliza.apellido} completó una solicitud de póliza #${poliza.numero_poliza} por autogestión web.`;
    const datos = {
      tipo: 'poliza_autogestion',
      poliza_id: String(polizaId),
      prospecto_id: String(poliza.prospecto_id),
    };

    const vendedorId = await vendedorAsignado(poliza.prospecto_id);
    if (vendedorId) {
      await NotificationsService.enviarNotificacionUsuario(vendedorId, titulo, mensaje, datos).catch(
        (e) => console.error('⚠️ push vendedor (autogestión):', e.message),
      );
    }

    const boIds = await idsBackofficeActivos();
    if (boIds.length > 0) {
      await NotificationsService.enviarNotificacionMultiple(boIds, titulo, mensaje, datos).catch(
        (e) => console.error('⚠️ push backoffice (autogestión):', e.message),
      );
    }

    // Google Sheets: el método existente (agregarPolizaCerrada) escribe en la
    // hoja de pólizas CERRADAS y el backoffice lo vuelve a llamar al cerrar →
    // duplicaría la fila. Hasta definir a qué hoja va una solicitud nueva, queda
    // detrás de un flag. Poner AUTOGESTION_SYNC_SHEETS=true para activarlo.
    if (process.env.AUTOGESTION_SYNC_SHEETS === 'true') {
      try {
        const GoogleSheetsPolizasService = require('./googleSheetsPolizasService');
        await GoogleSheetsPolizasService.agregarPolizaCerrada(polizaId, 'Solicitud autogestión web');
      } catch (e) {
        console.error('⚠️ Google Sheets (autogestión):', e.message);
      }
    }

    if (poliza.correo) {
      await emailService
        .enviarSolicitudAutogestionRecibida(poliza.correo, {
          numeroPoliza: poliza.numero_poliza,
          urlEstado: await urlEstado(polizaId),
        })
        .catch((e) => console.error('⚠️ email confirmación (autogestión):', e.message));
    }
  } catch (err) {
    console.error('⚠️ notificarNuevaSolicitud (autogestión) falló:', err.message);
  }
}

/**
 * Se llama desde PolizaModel.actualizarEstado. Si la póliza es de autogestión
 * (created_by NULL) y el cliente dejó email, le avisa del cambio de estado con
 * link a la página de estado (donde puede re-subir documentación si se la piden).
 */
async function notificarCambioEstadoCliente(polizaId, nuevoEstado, motivo) {
  try {
    const [rows] = await db.query(
      `SELECT p.numero_poliza, p.created_by, pr.correo
       FROM polizas p
       JOIN prospectos pr ON pr.id = p.prospecto_id
       WHERE p.id = ? LIMIT 1`,
      [polizaId],
    );
    const poliza = rows[0];
    if (!poliza || poliza.created_by != null || !poliza.correo) return;

    // El rechazo NO se le notifica al cliente (queda como "en revisión final").
    if (esRechazada(nuevoEstado)) return;

    await emailService.enviarCambioEstadoAutogestion(poliza.correo, {
      numeroPoliza: poliza.numero_poliza,
      estadoLabel: estadoLabelCliente(nuevoEstado),
      urlEstado: await urlEstado(polizaId),
      detalle: motivo || null,
    });
  } catch (err) {
    console.error('⚠️ notificarCambioEstadoCliente (autogestión) falló:', err.message);
  }
}

module.exports = {
  notificarNuevaSolicitud,
  notificarCambioEstadoCliente,
  estadoLabelCliente,
  urlEstado,
};
