// ─── Cober Flow — venta autogestiva por WhatsApp ────────────────────────────
//
// Port CommonJS del bot original (bot-wss-baileys) adaptado a
// cober360-venta-autogestiva:
//   · estado en tabla `cober_flow_sesiones` (no Map en RAM)
//   · cotización real contra la DB de esta unidad (FormLead.cotizarLead)
//   · descuentos por medio de pago: crédito 45% · resto 20%
//   · hand-off a /autogestion/iniciar?next=/autogestion/poliza?cotizacion_id=<id>
//
// Punto de entrada: se llama desde whatsappWebhookController.recibirMensaje
// ANTES del filtro "sólo prospectos".

const sessionStore = require('./sessionStore');
const safeSender = require('./safeSender');
const { tryParseJson, extractField } = require('./flowPayload');
const { construirYCotizar, aplicarDescuentoMedioPago, zonaEsValida } = require('./cotizacion');
const handoff = require('./handoff');
const planCard = require('./planCard');
const palabrasProhibidas = require('./palabrasProhibidas');
const { STATES, PLANES } = require('./states');

// ─── Configuración por entorno ──────────────────────────────────────────────
const SID = {
  apertura: process.env.COBER_FLOW_TPL_APERTURA,
  flowTitular: process.env.COBER_FLOW_FLOW_TITULAR,
  flowGrupo: process.env.COBER_FLOW_FLOW_GRUPO,
  medioPago: process.env.COBER_FLOW_TPL_MEDIO_PAGO,
  planesLista: process.env.COBER_FLOW_TPL_PLANES_LISTA,
  bifurcacion: process.env.COBER_FLOW_TPL_BIFURCACION,
};
const DELAY_MIN = Number(process.env.COBER_FLOW_PLANES_DELAY_MIN_MS || 120_000);
const DELAY_MAX = Number(process.env.COBER_FLOW_PLANES_DELAY_MAX_MS || 180_000);
// Descuentos por medio de pago: débito automático con tarjeta de crédito 45%,
// débito automático en cuenta 35%, efectivo/transferencia 20%.
const DESC_CREDITO = Number(process.env.COBER_FLOW_DESC_CREDITO || 45);
const DESC_DEBITO = Number(process.env.COBER_FLOW_DESC_DEBITO || 35);
const DESC_NORMAL = Number(process.env.COBER_FLOW_DESC_NORMAL || 20);
const CATALOGO_URL =
  process.env.COBER_FLOW_CATALOGO_URL || 'https://medicals.ar/planes-medicina-prepaga/medicals-v2/';

// Frases con las que el cliente activa el flujo. Configurable por env
// (COBER_FLOW_TRIGGERS, separadas por coma). Se comparan normalizadas: minúsculas,
// sin acentos, sin signos/emoji y con espacios colapsados.
const DEFAULT_TRIGGERS = [
  'quiero medicals',
  'hola medicals',
  'info medicals',
  'quiero afiliarme a medicals',
  'afiliarme a medicals',
  'quiero mi plan medicals',
];
const TRIGGERS = (process.env.COBER_FLOW_TRIGGERS
  ? process.env.COBER_FLOW_TRIGGERS.split(',')
  : DEFAULT_TRIGGERS
)
  .map(normalizeTrigger)
  .filter(Boolean);
// Cómo se nombra la frase en los mensajes al cliente (p. ej. el de reinicio).
const TRIGGER_DISPLAY = process.env.COBER_FLOW_TRIGGER_DISPLAY || 'QUIERO MEDICALS';

const OPT_OUT = ['stop', 'baja', 'darme de baja', 'no me escriban', 'no molestar'];
const TRANSCRIPT_MAX = 60;

// ─── Helpers ───────────────────────────────────────────────────────────────
function normalizeTrigger(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTrigger(text) {
  return TRIGGERS.includes(normalizeTrigger(text));
}

function isOptOut(text) {
  const l = String(text || '').trim().toLowerCase();
  return OPT_OUT.some((kw) => l === kw || l.includes(kw));
}

async function hasSession(telefono) {
  const s = await sessionStore.get(telefono);
  if (!s) return false;
  return s.estado !== STATES.START && !sessionStore.isTerminal(s.estado);
}

function delayMs() {
  const min = Number.isFinite(DELAY_MIN) ? DELAY_MIN : 120_000;
  const max = Math.max(Number.isFinite(DELAY_MAX) ? DELAY_MAX : 180_000, min);
  return Math.floor(min + Math.random() * (max - min));
}

function primerNombre(full) {
  return String(full || '').trim().split(/\s+/)[0] || '';
}

function fmtMoney(n) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(Math.round(Number(n) || 0))
    .replace(/ /g, ' ');
}

function resolverPlan(text) {
  const l = String(text || '').toLowerCase().trim().replace(/[\s_]/g, '');
  if (!l) return null;
  const pos = { 1: 'MD150', 2: 'MD250', 3: 'MD350', 4: 'MD450' };
  if (pos[l]) return pos[l];
  return (
    PLANES.find((p) => {
      const n = p.toLowerCase();
      return l === n || l.includes(n) || n.includes(l);
    }) || null
  );
}

// ─── Transcript / conversación ─────────────────────────────────────────────
async function record(telefono, session, dir, text) {
  const t = (session.data.transcript || []).concat([{ d: dir, t: String(text).slice(0, 900), at: new Date().toISOString() }]);
  session.data.transcript = t.slice(-TRANSCRIPT_MAX);
  await sessionStore.patchData(telefono, { transcript: session.data.transcript });

  if (session.data.conversacionId) {
    try {
      const ChatService = require('../chatService');
      await ChatService.registrarMensaje({
        conversacion_id: session.data.conversacionId,
        mensaje: text,
        tipo: dir === 'in' ? 'recibido' : 'enviado',
        origen: dir === 'in' ? 'cliente' : 'sistema',
        estado_entrega: 'entregado',
        metadata: { fuente: 'cober_flow' },
      });
    } catch (e) {
      console.error('[CoberFlow] registrarMensaje live falló:', e.message);
    }
  }
}

async function backfillConversacion(telefono, prospectoId, session) {
  try {
    const ChatService = require('../chatService');
    const conv = await ChatService.obtenerOCrearConversacionProspecto(prospectoId, telefono, null, 'manual', null);
    const convId = conv && (conv.id || conv.conversacion_id);
    if (!convId) return;
    for (const m of session.data.transcript || []) {
      await ChatService.registrarMensaje({
        conversacion_id: convId,
        mensaje: m.t,
        tipo: m.d === 'in' ? 'recibido' : 'enviado',
        origen: m.d === 'in' ? 'cliente' : 'sistema',
        estado_entrega: 'entregado',
        metadata: { fuente: 'cober_flow', backfill: true },
      });
    }
    session.data.conversacionId = convId;
    await sessionStore.patchData(telefono, { conversacionId: convId });
  } catch (e) {
    console.error('[CoberFlow] backfill conversación falló:', e.message);
  }
}

// Envíos que además quedan en el transcript.
async function say(telefono, session, text) {
  await safeSender.sendText(telefono, text);
  await record(telefono, session, 'out', text);
}

async function tpl(telefono, session, sid, vars, fallbackText) {
  if (sid) {
    try {
      await safeSender.sendTemplate(telefono, sid, vars || {});
      // En el transcript guardamos el texto equivalente (más útil en el panel).
      await record(telefono, session, 'out', fallbackText || `[template ${sid}]`);
      return;
    } catch (e) {
      console.error(`[CoberFlow] template ${sid} falló, uso texto plano:`, e.message);
    }
  }
  if (fallbackText) await say(telefono, session, fallbackText);
}

// ─── Paso 1: arranque ──────────────────────────────────────────────────────

const APERTURA_FALLBACK =
  '¡Hola! 👋 Bienvenido/a a *Medical\'s*.\n\n' +
  'Cotizás y te afiliás 100% por WhatsApp, sin llamadas ni papeleo, y accedés a descuentos exclusivos por este canal.\n\n' +
  '¿La cobertura es para vos o para tu grupo familiar?\n\n' +
  '1) Solo para mí\n2) Grupo familiar';

// Si el template de apertura tiene una variable {{1}} (nombre), se activa con
// COBER_FLOW_TPL_APERTURA_VAR=1. Si no, se manda sin variables.
function aperturaVars(data) {
  if (process.env.COBER_FLOW_TPL_APERTURA_VAR === '1') {
    return { 1: primerNombre(data && data.nombreApellido) || 'qué bueno tenerte' };
  }
  return {};
}

/**
 * Arranca el flujo (borra sesión previa) y manda la apertura.
 * @param {object} [opts]
 * @param {string} [opts.triggerText]  texto que quedó en el transcript
 * @param {string} [opts.nombre]       nombre para personalizar / precargar
 * @param {object} [opts.prefill]      campos a precargar en session.data (dni, email, zona…)
 */
async function startFlow(telefono, opts = {}) {
  const { triggerText, nombre, prefill } = opts;
  await sessionStore.reset(telefono);
  const session = await sessionStore.getOrCreate(telefono);
  const data = { flowType: 'cober_flow', transcript: [] };
  if (nombre) data.nombreApellido = nombre;
  if (prefill && typeof prefill === 'object') {
    for (const [k, v] of Object.entries(prefill)) {
      if (v !== undefined && v !== null && v !== '') data[k] = v;
    }
  }
  session.data = data;
  await sessionStore.update(telefono, { estado: STATES.APERTURA_ENVIADA, data });
  await record(telefono, session, 'in', triggerText || `[apertura enviada — ${TRIGGER_DISPLAY}]`);

  await tpl(telefono, session, SID.apertura, aperturaVars(data), APERTURA_FALLBACK);
}

/**
 * Punto de entrada para la landing: envía el template de apertura de forma
 * business-initiated. `telefono` ya normalizado (+549…).
 */
async function iniciarDesdeLanding(telefono, { nombre, dni, email, zona } = {}) {
  await startFlow(telefono, {
    nombre,
    prefill: { dni, email, zona },
    triggerText: '[inicio desde la landing]',
  });
}

// ─── Paso 2: respuesta a la apertura ───────────────────────────────────────
async function handleApertura(telefono, session, text) {
  const l = text.toLowerCase().trim();
  const titular = ['solo_mi', 'solo para mi', 'solo para mí', 'solo_para_mi', 'titular', '1'].includes(l);
  const grupo = ['familia', 'grupo familiar', 'grupo_familiar', 'grupo', '2'].includes(l);

  if (titular) {
    session.data.flowSubType = 'titular';
    await sessionStore.update(telefono, { estado: STATES.TITULAR_ENVIADO, data: session.data });
    await tpl(telefono, session, SID.flowTitular, {}, 'Completá tus datos para cotizar (nombre, edad, email, DNI, zona y tipo de afiliación).');
    return;
  }
  if (grupo) {
    session.data.flowSubType = 'grupo_familiar';
    await sessionStore.update(telefono, { estado: STATES.GRUPO_ENVIADO, data: session.data });
    await tpl(telefono, session, SID.flowGrupo, {}, 'Completá los datos de tu grupo familiar para cotizar.');
    return;
  }
  await say(telefono, session, 'Para continuar, elegí una opción: 1) Solo para mí  ·  2) Grupo familiar');
}

// ─── Paso 3: WhatsApp Flow completado ──────────────────────────────────────
async function handleFlowCompletion(telefono, session, text) {
  const raw = tryParseJson(text);
  if (!raw) {
    await say(telefono, session, 'Para continuar, completá el formulario que te envié.');
    return;
  }

  // Log del payload crudo: los SINGLE_SELECT de los Flows de Twilio no traen un
  // `name` explícito, así que la clave real puede variar. Este log deja ver los
  // nombres exactos en la primera prueba real.
  console.log(`[CoberFlow] Flow payload (${telefono}):`, JSON.stringify(raw));

  const d = session.data;
  d.nombreApellido = extractField(raw, 'nombre_apellido', 'nombre', 'name', 'full_name', 'nombre_y_apellido');
  d.edad = extractField(raw, 'edad', 'age', 'ingresa_tu_edad');
  d.email = extractField(raw, 'email', 'correo', 'mail');
  d.dni = extractField(raw, 'dni', 'documento', 'document');
  d.zona = extractField(raw, 'zona', 'zona_residencia', 'provincia', 'region', 'resid', 'donde', 'residis', 'reside', 'donde_residis');
  d.tipoAfiliacion = extractField(raw, 'tipo_afiliacion', 'afiliacion', 'afiliaci', 'tipo_de', 'affiliation');
  d.sueldoBruto = extractField(raw, 'sueldo_bruto', 'sueldo', 'salary', 'sueldo_bruto_mensual');
  d.categoriaMonotributo = extractField(raw, 'categoria_monotributo', 'monotributo', 'categoria', 'seleccione_categoria');

  if (d.flowSubType === 'grupo_familiar') {
    d.cantidadTotal = extractField(raw, 'cantidad_total', 'cantidad', 'total_de_miembros', 'miembros', 'total_miembros');
    const integrantes = [];
    for (let i = 2; i <= 4; i++) {
      const edad = extractField(raw, `edad_integrante_${i}`, `edad_${i}`);
      const vinculo = extractField(
        raw,
        `vinculo_persona_${i}`,
        `vinculo_integrante_${i}`,
        `vinculo_${i}`
      );
      if (edad !== undefined || vinculo !== undefined) integrantes.push({ edad, vinculo });
    }
    if (integrantes.length) d.integrantes = integrantes;
  }

  await sessionStore.patchData(telefono, d);

  if (!zonaEsValida(d.zona)) {
    await say(
      telefono,
      session,
      'Gracias por tu interés 😊\n\nPor ahora la cobertura está disponible sólo para CABA y AMBA, así que no podemos avanzar con la cotización.'
    );
    await sessionStore.setState(telefono, STATES.DERIVADO);
    return;
  }

  const edad = parseInt(d.edad, 10);
  if (!edad || Number.isNaN(edad)) {
    await derivar(telefono, session, 'Tuvimos un inconveniente al leer tus datos. Un asesor se va a contactar con vos.');
    return;
  }

  await enviarMedioDePago(telefono, session);
}

// ─── Paso 3b: medio de pago ────────────────────────────────────────────────
async function enviarMedioDePago(telefono, session) {
  await sessionStore.setState(telefono, STATES.MEDIO_PAGO_ENVIADO);
  await tpl(
    telefono,
    session,
    SID.medioPago,
    {},
    'Para terminar tu cotización, elegí cómo vas a pagar la cuota mensual:\n\n' +
      `1) Débito automático con tarjeta de crédito — ${DESC_CREDITO}% OFF\n` +
      `2) Débito automático en cuenta — ${DESC_DEBITO}% OFF\n` +
      '3) Efectivo\n' +
      '4) Transferencia'
  );
}

function normalizarMedioPago(text) {
  const l = text.toLowerCase().trim();
  const map = { 1: 'credito', 2: 'debito', 3: 'efectivo', 4: 'transferencia' };
  if (map[l]) return map[l];
  if (['credito', 'crédito', 'tarjeta', 'tarjeta_credito'].some((k) => l.includes(k))) return 'credito';
  if (l.includes('debito') || l.includes('débito')) return 'debito';
  if (l.includes('efectivo')) return 'efectivo';
  if (l.includes('transfer')) return 'transferencia';
  return null;
}

async function handleMedioPago(telefono, session, text) {
  const medio = normalizarMedioPago(text);
  if (!medio) {
    await say(telefono, session, 'Para continuar, elegí una opción de medio de pago (1 a 4).');
    return;
  }
  session.data.medioPago = medio;
  session.data.descuentoPorcentaje =
    medio === 'credito' ? DESC_CREDITO : medio === 'debito' ? DESC_DEBITO : DESC_NORMAL;
  await sessionStore.patchData(telefono, session.data);

  // Efectivo / transferencia: el % no se muestra en las opciones; se le aclara
  // recién ahora que el descuento es por afiliarse de forma autogestiva.
  if (medio === 'efectivo' || medio === 'transferencia') {
    await say(
      telefono,
      session,
      `¡Buenísimo! Como te afiliás de forma autogestiva por este canal, obtenés un ${DESC_NORMAL}% de descuento 🙌`
    );
  }

  await continuarAAgradecimiento(telefono, session);
}

// ─── Paso 3c: agradecimiento + link al catálogo + espera ───────────────────
async function continuarAAgradecimiento(telefono, session) {
  const nombre = primerNombre(session.data.nombreApellido);
  const datosDe = session.data.flowSubType === 'titular' ? 'tus datos' : 'los datos de tu grupo familiar';
  await say(
    telefono,
    session,
    `¡Buenísimo${nombre ? ', ' + nombre : ''}! Ya tenemos ${datosDe} 🙌\n\n` +
      `Mientras tanto podés ir mirando los planes acá:\n${CATALOGO_URL}\n\n` +
      'En un momento te paso las opciones para que elijas la que más te convenga.'
  );
  await sessionStore.update(telefono, {
    estado: STATES.PLANES_COMPARTIDOS,
    planesOfrecerInSec: Math.round(delayMs() / 1000),
  });
}

// ─── Paso 3d: ofrecer los planes (sin precio) ──────────────────────────────
async function enviarPlanesOfrecidos(telefono) {
  const session = await sessionStore.get(telefono);
  if (!session || session.estado !== STATES.PLANES_COMPARTIDOS) return;

  await sessionStore.update(telefono, { estado: STATES.PLANES_OFRECIDOS, planesOfrecerAt: null });
  await tpl(
    telefono,
    session,
    SID.planesLista,
    {},
    'Estos son los planes disponibles. Respondé con el número o el nombre:\n\n' +
      PLANES.map((p, i) => `${i + 1}. ${p}`).join('\n')
  );
}

// ─── Paso 4: selección de plan → cotización real ───────────────────────────
async function handlePlanSelection(telefono, session, text) {
  const l = text.toLowerCase().trim();
  if (l.includes('asesor')) {
    await derivar(telefono, session);
    return;
  }

  const nombrePlan = resolverPlan(text);
  if (!nombrePlan) {
    await say(telefono, session, 'Para continuar, elegí uno de los planes disponibles (1 a 4 o el nombre).');
    return;
  }

  let prospectoId;
  let resultados;
  try {
    const out = await construirYCotizar(telefono, session.data);
    prospectoId = out.prospectoId;
    resultados = out.resultados;
  } catch (err) {
    console.error('[CoberFlow] cotización falló:', err.message);
    await derivar(telefono, session, 'Tuvimos un inconveniente al calcular tu cotización. Un asesor se va a contactar con vos.');
    return;
  }

  const planCotizado = (resultados || []).find(
    (p) => String(p.plan_nombre).toUpperCase() === nombrePlan
  );
  if (!planCotizado) {
    await derivar(telefono, session, 'Tuvimos un inconveniente con tu cotización. Un asesor se va a contactar con vos.');
    return;
  }

  const descuentoPct = Number(session.data.descuentoPorcentaje) || 0;
  const label =
    session.data.medioPago === 'credito'
      ? 'Débito automático con tarjeta de crédito'
      : session.data.medioPago === 'debito'
        ? 'Débito automático en cuenta'
        : 'Afiliación autogestiva';
  const { precioFinal, breakdown } = aplicarDescuentoMedioPago(planCotizado, descuentoPct, label);

  session.data.prospectoId = prospectoId;
  session.data.planSeleccionadoNombre = planCotizado.plan_nombre;
  session.data.planSeleccionadoPrecio = precioFinal;
  session.data.planSeleccionadoCotizacionId = planCotizado.cotizacion_id;
  await sessionStore.update(telefono, { estado: STATES.PLAN_SELECCIONADO, data: session.data });

  // Ahora que hay prospecto, volcamos la conversación al panel.
  await backfillConversacion(telefono, prospectoId, session);

  // Card de cotización (best-effort).
  try {
    const url = await planCard.generarImagenCotizacion(telefono, {
      plan: planCotizado.plan_nombre,
      tipo: session.data.flowSubType === 'titular' ? 'INDIVIDUAL' : 'GRUPO FAMILIAR',
      categoria: session.data.edad ? `${session.data.edad} años` : undefined,
      precioFinal,
      valorLista: breakdown.valorLista,
      aportes: breakdown.aportes,
      bonificaciones: breakdown.bonificaciones,
    });
    await safeSender.sendMedia(telefono, url, '¡Excelente elección! 😊 Mirá el detalle de tu cotización 👇');
    await record(telefono, session, 'out', `[card cotización] ${url}`);
  } catch (err) {
    console.error('[CoberFlow] card falló, mando texto:', err.message);
    await say(telefono, session, `Tu plan elegido: ${planCotizado.plan_nombre} — ${fmtMoney(precioFinal)} por mes.`);
  }

  await sessionStore.setState(telefono, STATES.BIFURCACION_ENVIADA);
  await tpl(
    telefono,
    session,
    SID.bifurcacion,
    { 1: planCotizado.plan_nombre, 2: fmtMoney(precioFinal) },
    `Elegiste ${planCotizado.plan_nombre} — ${fmtMoney(precioFinal)} por mes.\n\n¿Cómo querés seguir?\n1) Seguir por WhatsApp\n2) Hablar con un asesor`
  );
}

// ─── Paso 5: bifurcación ───────────────────────────────────────────────────
async function handleBifurcacion(telefono, session, text) {
  const l = text.toLowerCase().trim();
  const asesor = l === 'hablar_asesor' || l === '2' || l.includes('asesor');
  const whatsapp = l === 'seguir_whatsapp' || l === '1' || l.includes('whatsapp') || l.includes('seguir');

  if (asesor) {
    await derivar(telefono, session);
    return;
  }
  if (!whatsapp) {
    await say(telefono, session, 'Elegí una opción: 1) Seguir por WhatsApp  ·  2) Hablar con un asesor');
    return;
  }

  const d = session.data;
  const partes = String(d.nombreApellido || '').trim().split(/\s+/);
  const { linked, clienteId } = await handoff.asegurarClienteLinkeado({
    dni: d.dni,
    telefono,
    nombre: partes[0] || 'Sin nombre',
    apellido: partes.slice(1).join(' ') || '.',
    localidad: d.zona || 'CABA',
    correo: d.email,
    prospectoId: d.prospectoId,
  });

  const cotId = d.planSeleccionadoCotizacionId;
  let mensaje;
  if (linked && clienteId) {
    // Acceso directo: cae en la póliza precargada, sin OTP. Link válido 24 h.
    const link = handoff.linkAccesoDirecto(clienteId, cotId);
    mensaje =
      '¡Listo! 🙌 Ya tenés todo cargado: tus datos, tu grupo y la cotización.\n\n' +
      'Terminá tu afiliación acá (completás la declaración de salud, subís tu DNI y generás la solicitud). El link vale 24 hs:\n\n' +
      link;
  } else {
    // No se pudo linkear (cuenta verificada de otro teléfono, etc.): OTP.
    const link = handoff.linkConOtp(cotId);
    mensaje =
      'Perfecto 🙌 Seguí tu afiliación en este link. Vas a recibir un código por WhatsApp para validar tu identidad y después completás la solicitud:\n\n' +
      link;
  }

  await say(telefono, session, mensaje);
  await sessionStore.setState(telefono, STATES.FINALIZADO_WHATSAPP);
}

// ─── Derivación ────────────────────────────────────────────────────────────
async function derivar(telefono, session, mensaje) {
  await say(
    telefono,
    session,
    mensaje || 'Perfecto. Un asesor se va a contactar con vos para continuar la gestión. ¡Gracias!'
  );
  await sessionStore.setState(telefono, STATES.DERIVADO);
}

// ─── Mensaje de cierre cuando el mensaje no es sobre la venta autogestiva ──
// Se manda una sola vez y a continuación se borra la sesión (se corta el flujo).
function mensajeFueraDeTema(bloqueo) {
  const categoria = bloqueo && bloqueo.categoria;
  const retomar =
    `Cuando quieras cotizar o afiliarte a *Medical's*, escribime *${TRIGGER_DISPLAY}* ` +
    'y lo hacemos al toque, 100% por WhatsApp. 💙';

  if (categoria === 'numero_equivocado') {
    return (
      '¡Perdón por la molestia! 🙏\n\n' +
      "Este WhatsApp es exclusivo de *Medical's* (planes de salud): se usa sólo para cotizar y " +
      'afiliarse por este medio. Parece que llegaste acá por error, así que cerramos la conversación ' +
      'y no te vamos a escribir más.\n\n' +
      `Si en algún momento querés un plan de salud, escribí *${TRIGGER_DISPLAY}*.`
    );
  }

  if (categoria === 'queja') {
    return (
      'Lamento el mal momento. 🙏\n\n' +
      "Este es el canal oficial de *Medical's* para cotizar y afiliarte a un plan de salud por " +
      'WhatsApp, sin llamadas ni papeleo. Por acá no puedo ayudarte con otra cosa, así que cierro ' +
      'la conversación por ahora.\n\n' +
      retomar
    );
  }

  // Resto de categorías: temas ajenos (juegos, préstamos, recargas, apuestas, packs…).
  return (
    '¡Gracias por escribir! 🙌\n\n' +
    "Te cuento que este canal es *solo para Medical's*: acá cotizás y te afiliás a tu plan de " +
    'salud en minutos, con descuentos exclusivos por WhatsApp y sin trámites. No es un canal de ' +
    'consultas generales ni de otros servicios, así que voy a cerrar esta conversación.\n\n' +
    retomar
  );
}

// ─── Entrada principal ─────────────────────────────────────────────────────
async function handle(telefono, rawText) {
  const text = String(rawText || '').trim();
  if (!text) return;

  if (isOptOut(text)) {
    await sessionStore.markOptOut(telefono);
    await safeSender.sendText(telefono, 'Listo, no te vamos a enviar más mensajes por este medio. ¡Gracias por avisar!');
    return;
  }

  // El trigger explícito (QUIERO MEDICALS, etc.) reinicia el flujo desde cero,
  // incluso a mitad de una sesión activa.
  if (isTrigger(text)) {
    await startFlow(telefono, { triggerText: text });
    return;
  }

  const session = await sessionStore.get(telefono);
  const sesionActiva =
    session && session.estado !== STATES.START && !sessionStore.isTerminal(session.estado);

  // ─── Filtro de temas ajenos a la venta autogestiva de Medical's ─────────
  // préstamos, "jueguitos" (Free Fire, Roblox…), recargas, apuestas, packs, etc.
  // Nunca arrancan el flujo; si hay una sesión activa, la cortan con un mensaje.
  const bloqueo = palabrasProhibidas.detectar(text);
  if (bloqueo) {
    if (sesionActiva) {
      await record(telefono, session, 'in', text);
      console.log(
        `[CoberFlow] [${telefono}] fuera de tema (${bloqueo.categoria}/${bloqueo.termino}) ` +
          `grav=${bloqueo.gravedad} estado=${session.estado} — corto el flujo`
      );
      await say(telefono, session, mensajeFueraDeTema(bloqueo));
      await sessionStore.reset(telefono);
    } else {
      console.log(
        `[CoberFlow] [${telefono}] mensaje fuera de tema ignorado (${bloqueo.categoria}/${bloqueo.termino})`
      );
    }
    return;
  }

  // Sin sesión activa, cualquier mensaje entrante arranca el flujo: ya no hace
  // falta escribir la frase exacta ("hola medicals", etc.).
  if (!sesionActiva) {
    console.log(`[CoberFlow] [${telefono}] arranco el flujo por mensaje entrante: "${text.slice(0, 60)}"`);
    await startFlow(telefono, { triggerText: text });
    return;
  }

  console.log(`[CoberFlow] [${telefono}] estado=${session.estado} msg="${text.slice(0, 80)}"`);
  await record(telefono, session, 'in', text);

  try {
    switch (session.estado) {
      case STATES.APERTURA_ENVIADA:
        return await handleApertura(telefono, session, text);
      case STATES.TITULAR_ENVIADO:
      case STATES.GRUPO_ENVIADO:
        return await handleFlowCompletion(telefono, session, text);
      case STATES.MEDIO_PAGO_ENVIADO:
        return await handleMedioPago(telefono, session, text);
      case STATES.PLANES_COMPARTIDOS:
        return await enviarPlanesOfrecidos(telefono); // cualquier mensaje adelanta la espera
      case STATES.PLANES_OFRECIDOS:
        return await handlePlanSelection(telefono, session, text);
      case STATES.PLAN_SELECCIONADO:
      case STATES.BIFURCACION_ENVIADA:
        return await handleBifurcacion(telefono, session, text);
      default:
        await sessionStore.reset(telefono);
    }
  } catch (err) {
    console.error(`[CoberFlow] error procesando ${telefono}:`, err);
    await safeSender.sendText(
      telefono,
      `Tuvimos un inconveniente 😕 Escribí *${TRIGGER_DISPLAY}* y arrancamos de nuevo.`
    );
    await sessionStore.reset(telefono);
  }
}

// ─── Job de barrido (llamado por coberFlowSweepJob) ────────────────────────
async function runSweep() {
  const due = await sessionStore.dueForPlanes();
  for (const s of due) {
    try {
      await enviarPlanesOfrecidos(s.telefono);
    } catch (err) {
      console.error(`[CoberFlow] sweep planes ${s.telefono}:`, err.message);
    }
  }
  try {
    const nStale = await sessionStore.expireStale(24);
    const nTerm = await sessionStore.expireTerminal(72);
    if (nStale || nTerm) console.log(`[CoberFlow] sweep: ${nStale} abandonadas + ${nTerm} terminadas purgadas`);
  } catch (err) {
    console.error('[CoberFlow] sweep expire:', err.message);
  }
}

module.exports = { isTrigger, hasSession, handle, runSweep, iniciarDesdeLanding };
