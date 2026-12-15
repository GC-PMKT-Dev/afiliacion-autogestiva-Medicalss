const fs = require('fs');
const path = require('path');
const FunnelEventosModel = require('../../models/FunnelEventosModel');
const clarityExportService = require('../../services/clarityExportService');

/**
 * Pestaña «Mapa caliente» del admin (sólo usuario master) + ingesta pública
 * de eventos del funnel de autogestión.
 */

// Eventos que acepta la ingesta: los FunnelEvent de lib/analytics.ts del front
// más los de pantalla/campo. Cualquier otro se descarta.
const EVENTOS_PERMITIDOS = new Set([
  'vista',
  'tiempo_pantalla',
  'campo_faltante',
  'campo_lento',
  'pestana_oculta',
  'recarga',
  'abandono',
  'click',
  'click_sin_accion',
  'campo',
  'espera_api',
  'landing_cta_click',
  'iniciar_submit',
  'iniciar_error',
  'otp_verificado',
  'otp_error',
  'cotizacion_generada',
  'cotizacion_retomada',
  'cotizacion_error',
  'plan_elegido',
  'poliza_paso_datos',
  'poliza_paso_integrantes',
  'poliza_paso_salud',
  'poliza_paso_resumen',
  'poliza_paso_incompleto',
  'poliza_generada',
  'poliza_error',
  'poliza_documentos_incompletos',
  'poliza_borrador_retomado',
  'poliza_borrador_descartado',
  'poliza_revision_abierta',
  'poliza_terminos_abiertos',
]);

const MAX_EVENTOS_POR_LOTE = 40;
const RE_SESION = /^[a-z0-9]{8,40}$/i;
const RE_PANTALLA = /^[a-z0-9_:.-]{1,60}$/i;
const RE_CAMPO = /^[a-z0-9_:.-]{1,100}$/i;
const RE_MOTIVO = /^[a-z0-9_.-]{1,60}$/i;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

const texto = (v, re) => (typeof v === 'string' && re.test(v) ? v : null);

// Etiqueta = texto de la UI (label del campo), nunca un valor cargado. Se limpia
// igual que en el front por si llega algo raro.
const etiqueta = (v) => {
  if (typeof v !== 'string') return null;
  const limpia = v.replace(/[^\p{L}\p{N} ¿?¡!(),.:]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return limpia || null;
};

// Posición del clic dentro del elemento tocado, en milésimos (0–1000).
const milesimo = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? n : null;
};
const anchoVista = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 200 && n <= 8000 ? n : null;
};

const entero = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 86_400_000) : null;
};

// Momento real del evento en el navegador (ms epoch) → segundos para FROM_UNIXTIME.
// Fuera de [−24 h, +5 min] (reloj del dispositivo mal) se usa la hora de llegada.
const ocurrido = (t) => {
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  const ahora = Date.now();
  return n >= ahora - 86_400_000 && n <= ahora + 300_000 ? Math.round(n) / 1000 : null;
};

/** POST /public/funnel-eventos — lote de eventos anónimos del navegador. */
async function registrarEventos(req, res) {
  const { sesion, visitante, dispositivo, eventos } = req.body || {};
  if (!texto(sesion, RE_SESION) || !Array.isArray(eventos)) {
    return res.status(400).json({ message: 'Lote inválido' });
  }
  const disp = dispositivo === 'mobile' || dispositivo === 'desktop' ? dispositivo : null;
  const visitanteId = texto(visitante, RE_SESION);
  const filas = eventos
    .slice(0, MAX_EVENTOS_POR_LOTE)
    .filter((e) => e && EVENTOS_PERMITIDOS.has(e.evento))
    .map((e) => ({
      sesion_id: sesion,
      visitante_id: visitanteId,
      evento: e.evento,
      pantalla: texto(e.pantalla, RE_PANTALLA),
      campo: texto(e.campo, RE_CAMPO),
      etiqueta: etiqueta(e.etiqueta),
      valor: entero(e.valor),
      motivo: e.motivo === undefined || e.motivo === null ? null : texto(String(e.motivo), RE_MOTIVO),
      dispositivo: disp,
      pos_x: milesimo(e.px),
      pos_y: milesimo(e.py),
      ancho_vista: anchoVista(e.w),
      ocurrido_s: ocurrido(e.t),
    }));
  try {
    await FunnelEventosModel.insertar(filas);
    return res.status(204).end();
  } catch (error) {
    console.error('❌ Error guardando eventos del funnel:', error.message);
    return res.status(500).json({ message: 'No se pudieron guardar los eventos' });
  }
}

const hoy = () => new Date().toISOString().slice(0, 10);
const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/** GET /admin/mapa-caliente/resumen?desde&hasta&dispositivo */
async function obtenerResumen(req, res) {
  const { desde, hasta, dispositivo } = filtroPeriodo(req);
  if (desde > hasta) return res.status(400).json({ message: '«Desde» no puede ser posterior a «hasta»' });
  try {
    const data = await FunnelEventosModel.resumen({ desde, hasta, dispositivo });
    return res.json(data);
  } catch (error) {
    console.error('❌ Error en resumen del mapa caliente:', error);
    return res.status(500).json({ message: 'No se pudo calcular el resumen' });
  }
}

function filtroPeriodo(req) {
  const desde = RE_FECHA.test(req.query.desde || '') ? req.query.desde : haceDias(29);
  const hasta = RE_FECHA.test(req.query.hasta || '') ? req.query.hasta : hoy();
  const dispositivo = ['mobile', 'desktop'].includes(req.query.dispositivo) ? req.query.dispositivo : undefined;
  return { desde, hasta, dispositivo };
}

/** GET /admin/mapa-caliente/pantalla?pantalla=…&desde&hasta&dispositivo — clicks, campos, tiempos y esperas. */
async function obtenerDetallePantalla(req, res) {
  const pantalla = texto(req.query.pantalla, RE_PANTALLA);
  if (!pantalla) return res.status(400).json({ message: 'Pantalla inválida' });
  try {
    const data = await FunnelEventosModel.detallePantalla({ ...filtroPeriodo(req), pantalla });
    return res.json(data);
  } catch (error) {
    console.error('❌ Error en detalle de pantalla del mapa caliente:', error);
    return res.status(500).json({ message: 'No se pudo calcular el detalle' });
  }
}

/** GET /admin/mapa-caliente/recorrido/:sesion — todos los eventos de una sesión, en orden. */
async function obtenerRecorrido(req, res) {
  const sesion = texto(req.params.sesion, RE_SESION);
  if (!sesion) return res.status(400).json({ message: 'Sesión inválida' });
  try {
    const data = await FunnelEventosModel.recorrido(sesion);
    return res.json(data);
  } catch (error) {
    console.error('❌ Error en recorrido del mapa caliente:', error);
    return res.status(500).json({ message: 'No se pudo obtener el recorrido' });
  }
}

// Capturas del mapa visual (las genera testing-setup/capturas/capturar.js):
// uploads/mapa-visual/<pantalla con «:» → «_»>-<celular|computadora>.png + .json
const DIR_CAPTURAS = path.join(__dirname, '../../uploads/mapa-visual');
function archivoCaptura(pantalla, dispositivo) {
  const nombre = `${pantalla.replace(/:/g, '_')}-${dispositivo === 'mobile' ? 'celular' : 'computadora'}`;
  return path.join(DIR_CAPTURAS, nombre);
}
const dispositivoVisual = (req) => (req.query.dispositivo === 'mobile' ? 'mobile' : 'desktop');

/** GET /admin/mapa-caliente/visual?pantalla&dispositivo&desde&hasta — puntos + diseño de la captura. */
async function obtenerVisual(req, res) {
  const pantalla = texto(req.query.pantalla, RE_PANTALLA);
  if (!pantalla) return res.status(400).json({ message: 'Pantalla inválida' });
  const { desde, hasta } = filtroPeriodo(req);
  const dispositivo = dispositivoVisual(req);
  try {
    const data = await FunnelEventosModel.visual({ desde, hasta, dispositivo, pantalla });
    let captura = null;
    try {
      captura = JSON.parse(await fs.promises.readFile(`${archivoCaptura(pantalla, dispositivo)}.json`, 'utf8'));
    } catch {
      /* todavía no hay captura de esta pantalla */
    }
    return res.json({ ...data, dispositivo, captura });
  } catch (error) {
    console.error('❌ Error en mapa visual:', error);
    return res.status(500).json({ message: 'No se pudo calcular el mapa visual' });
  }
}

/** GET /admin/mapa-caliente/visual/captura?pantalla&dispositivo — la imagen (con login, no es pública). */
async function obtenerCaptura(req, res) {
  const pantalla = texto(req.query.pantalla, RE_PANTALLA);
  if (!pantalla) return res.status(400).json({ message: 'Pantalla inválida' });
  const archivo = `${archivoCaptura(pantalla, dispositivoVisual(req))}.png`;
  if (!archivo.startsWith(DIR_CAPTURAS + path.sep) || !fs.existsSync(archivo)) {
    return res.status(404).json({ message: 'Todavía no hay captura de esta pantalla' });
  }
  res.set('Cache-Control', 'private, max-age=300');
  return res.sendFile(archivo);
}

/** GET /admin/mapa-caliente/clarity  ·  POST /admin/mapa-caliente/clarity/actualizar */
async function obtenerClarity(req, res) {
  try {
    const data = await clarityExportService.obtenerResumen({ forzar: req.method === 'POST' });
    return res.json(data);
  } catch (error) {
    console.error('❌ Error consultando Clarity:', error);
    return res.status(500).json({ message: 'No se pudo consultar Clarity' });
  }
}

module.exports = {
  registrarEventos,
  obtenerResumen,
  obtenerDetallePantalla,
  obtenerRecorrido,
  obtenerVisual,
  obtenerCaptura,
  obtenerClarity,
};
