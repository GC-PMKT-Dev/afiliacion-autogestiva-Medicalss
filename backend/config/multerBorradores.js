const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Uploads de documentos de borradores de póliza (autogestión). Directorio
// separado de uploads/polizas/documentos: estos archivos todavía no pertenecen
// a una póliza; al generarla se mueven allá (clientesController.crearPoliza).
// Mismos tipos y tamaño máximo que config/multer.js.

const DIR_BORRADORES = path.join(__dirname, '../uploads/polizas/borradores');

const TIPOS_PERMITIDOS = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp',
  'application/pdf',
];

const uploadBorrador = multer({
  storage: multer.diskStorage({
    destination(req, file, cb) {
      fs.mkdirSync(DIR_BORRADORES, { recursive: true });
      cb(null, DIR_BORRADORES);
    },
    filename(req, file, cb) {
      const ext = path.extname(file.originalname);
      cb(null, `borrador_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`);
    },
  }),
  fileFilter(req, file, cb) {
    if (TIPOS_PERMITIDOS.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Tipo de archivo no permitido. Solo se permiten imágenes (JPG, PNG) y PDF.'), false);
  },
  limits: { fileSize: 20 * 1024 * 1024 },
});

module.exports = { uploadBorrador, DIR_BORRADORES };
