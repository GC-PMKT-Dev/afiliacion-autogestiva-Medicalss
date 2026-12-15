const pool = require('../../config/db');

// Modelo del módulo de recontacto por WhatsApp (backoffice de prospectos).
// Ver backend/migrations/20260916_create_recontacto_whatsapp.sql para el
// porqué de guardar `telefono` ya normalizado (sin "+", con el "9" de móvil).
class RecontactoModel {
    // Conversación abierta o esperando respuesta más reciente del prospecto,
    // si existe. Una vez 'cerrada' no se reutiliza: un nuevo recontacto abre otra.
    static async getConversacionActivaPorProspecto(prospectoId) {
        const [rows] = await pool.query(
            `SELECT * FROM recontacto_conversaciones
             WHERE prospecto_id = ? AND estado != 'cerrada'
             ORDER BY created_at DESC LIMIT 1`,
            [prospectoId]
        );
        return rows[0] || null;
    }

    static async crearConversacion({ prospecto_id, telefono, usuario_id }) {
        const [result] = await pool.query(
            `INSERT INTO recontacto_conversaciones (prospecto_id, telefono, usuario_id, estado)
             VALUES (?, ?, ?, 'esperando_respuesta')`,
            [prospecto_id, telefono, usuario_id]
        );
        return this.getConversacionPorId(result.insertId);
    }

    // Gate de negocio: sólo se puede recontactar / seguir escribiéndole a un
    // prospecto que ALGUNA VEZ mostró intención real de afiliarse —tiene una
    // cotización (llegó a cotizar, aunque no haya llegado a abrir el form),
    // un polizas_borrador (en curso) o una póliza (en revisión por backoffice
    // o finalizada, sea cual sea su estado: asesor/supervisor/back_office/
    // venta_cerrada/venta_rechazada). Sólo se restringe cuando ninguna de las
    // tres existe (Lead que nunca llegó a cotizar).
    /**
     * Paso del alta en el que quedó el prospecto, para sugerir la plantilla de
     * recontacto (whatsappRecontactoService.PLANTILLAS_PASO). Es sólo una
     * sugerencia: el operador puede elegir otra.
     */
    static async pasoAbandonado(prospectoId) {
        const [rows] = await pool.query(
            `SELECT
                EXISTS(SELECT 1 FROM polizas WHERE prospecto_id = ? AND deleted_at IS NULL AND estado = 'venta_cerrada') AS venta,
                EXISTS(SELECT 1 FROM polizas WHERE prospecto_id = ? AND deleted_at IS NULL) AS tiene_poliza,
                EXISTS(SELECT 1 FROM cupones_pago WHERE prospecto_id = ? AND estado IN ('activo', 'pendiente')) AS cupon_pendiente,
                (SELECT COALESCE(
                    (SELECT a.estado FROM asignaciones a WHERE a.id_prospecto = p.id ORDER BY a.fecha_asignacion DESC LIMIT 1),
                    p.estado)
                 FROM prospectos p WHERE p.id = ?) AS estado,
                EXISTS(
                    SELECT 1 FROM polizas_borrador pb
                    INNER JOIN clientes c ON c.id = pb.cliente_id
                    WHERE c.prospecto_id = ?
                ) AS tiene_borrador,
                EXISTS(SELECT 1 FROM cotizaciones WHERE prospecto_id = ?) AS tiene_cotizacion`,
            Array(6).fill(prospectoId)
        );
        const r = rows[0] || {};
        if (r.venta || r.estado === 'Venta') return { paso: null, motivo: 'Ya es venta: no hace falta recontactar.' };
        if (r.tiene_poliza && (r.cupon_pendiente || r.estado === 'Calificado Pago')) {
            return { paso: 'pago', motivo: 'Envió la solicitud y tiene el pago pendiente.' };
        }
        if (r.tiene_borrador) return { paso: 'ddjj', motivo: 'Empezó la solicitud y no la terminó (DDJJ / documentación).' };
        if (r.tiene_poliza) return { paso: 'ddjj', motivo: 'Envió la solicitud; puede faltarle documentación.' };
        if (r.tiene_cotizacion) return { paso: 'cotizacion', motivo: 'Cotizó pero no empezó la solicitud.' };
        return { paso: 'datos_personales', motivo: 'Todavía no cotizó.' };
    }

    static async tieneSolicitudIniciada(prospectoId) {
        const [rows] = await pool.query(
            `SELECT
                EXISTS(SELECT 1 FROM polizas WHERE prospecto_id = ?) AS tiene_poliza,
                EXISTS(
                    SELECT 1 FROM polizas_borrador pb
                    INNER JOIN clientes c ON c.id = pb.cliente_id
                    WHERE c.prospecto_id = ?
                ) AS tiene_borrador,
                EXISTS(SELECT 1 FROM cotizaciones WHERE prospecto_id = ?) AS tiene_cotizacion`,
            [prospectoId, prospectoId, prospectoId]
        );
        const row = rows[0] || {};
        return Boolean(row.tiene_poliza) || Boolean(row.tiene_borrador) || Boolean(row.tiene_cotizacion);
    }

    static async getConversacionPorId(id) {
        const [rows] = await pool.query('SELECT * FROM recontacto_conversaciones WHERE id = ?', [id]);
        return rows[0] || null;
    }

    // Usado por el webhook entrante: matchea por teléfono normalizado, tomando
    // la conversación no cerrada más reciente para ese número.
    static async getConversacionPorTelefono(telefono) {
        const [rows] = await pool.query(
            `SELECT * FROM recontacto_conversaciones
             WHERE telefono = ? AND estado != 'cerrada'
             ORDER BY created_at DESC LIMIT 1`,
            [telefono]
        );
        return rows[0] || null;
    }

    static async marcarRespondida(conversacionId) {
        await pool.query(
            `UPDATE recontacto_conversaciones SET estado = 'abierta', ultima_actividad = NOW() WHERE id = ?`,
            [conversacionId]
        );
    }

    static async tocarActividad(conversacionId) {
        await pool.query('UPDATE recontacto_conversaciones SET ultima_actividad = NOW() WHERE id = ?', [conversacionId]);
    }

    static async registrarMensaje({
        conversacion_id,
        mensaje,
        direccion,
        origen,
        usuario_id = null,
        twilio_message_sid = null,
        estado_entrega = 'pendiente',
        error_detalle = null,
        archivo_url = null, // adjunto entrante (audio, imagen…) ya descargado
        archivo_tipo = null,
    }) {
        const [result] = await pool.query(
            `INSERT INTO recontacto_mensajes
                (conversacion_id, mensaje, direccion, origen, usuario_id, twilio_message_sid, estado_entrega, error_detalle, archivo_url, archivo_tipo)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [conversacion_id, mensaje, direccion, origen, usuario_id, twilio_message_sid, estado_entrega, error_detalle, archivo_url, archivo_tipo]
        );
        await this.tocarActividad(conversacion_id);
        const [rows] = await pool.query('SELECT * FROM recontacto_mensajes WHERE id = ?', [result.insertId]);
        return rows[0];
    }

    // Mismo mapeo que ChatService.actualizarEstadoMensaje (chatService.js) para
    // traducir los estados que manda Twilio al ENUM de estado_entrega.
    static async actualizarEstadoEntregaPorSid(twilioMessageSid, estadoTwilio) {
        const TWILIO_MAP = {
            queued: 'pendiente',
            accepting: 'pendiente',
            accepted: 'pendiente',
            scheduled: 'pendiente',
            sending: 'pendiente',
            sent: 'enviado',
            delivered: 'entregado',
            read: 'leido',
            failed: 'fallido',
            undelivered: 'fallido',
            canceled: 'fallido',
        };
        const estadoMapeado = TWILIO_MAP[String(estadoTwilio).toLowerCase()];
        if (!estadoMapeado) {
            console.warn('⚠️ [Recontacto] Estado Twilio desconocido (ignorado):', estadoTwilio);
            return;
        }
        await pool.query(
            'UPDATE recontacto_mensajes SET estado_entrega = ? WHERE twilio_message_sid = ?',
            [estadoMapeado, twilioMessageSid]
        );
    }

    static async getMensajes(conversacionId) {
        const [rows] = await pool.query(
            `SELECT rm.*, u.first_name AS usuario_nombre, u.last_name AS usuario_apellido
             FROM recontacto_mensajes rm
             LEFT JOIN users u ON rm.usuario_id = u.id
             WHERE rm.conversacion_id = ?
             ORDER BY rm.created_at ASC`,
            [conversacionId]
        );
        return rows;
    }

    // Bandeja del módulo de WhatsApp: una fila por conversación, con datos del
    // prospecto y el último mensaje para la vista de lista.
    static async getConversaciones({ search = '', estado = '' } = {}) {
        const condiciones = [];
        const params = [];

        if (search) {
            condiciones.push('(p.nombre LIKE ? OR p.apellido LIKE ? OR rc.telefono LIKE ?)');
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (estado) {
            condiciones.push('rc.estado = ?');
            params.push(estado);
        }

        const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

        const [rows] = await pool.query(
            `SELECT
                rc.id, rc.prospecto_id, rc.telefono, rc.estado, rc.ultima_actividad, rc.created_at,
                p.nombre AS prospecto_nombre, p.apellido AS prospecto_apellido,
                u.first_name AS usuario_nombre, u.last_name AS usuario_apellido,
                (SELECT mensaje FROM recontacto_mensajes WHERE conversacion_id = rc.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje,
                (SELECT direccion FROM recontacto_mensajes WHERE conversacion_id = rc.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje_direccion,
                (SELECT COUNT(*) FROM recontacto_mensajes WHERE conversacion_id = rc.id) AS total_mensajes
             FROM recontacto_conversaciones rc
             LEFT JOIN prospectos p ON rc.prospecto_id = p.id
             LEFT JOIN users u ON rc.usuario_id = u.id
             ${where}
             ORDER BY rc.ultima_actividad DESC`,
            params
        );
        return rows;
    }
}

module.exports = RecontactoModel;
