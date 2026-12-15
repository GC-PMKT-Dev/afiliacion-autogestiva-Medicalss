const validator = require('validator');
const RecontactoModel = require('../../models/backoffice/recontactoModel');
const ProspectosBackOffice = require('../../models/backoffice/prospectosBackOfficeModel');
const whatsappRecontacto = require('../../services/whatsappRecontactoService');
const pool = require('../../config/db');

class RecontactoController {
    // ✅ POST /api/backoffice/prospectos/:id/recontactar
    // Dispara el mensaje de recontacto (template de WhatsApp) y abre/reutiliza
    // la conversación asociada. Hasta que el prospecto conteste, esa conversación
    // queda en 'esperando_respuesta': el módulo de WhatsApp sólo puede mostrarla.
    static async recontactarProspecto(req, res) {
        try {
            const { id } = req.params;
            if (!id || !validator.isInt(id.toString(), { min: 1 })) {
                return res.status(400).json({ success: false, message: 'ID de prospecto inválido' });
            }

            const prospecto = await ProspectosBackOffice.getProspectoById(parseInt(id));
            if (!prospecto) {
                return res.status(404).json({ success: false, message: 'Prospecto no encontrado' });
            }
            if (!prospecto.numero_contacto) {
                return res.status(400).json({ success: false, message: 'El prospecto no tiene un número de contacto cargado' });
            }

            let telefonoNormalizado;
            try {
                telefonoNormalizado = whatsappRecontacto.normalizarTelefono(prospecto.numero_contacto);
            } catch (error) {
                return res.status(400).json({ success: false, message: error.message });
            }

            // Plantilla por paso abandonado (opcional; sin ella, el recontacto genérico).
            const plantilla = req.body?.plantilla || null;
            if (plantilla && !whatsappRecontacto.PLANTILLAS_PASO[plantilla]) {
                return res.status(400).json({ success: false, message: 'Plantilla de recontacto no válida' });
            }

            // Gate de negocio: sólo se recontacta a quien alguna vez mostró intención
            // real (cotizó, tiene una solicitud en curso, en revisión por backoffice
            // o finalizada). Ver RecontactoModel.tieneSolicitudIniciada. La plantilla
            // de «datos personales» es justamente para quien todavía no cotizó.
            const iniciada = plantilla === 'datos_personales' || (await RecontactoModel.tieneSolicitudIniciada(prospecto.id));
            if (!iniciada) {
                return res.status(409).json({
                    success: false,
                    message: 'Este prospecto todavía no cotizó ni inició una solicitud de autogestión: no se le puede enviar un recontacto por WhatsApp.',
                });
            }

            // Reutilizar conversación si ya había una esperando/abierta; si no, crear una nueva.
            let conversacion = await RecontactoModel.getConversacionActivaPorProspecto(prospecto.id);
            if (!conversacion) {
                conversacion = await RecontactoModel.crearConversacion({
                    prospecto_id: prospecto.id,
                    telefono: telefonoNormalizado,
                    usuario_id: req.user.id,
                });
            }

            const envio = await whatsappRecontacto.enviarRecontacto(prospecto.numero_contacto, {
                nombre: prospecto.nombre,
                plantilla,
            });
            const tituloPlantilla = plantilla ? whatsappRecontacto.PLANTILLAS_PASO[plantilla].titulo : null;

            const mensaje = await RecontactoModel.registrarMensaje({
                conversacion_id: conversacion.id,
                mensaje: envio.mensajeEnviado || 'Mensaje de recontacto (template)',
                direccion: 'saliente',
                origen: 'recontacto',
                usuario_id: req.user.id,
                twilio_message_sid: envio.sid || null,
                estado_entrega: envio.success ? 'enviado' : 'fallido',
                error_detalle: envio.success ? null : envio.error,
            });

            // Registrar la acción en el historial del prospecto (misma tabla que usa
            // el resto del backoffice para "última acción" / contador de acciones).
            await pool.query(
                `INSERT INTO historial_acciones (id_prospecto, id_vendedor, accion, descripcion, fecha)
                 VALUES (?, ?, 'Recontacto WhatsApp', ?, NOW())`,
                [
                    prospecto.id,
                    req.user.id,
                    envio.success
                        ? `Se envió un mensaje de recontacto por WhatsApp al ${prospecto.numero_contacto}${tituloPlantilla ? ` (plantilla: ${tituloPlantilla})` : ''}`
                        : `Intento de recontacto por WhatsApp fallido${tituloPlantilla ? ` (plantilla: ${tituloPlantilla})` : ''}: ${envio.error}`,
                ]
            );

            return res.status(envio.success ? 200 : 502).json({
                success: envio.success,
                message: envio.success
                    ? 'Mensaje de recontacto enviado por WhatsApp'
                    : `No se pudo enviar el mensaje de recontacto: ${envio.error}`,
                data: { conversacion, mensaje },
            });
        } catch (error) {
            console.error('❌ Error al recontactar prospecto:', error);
            return res.status(500).json({ success: false, message: 'Error interno al recontactar al prospecto' });
        }
    }

    // ✅ GET /api/backoffice/prospectos/:id/recontactar/plantillas — las plantillas
    // por paso abandonado con el texto ya armado y la sugerida según el paso.
    static async getPlantillas(req, res) {
        try {
            const { id } = req.params;
            if (!id || !validator.isInt(id.toString(), { min: 1 })) {
                return res.status(400).json({ success: false, message: 'ID de prospecto inválido' });
            }
            const prospecto = await ProspectosBackOffice.getProspectoById(parseInt(id));
            if (!prospecto) {
                return res.status(404).json({ success: false, message: 'Prospecto no encontrado' });
            }
            const sugerencia = await RecontactoModel.pasoAbandonado(prospecto.id);
            const plantillas = Object.entries(whatsappRecontacto.PLANTILLAS_PASO).map(([clave, p]) => ({
                clave,
                titulo: p.titulo,
                texto: p.texto(prospecto.nombre),
                template_configurado: Boolean(process.env[p.env]),
            }));
            return res.status(200).json({
                success: true,
                data: { sugerida: sugerencia.paso, motivo: sugerencia.motivo, plantillas },
            });
        } catch (error) {
            console.error('❌ Error obteniendo plantillas de recontacto:', error);
            return res.status(500).json({ success: false, message: 'Error interno al obtener las plantillas' });
        }
    }

    // ✅ GET /api/backoffice/whatsapp/conversaciones — bandeja del módulo
    static async getConversaciones(req, res) {
        try {
            const { search = '', estado = '' } = req.query;
            const conversaciones = await RecontactoModel.getConversaciones({ search, estado });
            return res.status(200).json({ success: true, data: conversaciones, total: conversaciones.length });
        } catch (error) {
            console.error('❌ Error al listar conversaciones de recontacto:', error);
            return res.status(500).json({ success: false, message: 'Error interno al listar conversaciones' });
        }
    }

    // ✅ GET /api/backoffice/whatsapp/conversaciones/:id/mensajes
    static async getMensajes(req, res) {
        try {
            const { id } = req.params;
            if (!id || !validator.isInt(id.toString(), { min: 1 })) {
                return res.status(400).json({ success: false, message: 'ID de conversación inválido' });
            }
            const conversacion = await RecontactoModel.getConversacionPorId(parseInt(id));
            if (!conversacion) {
                return res.status(404).json({ success: false, message: 'Conversación no encontrada' });
            }
            const mensajes = await RecontactoModel.getMensajes(conversacion.id);
            // El frontend usa este flag para bloquear el input: hace falta que el
            // prospecto ya haya respondido Y que la solicitud siga contando como
            // iniciada (en curso, en revisión por backoffice o finalizada).
            const iniciada = await RecontactoModel.tieneSolicitudIniciada(conversacion.prospecto_id);
            return res.status(200).json({
                success: true,
                data: {
                    conversacion,
                    mensajes,
                    puede_responder: conversacion.estado === 'abierta' && iniciada,
                },
            });
        } catch (error) {
            console.error('❌ Error al obtener mensajes de recontacto:', error);
            return res.status(500).json({ success: false, message: 'Error interno al obtener mensajes' });
        }
    }

    // ✅ POST /api/backoffice/whatsapp/conversaciones/:id/mensajes
    // Sólo permitido cuando la conversación ya está 'abierta' (el prospecto
    // respondió al menos una vez desde el recontacto inicial).
    static async enviarMensaje(req, res) {
        try {
            const { id } = req.params;
            const { mensaje } = req.body;
            if (!id || !validator.isInt(id.toString(), { min: 1 })) {
                return res.status(400).json({ success: false, message: 'ID de conversación inválido' });
            }
            if (!mensaje || !mensaje.trim()) {
                return res.status(400).json({ success: false, message: 'El mensaje no puede estar vacío' });
            }

            const conversacion = await RecontactoModel.getConversacionPorId(parseInt(id));
            if (!conversacion) {
                return res.status(404).json({ success: false, message: 'Conversación no encontrada' });
            }
            if (conversacion.estado !== 'abierta') {
                return res.status(409).json({
                    success: false,
                    message: 'Todavía no se puede responder: el prospecto no contestó el mensaje de recontacto.',
                });
            }

            // Se re-chequea en cada envío (no sólo al disparar el recontacto): si la
            // solicitud se descarta a mitad de una conversación ya abierta, se corta
            // la posibilidad de seguir escribiendo desde acá.
            const iniciada = await RecontactoModel.tieneSolicitudIniciada(conversacion.prospecto_id);
            if (!iniciada) {
                return res.status(409).json({
                    success: false,
                    message: 'Ya no se puede responder: el prospecto no tiene una solicitud de autogestión iniciada.',
                });
            }

            const envio = await whatsappRecontacto.enviarMensajeLibre(conversacion.telefono, mensaje.trim());

            const mensajeGuardado = await RecontactoModel.registrarMensaje({
                conversacion_id: conversacion.id,
                mensaje: mensaje.trim(),
                direccion: 'saliente',
                origen: 'backoffice',
                usuario_id: req.user.id,
                twilio_message_sid: envio.sid || null,
                estado_entrega: envio.success ? 'enviado' : 'fallido',
                error_detalle: envio.success ? null : envio.error,
            });

            return res.status(envio.success ? 200 : 502).json({
                success: envio.success,
                message: envio.success ? 'Mensaje enviado' : `No se pudo enviar el mensaje: ${envio.error}`,
                data: mensajeGuardado,
            });
        } catch (error) {
            console.error('❌ Error al enviar mensaje de recontacto:', error);
            return res.status(500).json({ success: false, message: 'Error interno al enviar el mensaje' });
        }
    }
}

module.exports = RecontactoController;
