// Eventos propios de las landings estáticas (public/lp) para la pestaña «Mapa
// caliente» del admin: cada entrada a la landing (también al volver atrás), cada
// click (CTA, enlaces, botones, preguntas frecuentes, y clicks sobre algo que no
// es clickeable), tiempo activo y si se fue a otra pestaña. Mismas claves
// de persona/sesión y mismo endpoint que lib/analytics.ts: la landing y el resto
// del funnel quedan en la misma sesión. Sin NEXT_PUBLIC_FUNNEL_EVENTOS=1 es un
// script vacío.

const ACTIVO = process.env.NEXT_PUBLIC_FUNNEL_EVENTOS === '1'
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? ''

const script = (api: string) => `(function () {
  var URL_EVENTOS = ${JSON.stringify(`${api}/public/funnel-eventos`)};
  var VISITANTE_KEY = 'ag_funnel_vid';
  var SESION_KEY = 'ag_funnel_ses';
  var INACTIVIDAD_MS = 30 * 60 * 1000;
  var PANTALLA = 'landing';
  var memoria = {};

  function nuevoId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function visitante() {
    try {
      var v = localStorage.getItem(VISITANTE_KEY);
      if (!v) { v = nuevoId(); localStorage.setItem(VISITANTE_KEY, v); }
      return v;
    } catch (e) { return memoria.v || (memoria.v = nuevoId()); }
  }
  // Sesión compartida entre pestañas; nueva tras 30 min sin actividad.
  function tocarSesion(ahora) {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'); } catch (e) { s = memoria.s || null; }
    if (!s || typeof s.id !== 'string' || typeof s.t !== 'number' || ahora - s.t > INACTIVIDAD_MS) s = { id: nuevoId() };
    s.t = ahora;
    try { localStorage.setItem(SESION_KEY, JSON.stringify(s)); } catch (e) { memoria.s = s; }
    return s.id;
  }

  var INTERACTIVO = 'a[href],button,[role="button"],[role="tab"],[data-cta],summary,label,input,select,textarea';
  function limpiar(t) {
    var l = (t || '').replace(/[^\\p{L}\\p{N} ¿?¡!(),.:]/gu, ' ').replace(/\\s+/g, ' ').trim().slice(0, 120);
    return l || null;
  }
  function slug(t) {
    return (t || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  }

  var dispositivo = window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop';
  var cola = [];
  var timer = null;
  var desde = document.visibilityState === 'visible' ? Date.now() : null;
  var saliendo = false;

  function encolar(ev) {
    var ahora = Date.now();
    ev.t = ahora;
    ev.s = tocarSesion(ahora);
    cola.push(ev);
    if (cola.length >= 10) enviar(false);
    else if (!timer) timer = setTimeout(function () { enviar(false); }, 15000);
  }
  function enviar(beacon) {
    if (timer) { clearTimeout(timer); timer = null; }
    while (cola.length) {
      var sesion = cola[0].s;
      var lote = [];
      while (cola.length && cola[0].s === sesion && lote.length < 40) {
        var e = cola.shift();
        delete e.s;
        lote.push(e);
      }
      var body = JSON.stringify({ sesion: sesion, visitante: visitante(), dispositivo: dispositivo, eventos: lote });
      try {
        if (beacon && navigator.sendBeacon && navigator.sendBeacon(URL_EVENTOS, new Blob([body], { type: 'application/json' }))) continue;
        fetch(URL_EVENTOS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
      } catch (err) {}
    }
  }
  function tiempo() {
    if (desde === null) return;
    var ms = Date.now() - desde;
    desde = document.visibilityState === 'visible' ? Date.now() : null;
    if (ms >= 500) encolar({ evento: 'tiempo_pantalla', pantalla: PANTALLA, valor: ms });
  }
  function esRecarga() {
    try {
      var nav = performance.getEntriesByType('navigation')[0];
      return !!nav && nav.type === 'reload';
    } catch (e) {
      return false;
    }
  }
  function entrada() {
    encolar({ evento: 'vista', pantalla: PANTALLA });
    if (esRecarga()) encolar({ evento: 'recarga', pantalla: PANTALLA });
    enviar(false);
  }

  entrada();

  // Mapa visual: dónde cayó el clic, en milésimos dentro del elemento (o de la página).
  function posicion(e, ancla) {
    if (e.detail === 0 && e.clientX === 0 && e.clientY === 0) return {};
    var mil = function (v) { return Math.max(0, Math.min(1000, Math.round(v * 1000))); };
    var w = Math.round(window.innerWidth);
    if (ancla) {
      var r = ancla.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return { px: mil((e.clientX - r.left) / r.width), py: mil((e.clientY - r.top) / r.height), w: w };
    }
    var d = document.documentElement;
    return { px: mil(e.clientX / d.clientWidth), py: mil((e.clientY + window.scrollY) / d.scrollHeight), w: w };
  }
  function conPosicion(datos, e, ancla) {
    var p = posicion(e, ancla);
    for (var k in p) datos[k] = p[k];
    return datos;
  }
  function describir(el) {
    var tag = el.tagName;
    var tipo = el.hasAttribute('data-cta') ? 'cta'
      : tag === 'A' ? 'enlace'
      : tag === 'SUMMARY' || tag === 'SELECT' ? 'desplegable'
      : tag === 'INPUT' || tag === 'TEXTAREA' ? 'campo'
      : 'boton';
    var texto = limpiar(el.getAttribute('aria-label') || el.textContent || el.getAttribute('title'));
    var campo = el.id ? el.id
      : tipo === 'cta' ? 'cta:' + slug(el.getAttribute('data-cta'))
      : tipo + ':' + (slug(texto) || tag.toLowerCase());
    return { campo: campo.replace(/[^a-z0-9_:.-]/gi, '').slice(0, 100) || tipo, texto: texto, tipo: tipo };
  }
  // Bloque con nombre donde cayó un click sin acción: el ancestro más cercano con data-mapa o id.
  function bloqueDe(t) {
    for (var el = t; el && el !== document.body; el = el.parentElement) {
      if (el.hasAttribute('data-mapa') || (el.id && el.tagName !== 'MAIN')) return el;
    }
    return null;
  }
  function claveBloque(el) { return 'ancla:' + (slug(el.getAttribute('data-mapa') || el.id) || 'bloque'); }

  // Caja de cada elemento con la MISMA clave que manda el click (script de capturas
  // del mapa visual, testing-setup/capturas).
  window.__mapaClaves = function () {
    var vistas = {}, elementos = [];
    function agregar(clave, el) {
      if (!clave || vistas[clave]) return;
      var r = el.getBoundingClientRect();
      var cs = getComputedStyle(el);
      if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0' || cs.pointerEvents === 'none') return;
      vistas[clave] = 1;
      elementos.push({ clave: clave, x: Math.round(r.left + window.scrollX), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) });
    }
    document.querySelectorAll(INTERACTIVO).forEach(function (el) {
      if (el.tagName === 'LABEL' && el.control) return;
      agregar(describir(el).campo, el);
    });
    document.querySelectorAll('[data-mapa]').forEach(function (el) { agregar(claveBloque(el), el); });
    document.querySelectorAll('[id]').forEach(function (el) {
      if (el.tagName !== 'MAIN' && !el.matches(INTERACTIVO)) agregar(claveBloque(el), el);
    });
    var doc = document.documentElement;
    return { ancho: doc.scrollWidth, alto: doc.scrollHeight, elementos: elementos };
  };

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest(INTERACTIVO);
    if (el && el.tagName === 'LABEL' && el.control) return; // el click lo recibe su campo
    if (!el) {
      // Click sobre algo que no es clickeable: el texto corto, para ver qué confunde.
      var tx = limpiar((t.textContent || '').slice(0, 80));
      var bloque = bloqueDe(t);
      encolar(conPosicion({ evento: 'click_sin_accion', pantalla: PANTALLA, campo: bloque ? claveBloque(bloque) : null, etiqueta: tx && tx.length <= 60 ? tx : null }, e, bloque));
      return;
    }
    var d = describir(el);
    encolar(conPosicion({ evento: 'click', pantalla: PANTALLA, campo: d.campo, etiqueta: d.texto, motivo: d.tipo }, e, el));

    var cta = el.closest('[data-cta]');
    if (cta) {
      var nombre = (cta.getAttribute('data-cta') || '').replace(/[^a-z0-9_.:-]/gi, '').slice(0, 100);
      encolar({ evento: 'landing_cta_click', pantalla: PANTALLA, campo: nombre || null });
      saliendo = true; // el CTA navega: el "hidden" que sigue no es irse de pestaña
      tiempo();
      enviar(true);
    }
  }, true);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      tiempo();
      desde = null;
      if (!saliendo) encolar({ evento: 'pestana_oculta', pantalla: PANTALLA });
      enviar(true);
    } else {
      saliendo = false;
      desde = Date.now();
    }
  });
  window.addEventListener('pagehide', function () { tiempo(); enviar(true); });
  // Volver atrás/adelante restaura la página de la caché sin recargarla: igual es
  // una entrada nueva a la landing.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    saliendo = false;
    desde = Date.now();
    entrada();
  });
})();
`

export function GET() {
  const body = ACTIVO && API_URL ? script(API_URL) : '/* eventos del funnel deshabilitados */\n'
  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      // Sin caché larga: un cambio de este script tiene que llegar enseguida.
      'Cache-Control': 'public, max-age=60',
    },
  })
}
