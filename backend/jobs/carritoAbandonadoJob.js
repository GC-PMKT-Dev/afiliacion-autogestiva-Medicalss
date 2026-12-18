// ─── Job de carrito abandonado (autogestión web) ───────────────────────────
//
// Cada 5 minutos:
//   1. Detecta clientes de la landing sin póliza y con más de
//      CARRITO_ABANDONADO_MINUTOS de inactividad, y los encola en
//      carrito_abandonado_envios con la foto de sus datos (payload).
//   2. Envía los pendientes por POST a CARRITO_ABANDONADO_URL, con reintentos.
//
// Sin CARRITO_ABANDONADO_URL corre en modo simulación: detecta y guarda el
// payload con estado 'simulado', sin enviar nada. Sirve para revisar en la base
// qué se mandaría antes de tener el endpoint.
//
// Horario hábil (el lead lo trabaja una persona): sólo corre de lunes a
// viernes de 9 a 18 h de Buenos Aires, fuera de feriados nacionales, y la
// inactividad se cuenta en minutos hábiles — misma regla que la reasignación
// automática de cober360 (jobs/ReasignacionAutomaticaJob.js).
//
// Ver models/clientes/carritoAbandonadoModel.js para la regla de detección.

const cron = require('node-cron');
const axios = require('axios');
const CarritoAbandonadoModel = require('../models/clientes/carritoAbandonadoModel');
const Holidays = require('../utils/holidays');

const HORA_INICIO = 9;
const HORA_FIN = 18; // inclusive: corre hasta las 18:59, igual que la reasignación

/** Día de semana (0=domingo), hora y fecha (YYYY-MM-DD) en Buenos Aires. */
function ahoraBA(fecha = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: Holidays.TIMEZONE,
      weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(fecha)
      .map((x) => [x.type, x.value])
  );
  const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dia: dias[p.weekday], hora: Number(p.hour), fecha: `${p.year}-${p.month}-${p.day}` };
}

/** null si es horario hábil; si no, el motivo por el que no corre. */
async function fueraDeHorario(fecha = new Date()) {
  const { dia, hora } = ahoraBA(fecha);
  if (dia === 0 || dia === 6 || hora < HORA_INICIO || hora > HORA_FIN) return 'fuera de L-V 9-18 h';
  const feriado = await Holidays.isHoliday(fecha);
  if (feriado) return `feriado (${feriado.localName || feriado.name})`;
  return null;
}

/** 09:00 de hoy en Buenos Aires expresado en UTC (Argentina es UTC-3 fijo). */
function inicioJornadaUtc(fecha = new Date()) {
  return `${ahoraBA(fecha).fecha} ${String(HORA_INICIO + 3).padStart(2, '0')}:00:00`;
}

const entero = (valor, porDefecto) => {
  const n = parseInt(valor, 10);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
};

function config() {
  return {
    url: (process.env.CARRITO_ABANDONADO_URL || '').trim(),
    token: (process.env.CARRITO_ABANDONADO_TOKEN || '').trim(),
    minutos: entero(process.env.CARRITO_ABANDONADO_MINUTOS, 60),
    // 120 h: un lead de viernes a la tarde sigue en ventana el martes después
    // de un fin de semana largo.
    ventanaHoras: entero(process.env.CARRITO_ABANDONADO_VENTANA_HORAS, 120),
    // Por defecto sólo teléfonos validados con el código: los no validados
    // pueden tener el número mal escrito. CARRITO_ABANDONADO_SOLO_VERIFICADOS=0
    // los incluye (el payload trae telefono_verificado para distinguirlos).
    soloVerificados: process.env.CARRITO_ABANDONADO_SOLO_VERIFICADOS !== '0',
    maxIntentos: entero(process.env.CARRITO_ABANDONADO_MAX_INTENTOS, 5),
    timeoutMs: entero(process.env.CARRITO_ABANDONADO_TIMEOUT_MS, 10000),
    lote: 50,
  };
}

async function enviar(cfg, envio) {
  const payload = JSON.parse(envio.payload);
  try {
    const res = await axios.post(cfg.url, payload, {
      timeout: cfg.timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
      },
      // Cualquier status se resuelve: el 2xx se evalúa acá abajo.
      validateStatus: () => true,
    });
    const detalle = (typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '')).slice(0, 1000);
    if (res.status >= 200 && res.status < 300) {
      await CarritoAbandonadoModel.marcarEnviado(envio.id, res.status, detalle);
      return true;
    }
    await registrarFalla(cfg, envio, res.status, detalle);
  } catch (err) {
    await registrarFalla(cfg, envio, null, String(err.message).slice(0, 1000));
  }
  return false;
}

async function registrarFalla(cfg, envio, status, detalle) {
  const intento = envio.intentos + 1;
  const agotado = intento >= cfg.maxIntentos;
  // Backoff lineal: 15, 30, 45... minutos.
  await CarritoAbandonadoModel.marcarFalla(envio.id, { status, detalle, agotado, reintentoMinutos: intento * 15 });
  console.warn(
    `⚠️ [CarritoAbandonado] envío ${envio.id} (cliente ${envio.cliente_id}) falló` +
      ` (intento ${intento}/${cfg.maxIntentos}${status ? `, HTTP ${status}` : ''}): ${detalle.slice(0, 200)}`
  );
}

async function ejecutar() {
  const motivo = await fueraDeHorario();
  if (motivo) return { omitido: motivo };

  const cfg = config();
  const simulado = !cfg.url;

  const detectados = await CarritoAbandonadoModel.detectar({ ...cfg, inicioJornadaUtc: inicioJornadaUtc() });
  let nuevos = 0;
  for (const d of detectados) {
    if (await CarritoAbandonadoModel.registrar(d, simulado ? 'simulado' : 'pendiente')) nuevos++;
  }

  let enviados = 0;
  if (!simulado) {
    for (const envio of await CarritoAbandonadoModel.pendientes(cfg.lote)) {
      // Pudo haber generado la póliza entre la detección y un reintento.
      if (envio.tiene_poliza) {
        await CarritoAbandonadoModel.marcarDescartado(envio.id);
        continue;
      }
      if (await enviar(cfg, envio)) enviados++;
    }
  }

  if (nuevos || enviados) {
    console.log(
      `🛒 [CarritoAbandonado] ${nuevos} detectado(s)` +
        (simulado ? ' (simulación: sin CARRITO_ABANDONADO_URL, no se envían)' : `, ${enviados} enviado(s)`)
    );
  }
  return { detectados: nuevos, enviados, simulado };
}

let corriendo = false;
let task = null;

async function tick() {
  if (corriendo) return; // evita solapamiento si un ciclo tarda
  corriendo = true;
  try {
    await ejecutar();
  } catch (err) {
    console.error('❌ [CarritoAbandonado] error en el ciclo:', err.message);
  } finally {
    corriendo = false;
  }
}

function iniciar() {
  if (task) return;
  task = cron.schedule('*/5 * * * *', tick, { timezone: Holidays.TIMEZONE });
  const cfg = config();
  console.log(
    `✅ Job de carrito abandonado iniciado — cada 5 min en horario hábil (L-V 9-18 h, sin feriados), ${cfg.minutos} min hábiles sin actividad` +
      (cfg.url ? '' : ' (SIMULACIÓN: falta CARRITO_ABANDONADO_URL)')
  );
}

function detener() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { iniciar, detener, ejecutar, fueraDeHorario, inicioJornadaUtc };
