const express = require('express');
const router = express.Router();
const clientesController = require('../../controllers/clientes/clientesController');
const { authenticateCliente } = require('../../middlewares/authenticateCliente');
const upload = require('../../config/multer');
const { uploadBorrador } = require('../../config/multerBorradores');
const {
  clienteIniciarLimiter,
  clienteReenvioLimiter,
  clienteValidarLimiter,
} = require('../../middlewares/rateLimiters');

// 🧑‍💼 Landing de autogestión — endpoints públicos (sin JWT).
// El reCAPTCHA se valida dentro del controller (mismo patrón que authController.js),
// pero acá es obligatorio: iniciar/reenviar disparan un WhatsApp real con costo.

// Catálogo de zonas habilitadas (CABA + AMBA) que alimenta el <select> de
// localidad. GET estático y cacheable: sin reCAPTCHA ni rate limiter.
router.get('/localidades', clientesController.listarLocalidades);

// Medios de pago del cotizador (los que tienen promo activa en la DB).
router.get('/medios-pago', clientesController.listarMediosPago);

router.post('/iniciar', clienteIniciarLimiter, clientesController.iniciar);
router.post('/reenviar-codigo', clienteReenvioLimiter, clientesController.reenviarCodigo);
router.post('/validar-codigo', clienteValidarLimiter, clientesController.validarCodigo);

// Acceso directo desde el Cober Flow (WhatsApp): canjea el token firmado por la
// sesión de cliente, sin OTP. Rate-limit como iniciar; el token es el anti-abuso.
router.post('/acceso', clienteIniciarLimiter, clientesController.accesoDirecto);

// "Ver mi solicitud" desde el landing: DNI + teléfono → OTP → token de estado.
router.post('/consultar-solicitud', clienteIniciarLimiter, clientesController.consultarSolicitud);
router.post('/validar-consulta', clienteValidarLimiter, clientesController.validarConsulta);

// 🔐 Endpoints protegidos por el JWT de cliente (aislado del de staff, ver
// authenticateCliente.js). prospecto_id siempre se resuelve server-side desde
// req.cliente, nunca de un :id en la URL.
router.get('/me', authenticateCliente, clientesController.me);
router.get('/continuar', authenticateCliente, clientesController.continuar);
router.post('/cotizar', authenticateCliente, clientesController.cotizar);
router.get('/cotizaciones', authenticateCliente, clientesController.getCotizaciones);
router.post('/preferencia-entrega', authenticateCliente, clientesController.preferenciaEntrega);
router.post('/polizas', authenticateCliente, clientesController.crearPoliza);
// Términos y Condiciones: sólo con sesión y con el borrador en el último paso.
router.get('/terminos', authenticateCliente, clientesController.terminosCondiciones);

// 📝 Borrador del formulario de póliza (datos + fotos), uno por cliente. Se
// autoguarda mientras la persona completa el form; al generar la póliza, sus
// documentos se adjuntan y el borrador se elimina.
router.get('/borrador', authenticateCliente, clientesController.borradorObtener);
router.put('/borrador', authenticateCliente, clientesController.borradorGuardar);
router.delete('/borrador', authenticateCliente, clientesController.borradorDescartar);
// authenticateCliente va antes de multer: sin sesión no se escribe nada en disco.
const subirDocumentoBorradorMiddleware = (req, res, next) => {
  uploadBorrador.single('documento')(req, res, (err) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'El archivo supera el tamaño máximo permitido (20 MB). Por favor comprimí la imagen o el PDF antes de subir.', code: 'ARCHIVO_DEMASIADO_GRANDE' });
    }
    if (err) return res.status(400).json({ message: err.message, code: 'ARCHIVO_INVALIDO' });
    next();
  });
};
router.post('/borrador/documentos', authenticateCliente, subirDocumentoBorradorMiddleware, clientesController.borradorSubirDocumento);
router.get('/borrador/documentos/:id', authenticateCliente, clientesController.borradorVerDocumento);
router.delete('/borrador/documentos/:id', authenticateCliente, clientesController.borradorEliminarDocumento);
const subirDocumentoMiddleware = (req, res, next) => {
  upload.single('documento')(req, res, (err) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'El archivo supera el tamaño máximo permitido (20 MB). Por favor comprimí la imagen o el PDF antes de subir.' });
    }
    if (err) return next(err);
    next();
  });
};

router.post('/polizas/documentos', authenticateCliente, subirDocumentoMiddleware, clientesController.subirDocumentoPoliza);

// 📄 Página pública de estado de la solicitud (Corte B). Sin JWT de cliente: el
// acceso es por token firmado ligado al poliza_id (se manda por email). Permite
// consultar el estado y volver a subir un documento pedido.
router.get('/polizas/estado', clientesController.polizaEstado);
router.post('/polizas/estado/documentos', subirDocumentoMiddleware, clientesController.subirDocumentoPolizaEstado);

module.exports = router;
