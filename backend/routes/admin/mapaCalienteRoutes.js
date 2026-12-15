const express = require('express');
const router = express.Router();
const mapaCalienteController = require('../../controllers/admin/mapaCalienteController');
const { authenticateToken } = require('../../middlewares/authMiddleware');
const ROLES = require('../../constants/roles');

// Pestaña «Mapa caliente» (panel admin o back office): sólo usuarios con acceso
// al sistema cuyo email esté en MASTER_EMAILS (coma-separados, en backend/.env).
// Sin la variable no entra nadie.
function soloMaster(req, res, next) {
    const masters = (process.env.MASTER_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    const email = String(req.user?.email || '').toLowerCase();
    if (ROLES.CON_ACCESO.includes(Number(req.user?.role)) && email && masters.includes(email)) {
        return next();
    }
    return res.status(403).json({
        message: 'Solo el usuario master puede ver el mapa caliente.',
        code: 'SOLO_MASTER'
    });
}

/**
 * GET /api/admin/mapa-caliente/resumen?desde=YYYY-MM-DD&hasta=YYYY-MM-DD&dispositivo=mobile|desktop
 * Embudo, tabla de calor por pantalla, campos que frenan, errores.
 */
router.get('/resumen', authenticateToken, soloMaster, mapaCalienteController.obtenerResumen);

/**
 * GET /api/admin/mapa-caliente/pantalla?pantalla=…&desde&hasta&dispositivo
 * Detalle de una pantalla: cada botón clickeado, cada campo, tiempos y esperas.
 */
router.get('/pantalla', authenticateToken, soloMaster, mapaCalienteController.obtenerDetallePantalla);

/**
 * GET /api/admin/mapa-caliente/recorrido/:sesion
 * Paso a paso de una sesión: cada entrada, click, campo y espera, en orden.
 */
router.get('/recorrido/:sesion', authenticateToken, soloMaster, mapaCalienteController.obtenerRecorrido);

/**
 * GET /api/admin/mapa-caliente/visual?pantalla=…&dispositivo=mobile|desktop&desde&hasta
 * GET /api/admin/mapa-caliente/visual/captura?pantalla=…&dispositivo=…  → imagen
 * Mapa visual: clics sobre la captura de cada paso (sólo master).
 */
router.get('/visual', authenticateToken, soloMaster, mapaCalienteController.obtenerVisual);
router.get('/visual/captura', authenticateToken, soloMaster, mapaCalienteController.obtenerCaptura);

/**
 * GET  /api/admin/mapa-caliente/clarity             → resumen de Clarity (cacheado)
 * POST /api/admin/mapa-caliente/clarity/actualizar  → fuerza el refresco si hay cupo diario
 */
router.get('/clarity', authenticateToken, soloMaster, mapaCalienteController.obtenerClarity);
router.post('/clarity/actualizar', authenticateToken, soloMaster, mapaCalienteController.obtenerClarity);

module.exports = router;
