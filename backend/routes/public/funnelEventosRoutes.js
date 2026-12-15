const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const mapaCalienteController = require('../../controllers/admin/mapaCalienteController');

/**
 * 🌐 Ingesta pública de eventos del funnel de autogestión (anónimos, sin auth).
 * Los lee la pestaña «Mapa caliente» del admin. El front manda lotes (cada ~15 s
 * y al salir de la página con sendBeacon), así que el límite es holgado; varias
 * personas pueden compartir IP (datos móviles).
 */
const funnelEventosLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: { error: 'Demasiados eventos', code: 'FUNNEL_EVENTOS_RATE_LIMIT' },
    trustProxy: 1,
    standardHeaders: true,
    legacyHeaders: false,
});

router.post('/', funnelEventosLimiter, mapaCalienteController.registrarEventos);

module.exports = router;
