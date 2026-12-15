// Capa de instrumentación del funnel de autogestión. Sin proveedor configurado
// es un no-op silencioso: se enchufa por env sin tocar código.
//
//   NEXT_PUBLIC_ANALYTICS_PROVIDER = "ga4" | "plausible" | "posthog"
//   NEXT_PUBLIC_GA4_ID / NEXT_PUBLIC_PLAUSIBLE_DOMAIN / NEXT_PUBLIC_POSTHOG_KEY
//   NEXT_PUBLIC_CLARITY_PROJECT_ID     → Microsoft Clarity (mapas de calor y grabaciones),
//                                        independiente del proveedor de arriba
//   NEXT_PUBLIC_FUNNEL_EVENTOS = "1"   → además guarda los eventos en la base de la app
//                                        (pestaña «Mapa de calor» del admin)
//   NEXT_PUBLIC_ANALYTICS_DEBUG = "true"  → loguea los eventos por consola
//
// El <AnalyticsProvider> (components/autogestion/analytics-provider.tsx) inyecta
// el script del proveedor cuando corresponde. trackEvent() sólo despacha.
//
// PRIVACIDAD: a Clarity y a la base sólo van nombres de eventos, pantallas, ids
// y etiquetas de campos y las props de CLARITY_TAGS. Nunca valores cargados
// (DNI, nombres, teléfonos, respuestas de salud).

import { API_URL } from './config'

export type FunnelEvent =
  | 'landing_cta_click'
  | 'iniciar_submit'
  | 'iniciar_error'
  | 'otp_verificado'
  | 'otp_error'
  | 'cotizacion_generada'
  | 'cotizacion_retomada'
  | 'cotizacion_error'
  | 'plan_elegido'
  | 'poliza_paso_datos'
  | 'poliza_paso_integrantes'
  | 'poliza_paso_salud'
  | 'poliza_paso_resumen'
  | 'poliza_paso_incompleto'
  | 'poliza_generada'
  | 'poliza_error'
  | 'poliza_documentos_incompletos'
  | 'poliza_borrador_retomado'
  | 'poliza_borrador_descartado'
  | 'poliza_revision_abierta'
  | 'poliza_terminos_abiertos'
  | 'abandono'

type Props = Record<string, string | number | boolean | null | undefined>

const PROVIDER = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER
const DEBUG = process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === 'true'
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID
const FUNNEL_EVENTOS = process.env.NEXT_PUBLIC_FUNNEL_EVENTOS === '1'

// Props que además se mandan a Clarity como etiqueta (filtrables en el panel).
// Sólo datos sin información personal.
const CLARITY_TAGS = ['plan', 'canal', 'location', 'paso', 'pantalla', 'motivo', 'fuera_de_edad'] as const

// Marca de sesión: la solicitud ya se generó (el abandono deja de contar).
const COMPLETO_KEY = 'ag_funnel_completo'

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] }

/**
 * Llama a la API de Clarity (`clarity('event', …)`, `clarity('set', …)`).
 * Si el tag todavía no cargó, encola igual que el snippet oficial: al cargar
 * procesa la cola. Sin NEXT_PUBLIC_CLARITY_PROJECT_ID no hace nada.
 */
export function clarity(...args: unknown[]) {
  if (typeof window === 'undefined' || !CLARITY_ID) return
  try {
    const w = window as unknown as { clarity?: ClarityFn }
    if (!w.clarity) {
      const stub: ClarityFn = (...a: unknown[]) => {
        ;(stub.q = stub.q || []).push(a)
      }
      w.clarity = stub
    }
    w.clarity(...args)
  } catch {
    /* la analítica nunca debe romper el flujo */
  }
}

/** Pantalla actual del funnel, sin basePath: "iniciar", "poliza:salud", "landing". */
export function pantallaActual(): string {
  if (typeof window === 'undefined') return ''
  const m = window.location.pathname.match(/\/autogestion(?:\/([^/?#]+))?/)
  const base = m ? m[1] || 'landing' : window.location.pathname
  const paso = new URLSearchParams(window.location.search).get('paso')
  return paso ? `${base}:${paso}` : base
}

/**
 * Id + etiqueta de un campo aptos para Clarity y la base de la app.
 *  - Los ids random de integrantes (`int-k3j9x0a1b2`) se normalizan para que
 *    todos sumen al mismo campo.
 *  - En la DDJJ de salud varios campos existen sólo según la respuesta (las
 *    preguntas de una sección marcada SÍ, el detalle de un SÍ, las dos variantes
 *    de última menstruación): con su id o su label se sabría la respuesta, así
 *    que se reducen a genéricos. Pasan tal cual sólo las secciones sin contestar
 *    y la cobertura anterior.
 */
export function campoSeguro(idCrudo: string, etiqueta?: string | null): { campo: string; etiqueta?: string } {
  const id = idCrudo.replace(/\bint-[a-z0-9]{6,}\b/g, 'integrante').slice(0, 80)
  const salud = id.match(/^salud-(titular|integrante)-(.+)$/)
  if (salud) {
    const [, persona, resto] = salud
    if (/^grupo-[\w-]+$/.test(resto) || /^cobertura(-desde|-hasta)?$/.test(resto)) {
      return { campo: id, etiqueta: limpiarEtiqueta(etiqueta) }
    }
    if (resto === 'menstruacion') return { campo: `salud-${persona}-menstruacion`, etiqueta: 'Última menstruación' }
    if (resto.endsWith('-detalle')) return { campo: `salud-${persona}-detalle`, etiqueta: 'Detalle de una respuesta de salud' }
    return { campo: `salud-${persona}-pregunta`, etiqueta: 'Pregunta de salud sin responder' }
  }
  return { campo: id, etiqueta: limpiarEtiqueta(etiqueta) }
}

/** Sólo el id seguro (ver campoSeguro). */
export const normalizarIdCampo = (id: string) => campoSeguro(id).campo

/** Texto de UI (label de un campo) apto para guardar: sin símbolos raros, corto. */
export function limpiarEtiqueta(texto: string | null | undefined): string | undefined {
  const t = (texto ?? '').replace(/[^\p{L}\p{N} ¿?¡!(),.:]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
  return t || undefined
}

export function funnelCompleto(): boolean {
  try {
    return sessionStorage.getItem(COMPLETO_KEY) === '1'
  } catch {
    return false
  }
}

// ── Eventos propios (base de la app → pestaña «Mapa de calor») ──────────────
// Se mandan en lotes: cada 10 eventos, a los 15 s, o con sendBeacon al ocultar /
// cerrar la página. Cada evento lleva la hora real en que pasó (`t`). Anónimos:
//   - persona (visitante): id random persistente del navegador (localStorage);
//   - sesión: compartida entre pestañas, se corta tras 30 min sin actividad.
// La landing estática (app/analytics/funnel.js) usa las mismas claves.

export type EventoPropio =
  | FunnelEvent
  | 'vista'
  | 'tiempo_pantalla'
  | 'campo_faltante'
  | 'campo_lento'
  | 'pestana_oculta'
  | 'recarga' // la página se recargó (F5): no es un abandono
  | 'click' // botón, enlace, opción, casilla o desplegable (components/autogestion/field-tracker.tsx)
  | 'click_sin_accion' // click sobre algo que no es clickeable
  | 'campo' // al salir de un campo: tiempo con el foco y cómo quedó (nunca el valor)
  | 'espera_api' // cuánto tardó cada respuesta del servidor (lib/api-cliente.ts)

interface DatosEvento {
  pantalla?: string
  campo?: string
  etiqueta?: string
  valor?: number
  motivo?: string
  /** Mapa visual: posición del clic en milésimos dentro del elemento + ancho de la pantalla. */
  px?: number
  py?: number
  w?: number
  /** Momento real (ms) si el evento se registra después de ocurrir. */
  t?: number
}

const VISITANTE_KEY = 'ag_funnel_vid'
const SESION_KEY = 'ag_funnel_ses'
const SESION_INACTIVIDAD_MS = 30 * 60 * 1000
const LOTE_MAX = 10
const LOTE_ESPERA_MS = 15_000

type EventoEnCola = DatosEvento & { evento: EventoPropio; t: number; s: string }

let cola: EventoEnCola[] = []
let timerLote: ReturnType<typeof setTimeout> | null = null
let listenersListos = false
// Si el storage está bloqueado (modo privado estricto), ids en memoria.
const memoria: { visitante?: string; sesion?: { id: string; t: number } } = {}

const nuevoId = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

function visitanteId(): string {
  try {
    let id = localStorage.getItem(VISITANTE_KEY)
    if (!id) {
      id = nuevoId()
      localStorage.setItem(VISITANTE_KEY, id)
    }
    return id
  } catch {
    return (memoria.visitante ??= nuevoId())
  }
}

/** Sesión vigente, renovada con cada evento; nueva tras 30 min sin actividad. */
function tocarSesion(ahora: number): string {
  let s: { id?: unknown; t?: unknown } | null
  try {
    s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null')
  } catch {
    s = memoria.sesion ?? null
  }
  const vigente =
    s && typeof s.id === 'string' && typeof s.t === 'number' && ahora - s.t <= SESION_INACTIVIDAD_MS
  const sesion = { id: vigente ? (s!.id as string) : nuevoId(), t: ahora }
  try {
    localStorage.setItem(SESION_KEY, JSON.stringify(sesion))
  } catch {
    memoria.sesion = sesion
  }
  return sesion.id
}

const dispositivo = () => (window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop')

/** Manda lo encolado. `beacon`: la página se está ocultando o cerrando. */
export function vaciarEventos(beacon = false) {
  if (timerLote) {
    clearTimeout(timerLote)
    timerLote = null
  }
  while (cola.length) {
    // Un lote por sesión (si justo se cortó una sesión, sus eventos van aparte).
    const sesion = cola[0].s
    let n = 0
    while (n < cola.length && n < 40 && cola[n].s === sesion) n++
    const lote = cola.splice(0, n).map(({ s: _s, ...e }) => e)
    const body = JSON.stringify({ sesion, visitante: visitanteId(), dispositivo: dispositivo(), eventos: lote })
    const url = `${API_URL}/public/funnel-eventos`
    try {
      if (beacon && navigator.sendBeacon?.(url, new Blob([body], { type: 'application/json' }))) continue
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
    } catch {
      /* la analítica nunca debe romper el flujo */
    }
  }
}

// Tiempo activo (pestaña visible) en la pantalla actual. Se informa por tramos:
// al cambiar de pantalla, al ocultar la pestaña y al cerrar. El backend suma los
// tramos por sesión y pantalla.
let vista: { pantalla: string; desde: number | null; acumulado: number } | null = null

function informarTiempo() {
  if (!vista) return
  const ms = vista.acumulado + (vista.desde ? Date.now() - vista.desde : 0)
  vista.acumulado = 0
  vista.desde = document.visibilityState === 'visible' ? Date.now() : null
  if (ms >= 500) encolar('tiempo_pantalla', { pantalla: vista.pantalla, valor: ms })
}

function iniciarListeners() {
  if (listenersListos) return
  listenersListos = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      informarTiempo()
      vaciarEventos(true)
    } else if (vista) {
      vista.desde = Date.now()
    }
  })
  window.addEventListener('pagehide', () => {
    informarTiempo()
    vaciarEventos(true)
  })
  // Volver atrás/adelante restaura la página de la caché del navegador sin
  // recargarla: igual es una entrada nueva a la pantalla.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    vista = null
    registrarVista()
  })
}

function encolar(evento: EventoPropio, datos: DatosEvento) {
  const ahora = Date.now()
  cola.push({ evento, ...datos, t: datos.t ?? ahora, s: tocarSesion(ahora) })
  if (cola.length >= LOTE_MAX) vaciarEventos()
  else if (!timerLote) timerLote = setTimeout(() => vaciarEventos(), LOTE_ESPERA_MS)
}

/** Guarda un evento en la base de la app (no va a GTM ni a Clarity). */
export function registrarEvento(evento: EventoPropio, datos: DatosEvento = {}) {
  if (typeof window === 'undefined' || !FUNNEL_EVENTOS) return
  try {
    iniciarListeners()
    encolar(evento, { ...datos, pantalla: datos.pantalla ?? pantallaActual() })
  } catch {
    /* la analítica nunca debe romper el flujo */
  }
}

/**
 * Avisa que se está viendo la pantalla actual (cambio de ruta o de paso de la
 * póliza). Cierra el tramo de tiempo de la anterior y registra la vista.
 */
// La primera vista de cada carga avisa si fue una recarga (F5 / "recargar"): así se
// ve en el mapa de calor y no se confunde con un abandono.
let cargaRevisada = false
function esRecarga(): boolean {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    return nav?.type === 'reload'
  } catch {
    return false
  }
}

export function registrarVista() {
  if (typeof window === 'undefined' || !FUNNEL_EVENTOS) return
  const pantalla = pantallaActual()
  if (vista?.pantalla === pantalla) return
  informarTiempo()
  // /poliza sin ?paso= es la carga de la página: no cuenta como pantalla (el
  // paso real se registra apenas se conoce).
  if (pantalla === 'poliza') {
    vista = null
    return
  }
  vista = { pantalla, desde: document.visibilityState === 'visible' ? Date.now() : null, acumulado: 0 }
  registrarEvento('vista', { pantalla })
  if (!cargaRevisada) {
    cargaRevisada = true
    if (esRecarga()) registrarEvento('recarga', { pantalla })
  }
}

export function trackEvent(name: FunnelEvent, props: Props = {}) {
  if (typeof window === 'undefined') return
  const payload = { funnel: 'autogestion', ...props }
  try {
    if (DEBUG) console.log('[analytics]', name, payload)

    const w = window as unknown as {
      dataLayer?: Record<string, unknown>[]
      gtag?: (...args: unknown[]) => void
      plausible?: (event: string, opts?: { props?: Props }) => void
      posthog?: { capture?: (event: string, props?: Props) => void }
    }

    // GTM (layout de autogestión) siempre está: el funnel es una SPA y sus pasos
    // no recargan la página, así que los tags de Ads se activan con estos
    // eventos personalizados y no con Page View.
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ event: name, ...payload })

    if ((!PROVIDER || PROVIDER === 'ga4') && typeof w.gtag === 'function') {
      w.gtag('event', name, payload)
    }
    if ((!PROVIDER || PROVIDER === 'plausible') && typeof w.plausible === 'function') {
      w.plausible(name, { props: payload })
    }
    if ((!PROVIDER || PROVIDER === 'posthog') && w.posthog?.capture) {
      w.posthog.capture(name, payload)
    }

    if (name === 'poliza_generada') {
      try {
        sessionStorage.setItem(COMPLETO_KEY, '1')
      } catch {
        /* sin storage: el abandono puede contar de más */
      }
    }

    if (CLARITY_ID) {
      for (const key of CLARITY_TAGS) {
        const v = props[key]
        if (v !== undefined && v !== null && v !== '') clarity('set', key, String(v))
      }
      clarity('event', name)
    }

    registrarEvento(name, {
      pantalla: typeof props.pantalla === 'string' ? props.pantalla : undefined,
      campo: typeof props.campo === 'string' ? props.campo : undefined,
      etiqueta: typeof props.etiqueta === 'string' ? props.etiqueta : undefined,
      motivo: props.motivo === undefined || props.motivo === null ? undefined : String(props.motivo),
      valor: typeof props.valor === 'number' ? props.valor : undefined,
    })
  } catch {
    /* la analítica nunca debe romper el flujo */
  }
}
