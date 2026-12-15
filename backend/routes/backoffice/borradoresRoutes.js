const express = require('express');
const router = express.Router();
const BorradoresBackOfficeController = require('../../controllers/backoffice/borradoresBackOfficeController');

// Solicitudes de autogestión en curso (borradores). Montado en backOfficeRoutes,
// que ya aplica authenticateToken + authenticateBackOffice.
router.get('/', BorradoresBackOfficeController.listar);
router.get('/metricas', BorradoresBackOfficeController.metricas);
router.get('/:id', BorradoresBackOfficeController.detalle);
router.get('/:id/documentos/:documentoId', BorradoresBackOfficeController.verDocumento);
router.delete('/:id', BorradoresBackOfficeController.eliminar);

module.exports = router;
