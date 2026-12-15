const express = require('express');
const router = express.Router();
const { clienteIniciarLimiter } = require('../../middlewares/rateLimiters');
const coberFlowController = require('../../controllers/coberFlow/coberFlowController');

/**
 * @route  POST /api/coberflow/iniciar
 * @desc   Dispara el template de apertura del Cober Flow por WhatsApp desde la landing.
 * @access Público (reCAPTCHA + rate limit). Requiere CORS del dominio de la landing
 *         (agregar a CORS_EXTRA_ORIGINS si aplica).
 */
router.post('/iniciar', clienteIniciarLimiter, coberFlowController.iniciar);

module.exports = router;
