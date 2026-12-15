/* =============================================================================
   Medical's — Landings de autogestión
   JavaScript de mejora progresiva. Sin dependencias.

   Nada del contenido depende de este archivo: si falla o está bloqueado, la
   página sigue siendo legible, navegable y todos los CTA siguen funcionando
   (son <a href> reales, resueltos en el HTML).
   ============================================================================= */
(function () {
  'use strict';

  var cfg = window.MEDICALS_CONFIG || {};
  var doc = document;

  /* --------------------------------------------------------------------------
     0. Utilidades
     -------------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  var reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  /* Almacenamiento tolerante a fallos (modo incógnito, cookies bloqueadas). */
  var store = {
    get: function (k) {
      try { return window.localStorage.getItem(k); } catch (e) { return null; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, v); } catch (e) { /* noop */ }
    }
  };

  /* --------------------------------------------------------------------------
     1. Atribución: captura y persistencia de UTMs e IDs de click
     Es lo que convierte un click en un lead trazable. Se captura una vez, se
     guarda 30 días y se propaga a todos los CTA de la página.
     -------------------------------------------------------------------------- */
  var ATTR_KEYS = [
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
    'gclid', 'fbclid', 'ttclid', 'msclkid'
  ];
  var STORE_KEY = 'medicals.attribution';
  var MAX_AGE = 30 * 24 * 60 * 60 * 1000; /* 30 días */

  function readAttribution() {
    var params = new URLSearchParams(window.location.search);
    var fresh = {};
    var hasFresh = false;

    ATTR_KEYS.forEach(function (k) {
      var v = params.get(k);
      if (v) { fresh[k] = v.slice(0, 180); hasFresh = true; }
    });

    if (hasFresh) {
      fresh._ts = Date.now();
      if (doc.referrer && !fresh.utm_source) {
        try { fresh.referrer_host = new URL(doc.referrer).hostname; } catch (e) { /* noop */ }
      }
      store.set(STORE_KEY, JSON.stringify(fresh));
      return fresh;
    }

    var saved = store.get(STORE_KEY);
    if (!saved) {
      var seed = {};
      if (doc.referrer) {
        try {
          var host = new URL(doc.referrer).hostname;
          if (host && host !== window.location.hostname) { seed.referrer_host = host; }
        } catch (e) { /* noop */ }
      }
      return seed;
    }
    try {
      var parsed = JSON.parse(saved);
      if (parsed._ts && Date.now() - parsed._ts > MAX_AGE) { return {}; }
      return parsed;
    } catch (e) { return {}; }
  }

  var attribution = readAttribution();

  /* --------------------------------------------------------------------------
     2. Analítica: una sola puerta de salida
     Empuja a dataLayer (GTM/GA4) si existe y siempre emite un CustomEvent, para
     que cualquier tag manager pueda engancharse sin tocar este archivo.
     -------------------------------------------------------------------------- */
  function track(event, payload) {
    var data = Object.assign(
      { event: event, flow: cfg.flow || 'default', page: cfg.pageId || doc.title },
      attribution,
      payload || {}
    );
    if (Array.isArray(window.dataLayer)) { window.dataLayer.push(data); }
    doc.dispatchEvent(new CustomEvent('medicals:' + event, { detail: data }));
  }
  window.medicalsTrack = track;

  /* --------------------------------------------------------------------------
     3. CTAs: resolución del destino final
     El href base ya viene en el HTML (agentes y crawlers lo ven sin ejecutar JS).
     Acá sólo se le adjunta la atribución y el plan de origen del click.
     -------------------------------------------------------------------------- */
  function decorate(href, extra) {
    if (!href || href.charAt(0) === '#') { return href; }

    var url;
    try { url = new URL(href, window.location.href); } catch (e) { return href; }

    var isWa = /(^|\.)wa\.me$|(^|\.)whatsapp\.com$/.test(url.hostname);

    if (isWa) {
      /* WhatsApp sólo acepta ?text=, así que la atribución viaja dentro del
         mensaje: el vendedor y el CRM la leen tal cual llega. */
      var base = url.searchParams.get('text') || cfg.waMessage || '';
      var tail = [];
      if (extra && extra.plan) { tail.push('Plan de interés: ' + extra.plan); }
      var ref = [];
      ATTR_KEYS.forEach(function (k) {
        if (attribution[k]) { ref.push(k.replace('utm_', '') + '=' + attribution[k]); }
      });
      if (ref.length) { tail.push('[ref: ' + ref.join(' · ') + ']'); }
      if (!tail.length) { return href; } /* nada que agregar: no reescribas la URL */
      url.searchParams.set('text', base + '\n\n' + tail.join('\n'));
      /* URLSearchParams serializa los espacios como "+"; WhatsApp espera %20. */
      return url.toString().replace(/\+/g, '%20');
    }

    ATTR_KEYS.forEach(function (k) {
      if (attribution[k] && !url.searchParams.has(k)) { url.searchParams.set(k, attribution[k]); }
    });
    if (extra && extra.plan && !url.searchParams.has('plan')) {
      url.searchParams.set('plan', extra.plan);
    }
    if (cfg.flow && !url.searchParams.has('canal')) { url.searchParams.set('canal', cfg.flow); }
    return url.toString();
  }

  function wireCTAs() {
    $$('[data-cta]').forEach(function (el) {
      var plan = el.getAttribute('data-plan') || '';
      var href = el.getAttribute('href');
      if (href) { el.setAttribute('href', decorate(href, { plan: plan })); }

      el.addEventListener('click', function () {
        track('lead_intent', {
          cta_id: el.getAttribute('data-cta'),
          cta_text: (el.textContent || '').trim().slice(0, 80),
          plan: plan || undefined
        });
      });
    });
  }

  /* --------------------------------------------------------------------------
     4. Header: estado al hacer scroll
     -------------------------------------------------------------------------- */
  var header = $('.site-header');
  var stickyCta = $('.sticky-cta');
  var hero = $('#hero');

  var lastY = -1;
  var ticking = false;

  function onScroll() {
    if (ticking) { return; }
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || window.pageYOffset;
      if (y !== lastY) {
        if (header) { header.setAttribute('data-scrolled', y > 8 ? 'true' : 'false'); }
        lastY = y;
      }
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* --------------------------------------------------------------------------
     5. CTA fija inferior: aparece cuando el hero sale de pantalla
     -------------------------------------------------------------------------- */
  if (stickyCta && hero && 'IntersectionObserver' in window) {
    var footer = $('.site-footer');
    var heroOut = false;
    var footerIn = false;

    function syncSticky() {
      var show = heroOut && !footerIn;
      stickyCta.setAttribute('data-visible', show ? 'true' : 'false');
      stickyCta.setAttribute('aria-hidden', show ? 'false' : 'true');
      $$('a, button', stickyCta).forEach(function (el) {
        if (show) { el.removeAttribute('tabindex'); } else { el.setAttribute('tabindex', '-1'); }
      });
    }

    new IntersectionObserver(function (entries) {
      heroOut = !entries[0].isIntersecting;
      syncSticky();
    }, { rootMargin: '-40% 0px 0px 0px' }).observe(hero);

    if (footer) {
      new IntersectionObserver(function (entries) {
        footerIn = entries[0].isIntersecting;
        syncSticky();
      }, { rootMargin: '0px 0px -10% 0px' }).observe(footer);
    }
    syncSticky();
  }

  /* --------------------------------------------------------------------------
     6. Menú de navegación
     -------------------------------------------------------------------------- */
  var navToggle = $('.nav-toggle');
  var navPanel = $('#nav-panel');

  /* A partir de 768px el prototipo muestra la navegación en línea: no hay
     hamburguesa, el panel deja de ser un overlay y no hay nada que abrir. */
  var mqInline = window.matchMedia('(min-width: 768px)');

  if (navToggle && navPanel) {
    var openMenu = function (open) {
      var inline = mqInline.matches;
      if (inline) { open = false; }

      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      navPanel.setAttribute('data-open', String(open));

      /* `inert` saca el panel cerrado del árbol de accesibilidad y del orden de
         tabulación de una sola vez; en navegadores sin soporte, el
         `visibility: hidden` del CSS ya cumple esa función. En escritorio el
         panel está a la vista, así que nunca lleva `inert`. */
      if (inline || open) { navPanel.removeAttribute('inert'); }
      else { navPanel.setAttribute('inert', ''); }

      doc.body.style.overflow = (!inline && open) ? 'hidden' : '';

      if (open) {
        var first = $('a, button', navPanel);
        if (first) { first.focus({ preventScroll: true }); }
      }
    };

    /* Estado inicial. Se fija desde acá y no en el HTML: sin JavaScript el menú
       se muestra en línea y tiene que seguir siendo navegable con el teclado. */
    openMenu(false);

    navToggle.addEventListener('click', function () {
      openMenu(navToggle.getAttribute('aria-expanded') !== 'true');
    });

    navPanel.addEventListener('click', function (e) {
      if (e.target.closest('a')) { openMenu(false); }
    });

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
        openMenu(false);
        navToggle.focus();
      }
    });

    /* Ciclo de foco dentro del panel abierto (sólo aplica en móvil). */
    navPanel.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || mqInline.matches) { return; }
      if (navToggle.getAttribute('aria-expanded') !== 'true') { return; }
      var focusables = $('a[href], button:not([disabled])', navPanel);
      if (!focusables.length) { return; }
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); navToggle.focus(); }
    });

    /* Al cruzar el breakpoint se vuelve al estado que corresponde. */
    var onModeChange = function () { openMenu(false); };
    if (mqInline.addEventListener) { mqInline.addEventListener('change', onModeChange); }
    else { mqInline.addListener(onModeChange); }
  }

  /* --------------------------------------------------------------------------
     7. Aparición progresiva de secciones
     -------------------------------------------------------------------------- */
  var revealables = $$('.reveal');
  if (revealables.length && 'IntersectionObserver' in window && !reducedMotion.matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    revealables.forEach(function (el) { io.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* --------------------------------------------------------------------------
     7 bis. Parallax de la banda de beneficio — sólo respaldo

     Donde el navegador soporta scroll-driven animations, el parallax lo resuelve
     el CSS en el compositor y este bloque no se ejecuta. Acá se replica el mismo
     movimiento leyendo las amplitudes de las mismas custom properties, para no
     tener dos fuentes de verdad.
     -------------------------------------------------------------------------- */
  var benefit = $('.benefit');
  var soportaTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()');

  /* El flotado continuo es CSS puro, pero conviene pausarlo cuando la sección
     no está en pantalla: nadie lo ve y sigue consumiendo. */
  if (benefit && 'IntersectionObserver' in window) {
    benefit.setAttribute('data-inview', 'false');
    new IntersectionObserver(function (entries) {
      benefit.setAttribute('data-inview', entries[0].isIntersecting ? 'true' : 'false');
    }, { rootMargin: '120px 0px' }).observe(benefit);
  }

  if (benefit && !soportaTimeline && !reducedMotion.matches && 'IntersectionObserver' in window) {
    var amp = function (nombre, porDefecto) {
      var v = parseFloat(getComputedStyle(benefit).getPropertyValue(nombre));
      return isNaN(v) ? porDefecto : v;
    };
    var capas = [
      { el: $('.benefit__watermark', benefit), prop: '--pl-deep', def: 70, escala: [1.1, 0.94] },
      { el: $('.benefit__figure', benefit), prop: '--pl-mid', def: 26 },
      { el: $('.benefit__glow', benefit), prop: '--pl-glow', def: 40 }
    ].filter(function (c) { return c.el; });

    var activo = false;

    var pintar = function () {
      if (!activo) { return; }
      var r = benefit.getBoundingClientRect();
      var vh = window.innerHeight || doc.documentElement.clientHeight;

      /* Mismo rango que `animation-range: cover`: de "la sección asoma por
         abajo" (0) a "termina de salir por arriba" (1). */
      var p = (vh - r.top) / (vh + r.height);
      p = p < 0 ? 0 : p > 1 ? 1 : p;

      capas.forEach(function (c) {
        var a = amp(c.prop, c.def);
        var y = (1 - 2 * p) * a;
        var t = 'translate3d(0,' + y.toFixed(2) + 'px,0)';
        if (c.escala) {
          t += ' scale(' + (c.escala[0] + (c.escala[1] - c.escala[0]) * p).toFixed(4) + ')';
        }
        c.el.style.transform = t;
      });

      window.requestAnimationFrame(pintar);
    };

    new IntersectionObserver(function (entries) {
      var visible = entries[0].isIntersecting;
      if (visible && !activo) { activo = true; window.requestAnimationFrame(pintar); }
      else if (!visible) { activo = false; }
    }, { rootMargin: '100px 0px' }).observe(benefit);
  }

  /* --------------------------------------------------------------------------
     8. Eventos de contenido: FAQ, comparador, profundidad de scroll
     -------------------------------------------------------------------------- */
  $$('.faq__item').forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (item.open) {
        var q = $('summary', item);
        track('faq_open', { question: q ? q.textContent.trim().slice(0, 120) : '' });
      }
    });
  });

  var compare = $('.compare');
  if (compare) {
    compare.addEventListener('toggle', function () {
      if (compare.open) { track('compare_plans_open', {}); }
    });
  }

  var depths = [25, 50, 75, 100];
  var seen = {};
  window.addEventListener('scroll', function () {
    var h = doc.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    if (max <= 0) { return; }
    var pct = Math.round(((window.scrollY || window.pageYOffset) / max) * 100);
    depths.forEach(function (d) {
      if (pct >= d && !seen[d]) { seen[d] = true; track('scroll_depth', { percent: d }); }
    });
  }, { passive: true });

  /* --------------------------------------------------------------------------
     9. Arranque
     -------------------------------------------------------------------------- */
  wireCTAs();
  track('page_view', { title: doc.title });
})();
