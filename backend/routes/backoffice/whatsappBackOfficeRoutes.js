const express = require('express');
const router = express.Router();
const RecontactoController = require('../../controllers/backoffice/recontactoController');
const { authenticateToken, requireBackOfficeRole } = require('../../middlewares/authMiddleware');

// ✅ Middleware para todas las rutas - requiere autenticación y rol BackOffice
router.use(authenticateToken);
router.use(requireBackOfficeRole);

/**
 * @route GET /api/backoffice/whatsapp/conversaciones
 * @desc Bandeja de conversaciones del módulo de WhatsApp (recontacto)
 * @access BackOffice
 * @query {string} search - Busca por nombre/apellido del prospecto o teléfono
 * @query {string} estado - Filtra por estado: esperando_respuesta | abierta | cerrada
 */
router.get('/conversaciones', RecontactoController.getConversaciones);

/**
 * @route GET /api/backoffice/whatsapp/conversaciones/:id/mensajes
 * @desc Mensajes de una conversación + si ya se puede responder (puede_responder)
 * @access BackOffice
 */
router.get('/conversaciones/:id/mensajes', RecontactoController.getMensajes);

/**
 * @route POST /api/backoffice/whatsapp/conversaciones/:id/mensajes
 * @desc Responder en una conversación ya abierta (el prospecto respondió el recontacto)
 * @access BackOffice
 * @body {string} mensaje
 */
router.post('/conversaciones/:id/mensajes', RecontactoController.enviarMensaje);

module.exports = router;
