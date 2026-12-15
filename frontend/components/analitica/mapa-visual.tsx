'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ImageOff, Lock, Monitor, MousePointerClick, RefreshCw, Smartphone } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { useEsMaster } from '@/lib/master'
import {
  ESTILO,
  type FilaGravedad,
  MIN_VISITAS,
  type Nivel,
  Punto,
  UMBRALES,
  fmt,
  nivelDe,
  nombrePantalla,
  pct,
  peorNivelPantalla,
  seg,
} from './comun'
import { SinAcceso } from './mapa-caliente'

// ── Tipos de la API (/admin/mapa-caliente/visual, /pantalla, /resumen) ───────
type Dispositivo = 'mobile' | 'desktop'

/** Caja de un elemento en la captura (px de página), con la misma clave que el tracker. */
interface Caja {
  clave: string
  x: number
  y: number
  w: number
  h: number
}
interface Captura {
  pantalla: string
  dispositivo: Dispositivo
  ancho: number
  alto: number
  generado: string
  elementos: Caja[]
}
interface Visual {
  pantalla: string
  dispositivo: Dispositivo
  captura: Captura | null
  /** px / py: milésimos dentro del elemento; null en los clics de antes del mapa visual. */
  clicks: { campo: string; px: number | null; py: number | null; veces: number }[]
  /** campo: bloque donde cayó (ancla:…) o null = relativo a la página. */
  sin_accion: { campo: string | null; etiqueta: string | null; px: number | null; py: number | null; veces: number }[]
  abandono: { campo: string; etiqueta: string | null; sesiones: number }[]
}
interface Detalle {
  pantalla: string
  sesiones: number
  clicks: { campo: string; etiqueta: string | null; clicks: number }[]
  campos: { campo: string; etiqueta: string | null; veces: number; promedio_s: number | null; con_error: number }[]
  faltantes: { campo: string; etiqueta: string | null; veces: number }[]
}
type FilaResumen = FilaGravedad & { pantalla: string }

/** Los pasos del funnel que tienen captura, en orden. */
const PASOS = [
  'landing',
  'iniciar',
  'verificar',
  'cotizador',
  'poliza:datos',
  'poliza:integrantes',
  'poliza:salud',
  'poliza:resumen',
] as const

const hoy = () => new Date().toISOString().slice(0, 10)
const haceDias = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const vez = (n: number) => (n === 1 ? 'vez' : 'veces')

/** Nombres de los bloques marcados con data-mapa / id (clics sobre algo que no es un botón). */
const BLOQUES: Record<string, string> = {
  encabezado: 'Encabezado',
  pie: 'Pie de página',
  presentacion: 'Presentación',
  titulo: 'Título',
  bajada: 'Texto de presentación',
  beneficios: 'Beneficios',
  'como-sigue': 'Cómo sigue tu afiliación',
  'como-sigue-pasos': 'Cómo sigue tu afiliación',
  hero: 'Portada',
  'hero-title': 'Título de la portada',
  'como-funciona': 'Cómo funciona',
  planes: 'Planes',
  faq: 'Preguntas frecuentes',
  'banda-cta': 'Banda «Todo listo para empezar»',
  'sobre-medicals': "Sobre Medical's",
  beneficio: 'Beneficio extra',
  testimonios: 'Testimonios',
}

/** «boton:ver-planes» → «Ver planes» (cuando la base no trae la etiqueta). */
function nombreDeClave(clave: string): string {
  // Cada plan del cotizador (ids por plan: el texto del botón es el mismo en todos).
  const plan = clave.match(/^(?:ancla:plan-|elegir-plan-|detalle-plan-)(.+)$/)
  if (plan) {
    const nombre = plan[1].toUpperCase()
    return clave.startsWith('elegir') ? `Elegir plan ${nombre}` : clave.startsWith('detalle') ? `Ver qué incluye (${nombre})` : `Tarjeta del plan ${nombre}`
  }
  const bloque = clave.match(/^ancla:(.+)$/)
  if (bloque && BLOQUES[bloque[1]]) return BLOQUES[bloque[1]]
  const limpio = clave
    .replace(/^(boton|cta|enlace|campo|desplegable|opcion|casilla|archivo|ancla|tipo):/, '')
    .replace(/^dp-/, '')
    .replace(/[-_.:]+/g, ' ')
    .trim()
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : clave
}

// ── Capa de calor (canvas, sin librerías) ────────────────────────────────────
interface PuntoCalor {
  x: number
  y: number
  peso: number
}

/** Verde (pocos) → amarillo → naranja → rojo (muchos), indexado por la intensidad 0–255. */
const PALETA = (() => {
  const tramos: [number, number, number, number][] = [
    [0, 34, 170, 80],
    [0.45, 250, 222, 40],
    [0.75, 245, 128, 30],
    [1, 220, 32, 32],
  ]
  const p = new Uint8ClampedArray(256 * 4)
  for (let i = 0; i < 256; i++) {
    const t = i / 255
    let k = 0
    while (k < tramos.length - 2 && t > tramos[k + 1][0]) k++
    const [t0, r0, g0, b0] = tramos[k]
    const [t1, r1, g1, b1] = tramos[k + 1]
    const f = (t - t0) / (t1 - t0)
    p[i * 4] = r0 + (r1 - r0) * f
    p[i * 4 + 1] = g0 + (g1 - g0) * f
    p[i * 4 + 2] = b0 + (b1 - b0) * f
    p[i * 4 + 3] = Math.min(215, i * 1.3)
  }
  return p
})()

/**
 * Cada punto suma una mancha en escala de grises (más toques = más opaca); donde
 * se superponen se acumula. Después cada pixel se pinta con la paleta según cuánto
 * se acumuló.
 */
function dibujarCalor(ctx: CanvasRenderingContext2D, puntos: PuntoCalor[], radio: number) {
  const { width: w, height: h } = ctx.canvas
  ctx.clearRect(0, 0, w, h)
  if (!puntos.length) return
  const max = Math.max(...puntos.map((p) => p.peso))
  let y0 = h
  let y1 = 0
  for (const p of puntos) {
    const a = 0.18 + 0.82 * Math.pow(p.peso / max, 0.7)
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radio)
    g.addColorStop(0, `rgba(0,0,0,${a})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(p.x - radio, p.y - radio, radio * 2, radio * 2)
    y0 = Math.min(y0, p.y - radio)
    y1 = Math.max(y1, p.y + radio)
  }
  // Sólo la franja con puntos (las capturas de la landing son muy altas).
  const desde = Math.max(0, Math.floor(y0))
  const alto = Math.min(h, Math.ceil(y1)) - desde
  if (alto <= 0) return
  const franja = ctx.getImageData(0, desde, w, alto)
  const d = franja.data
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i]
    if (!a) continue
    const o = a * 4
    d[i - 3] = PALETA[o]
    d[i - 2] = PALETA[o + 1]
    d[i - 1] = PALETA[o + 2]
    d[i] = PALETA[o + 3]
  }
  ctx.putImageData(franja, 0, desde)
}

// ── Problemas por elemento ───────────────────────────────────────────────────
interface Problema {
  clave: string
  nombre: string
  /** null = algo para mirar, pero no llega a «a revisar» (o hay pocas visitas). */
  nivel: Nivel | null
  textos: string[]
  /** Lo mismo en pocas palabras, para la etiqueta sobre la captura. */
  cortos: string[]
  peso: number
  caja?: Caja
}

const ordenNivel = (n: Nivel | null) => (n === 'mal' ? 0 : n === 'atencion' ? 1 : 2)
const peor = (a: Nivel | null, b: Nivel | null): Nivel | null => (ordenNivel(b) < ordenNivel(a) ? b : a)

const COLOR_CAJA: Record<'mal' | 'atencion' | 'leve', string> = {
  mal: 'border-red-600 bg-red-500/10',
  atencion: 'border-amber-500 bg-amber-400/10',
  leve: 'border-dashed border-slate-500/70 bg-slate-400/5',
}
const COLOR_ETIQUETA: Record<'mal' | 'atencion' | 'leve', string> = {
  mal: 'bg-red-600 text-white',
  atencion: 'bg-amber-400 text-amber-950',
  leve: 'bg-slate-600 text-white',
}
const tono = (n: Nivel | null) => (n === 'mal' ? 'mal' : n === 'atencion' ? 'atencion' : 'leve')

/** Color de la capa «Tiempo en campos»: de verde (rápido) a rojo (lento). */
function colorTiempo(t: number) {
  const i = Math.max(0, Math.min(255, Math.round(t * 255))) * 4
  return `rgba(${PALETA[i]}, ${PALETA[i + 1]}, ${PALETA[i + 2]}, 0.38)`
}

/** Porcentaje de la captura (las capas se ubican en % y acompañan cualquier ancho). */
const enPct = (v: number, total: number) => `${(v / total) * 100}%`

/**
 * Pestaña «Mapa visual»: la captura de cada paso del funnel con manchas de calor
 * donde la gente toca, el tiempo en cada campo y los problemas marcados encima.
 * Las capturas salen de testing-setup/capturas; los puntos, de funnel_eventos.
 */
export function MapaVisual() {
  const esMaster = useEsMaster()
  const [desde, setDesde] = useState(() => haceDias(29))
  const [hasta, setHasta] = useState(hoy)
  const [dispositivo, setDispositivo] = useState<Dispositivo>('mobile')
  const [pantalla, setPantalla] = useState<string>('iniciar')
  const [capas, setCapas] = useState({ clics: true, tiempo: false, problemas: true })
  const [resaltado, setResaltado] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)

  const [filas, setFilas] = useState<FilaResumen[]>([])
  const [visual, setVisual] = useState<Visual | null>(null)
  const [detalle, setDetalle] = useState<Detalle | null>(null)
  const [imagen, setImagen] = useState<string | null>(null)
  const [miniaturas, setMiniaturas] = useState<Record<string, string | null>>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const periodo = useMemo(() => ({ desde, hasta, dispositivo }), [desde, hasta, dispositivo])

  // Visitas y gravedad de cada paso (tira de pasos).
  useEffect(() => {
    if (!esMaster) return
    let vigente = true
    api
      .get(`${API_URL}/admin/mapa-caliente/resumen`, { params: periodo })
      .then(({ data }) => vigente && setFilas(data?.pantallas ?? []))
      .catch(() => vigente && setFilas([]))
    return () => {
      vigente = false
    }
  }, [esMaster, periodo, recarga])

  // Puntos y problemas del paso elegido.
  useEffect(() => {
    if (!esMaster) return
    let vigente = true
    setCargando(true)
    setError(null)
    const params = { ...periodo, pantalla }
    Promise.all([
      api.get(`${API_URL}/admin/mapa-caliente/visual`, { params }),
      api.get(`${API_URL}/admin/mapa-caliente/pantalla`, { params }),
    ])
      .then(([v, d]) => {
        if (!vigente) return
        setVisual(v.data)
        setDetalle(d.data)
      })
      .catch((err) => vigente && setError(err.response?.data?.message ?? 'No se pudo cargar el mapa visual.'))
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [esMaster, periodo, pantalla, recarga])

  // La captura (con login: no es pública). 404 = todavía no hay captura de ese paso.
  const pedirCaptura = useCallback(
    (p: string) =>
      api
        .get(`${API_URL}/admin/mapa-caliente/visual/captura`, { params: { pantalla: p, dispositivo }, responseType: 'blob' })
        .then(({ data }) => URL.createObjectURL(data as Blob))
        .catch(() => null),
    [dispositivo],
  )
  useEffect(() => {
    if (!esMaster) return
    let vigente = true
    let url: string | null = null
    setImagen(null)
    pedirCaptura(pantalla).then((u) => {
      url = u
      if (vigente) setImagen(u)
      else if (u) URL.revokeObjectURL(u)
    })
    return () => {
      vigente = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [esMaster, pantalla, pedirCaptura])
  // Miniaturas de la tira de pasos (una vez por dispositivo).
  useEffect(() => {
    if (!esMaster) return
    let vigente = true
    const urls: string[] = []
    setMiniaturas({})
    PASOS.forEach((p) =>
      pedirCaptura(p).then((u) => {
        if (u) urls.push(u)
        if (vigente) setMiniaturas((m) => ({ ...m, [p]: u }))
        else if (u) URL.revokeObjectURL(u)
      }),
    )
    return () => {
      vigente = false
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [esMaster, pedirCaptura])

  const v = visual?.pantalla === pantalla && visual.dispositivo === dispositivo ? visual : null
  const d = detalle?.pantalla === pantalla ? detalle : null
  const captura = v?.captura ?? null

  // ── Todo lo que se dibuja sobre la captura ────────────────────────────────
  const calculo = useMemo(() => {
    const cajas = new Map((captura?.elementos ?? []).map((e) => [e.clave, e]))
    const nombres = new Map<string, string>()
    const anotar = (clave: string | null, etiqueta: string | null | undefined) => {
      if (clave && etiqueta && !nombres.has(clave)) nombres.set(clave, etiqueta)
    }
    d?.campos.forEach((c) => anotar(c.campo, c.etiqueta))
    d?.clicks.forEach((c) => anotar(c.campo, c.etiqueta))
    d?.faltantes.forEach((c) => anotar(c.campo, c.etiqueta))
    v?.abandono.forEach((c) => anotar(c.campo, c.etiqueta))
    // Los planes del cotizador comparten la etiqueta «Elegir plan»: ahí manda el id.
    const nombreDe = (clave: string) =>
      /^(ancla:|elegir-plan-|detalle-plan-)/.test(clave) ? nombreDeClave(clave) : (nombres.get(clave) ?? nombreDeClave(clave))

    // Clics: posición exacta dentro del elemento o, si son de antes, su centro.
    const puntos: PuntoCalor[] = []
    const porElemento = new Map<string, number>()
    const fuera = new Map<string, number>()
    let aproximados = 0
    for (const c of v?.clicks ?? []) {
      const caja = cajas.get(c.campo)
      if (!caja) {
        fuera.set(c.campo, (fuera.get(c.campo) ?? 0) + c.veces)
        continue
      }
      const exacto = c.px !== null && c.py !== null
      if (!exacto) aproximados += c.veces
      puntos.push({
        x: caja.x + (exacto ? (c.px as number) / 1000 : 0.5) * caja.w,
        y: caja.y + (exacto ? (c.py as number) / 1000 : 0.5) * caja.h,
        peso: c.veces,
      })
      porElemento.set(c.campo, (porElemento.get(c.campo) ?? 0) + c.veces)
    }
    // Toques en algo que no hace nada: una ✕ donde cayeron (también suman a la mancha).
    const cruces: (PuntoCalor & { etiqueta: string | null })[] = []
    const sinAccionPorBloque = new Map<string, number>()
    let sinAccionSinLugar = 0
    for (const s of v?.sin_accion ?? []) {
      const caja = s.campo ? cajas.get(s.campo) : undefined
      const bloque = s.campo ?? 'pagina'
      sinAccionPorBloque.set(bloque, (sinAccionPorBloque.get(bloque) ?? 0) + s.veces)
      if (s.px === null || s.py === null || !captura || (s.campo && !caja)) {
        sinAccionSinLugar += s.veces
        continue
      }
      const x = caja ? caja.x + (s.px / 1000) * caja.w : (s.px / 1000) * captura.ancho
      const y = caja ? caja.y + (s.py / 1000) * caja.h : (s.py / 1000) * captura.alto
      cruces.push({ x, y, peso: s.veces, etiqueta: s.etiqueta })
      puntos.push({ x, y, peso: s.veces })
    }

    // Problemas por elemento, con las reglas de gravedad de comun.tsx.
    const visitas = d?.sesiones ?? 0
    const conDatos = visitas >= MIN_VISITAS
    const nivelSi = (valor: number, u: readonly [number, number]) => (conDatos ? nivelDe(valor, u) : null)
    const problemas = new Map<string, Problema>()
    const sumar = (clave: string, nivel: Nivel | null, texto: string, corto: string, peso: number) => {
      const p = problemas.get(clave) ?? { clave, nombre: nombreDe(clave), nivel: null, textos: [], cortos: [], peso: 0, caja: cajas.get(clave) }
      p.nivel = peor(p.nivel, nivel === 'ok' ? null : nivel)
      p.textos.push(texto)
      p.cortos.push(corto)
      p.peso += peso
      problemas.set(clave, p)
    }
    for (const a of v?.abandono ?? []) {
      const n = a.sesiones
      sumar(
        a.campo,
        nivelSi((n / Math.max(visitas, 1)) * 100, UMBRALES.se_van_pct),
        `${fmt(n)} ${n === 1 ? 'persona se fue' : 'personas se fueron'} estando acá`,
        `${fmt(n)} ${n === 1 ? 'se fue' : 'se fueron'}`,
        n * 3,
      )
    }
    for (const f of d?.faltantes ?? []) {
      sumar(
        f.campo,
        nivelSi(f.veces / Math.max(visitas, 1), UMBRALES.sin_completar_por_visita),
        `Quisieron seguir sin completarlo ${fmt(f.veces)} ${vez(f.veces)}`,
        `Faltó ${fmt(f.veces)} ${vez(f.veces)}`,
        f.veces * 2,
      )
    }
    for (const c of d?.campos ?? []) {
      if (c.con_error > 0 && c.veces > 0) {
        const p = Math.round((c.con_error / c.veces) * 100)
        sumar(c.campo, c.veces >= MIN_VISITAS ? nivelDe(p, UMBRALES.error_campo_pct) : null, `Quedó con error ${pct(p)} de las veces`, `Error ${pct(p)}`, c.con_error * 2)
      }
      if (c.promedio_s !== null && c.promedio_s >= UMBRALES.tiempo_campo_s[0]) {
        sumar(c.campo, nivelSi(c.promedio_s, UMBRALES.tiempo_campo_s), `Tardan ${seg(c.promedio_s)} en completarlo`, `Tardan ${seg(c.promedio_s)}`, 1)
      }
    }
    for (const [bloque, n] of sinAccionPorBloque) {
      const clave = bloque === 'pagina' ? 'pagina:sin-accion' : bloque
      const p = problemas.get(clave) ?? {
        clave,
        nombre: bloque === 'pagina' ? 'Partes de la página que no son botones' : nombreDe(bloque),
        nivel: null,
        textos: [],
        cortos: [],
        peso: 0,
        caja: bloque === 'pagina' ? undefined : cajas.get(bloque),
      }
      problemas.set(clave, p)
      sumar(
        clave,
        nivelSi(n / Math.max(visitas, 1), UMBRALES.sin_accion_por_visita),
        `${fmt(n)} ${n === 1 ? 'toque' : 'toques'} en algo que no hace nada`,
        `${fmt(n)} ${n === 1 ? 'toque' : 'toques'} sin acción`,
        n,
      )
    }
    const listaProblemas = [...problemas.values()].sort(
      (a, b) => ordenNivel(a.nivel) - ordenNivel(b.nivel) || b.peso - a.peso,
    )

    // Capa «Tiempo en campos».
    const tiempos = (d?.campos ?? [])
      .filter((c) => c.promedio_s !== null && cajas.has(c.campo))
      .map((c) => ({ clave: c.campo, s: c.promedio_s as number, caja: cajas.get(c.campo) as Caja }))
    const maxTiempo = Math.max(1, ...tiempos.map((t) => t.s))

    const masTocados = [...porElemento.entries()].sort((a, b) => b[1] - a[1])
    return {
      puntos,
      cruces,
      aproximados,
      fuera: [...fuera.entries()].sort((a, b) => b[1] - a[1]),
      sinAccionSinLugar,
      problemas: listaProblemas,
      tiempos,
      maxTiempo,
      masTocados,
      cajas,
      nombreDe,
      visitas,
      conDatos,
      totalClics: [...porElemento.values()].reduce((s, n) => s + n, 0) + [...fuera.values()].reduce((s, n) => s + n, 0),
    }
  }, [captura, v, d])

  // ── Canvas: se redibuja al cambiar los puntos o el ancho visible ───────────
  const marcoRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [anchoVisible, setAnchoVisible] = useState(0)
  // Ref por callback: el contenedor aparece recién cuando llegan la captura y la imagen.
  const observador = useRef<ResizeObserver | null>(null)
  const capturaRef = useCallback((el: HTMLDivElement | null) => {
    observador.current?.disconnect()
    observador.current = null
    if (!el) return
    observador.current = new ResizeObserver(([e]) => setAnchoVisible(Math.round(e.contentRect.width)))
    observador.current.observe(el)
  }, [])
  const altoCanvas = captura && anchoVisible ? Math.min(16000, Math.round((anchoVisible * captura.alto) / captura.ancho)) : 0
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !captura || !anchoVisible) return
    canvas.width = anchoVisible
    canvas.height = altoCanvas
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    if (!capas.clics) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    const escala = anchoVisible / captura.ancho
    const radio = Math.max(10, Math.round(anchoVisible * (captura.dispositivo === 'mobile' ? 0.06 : 0.022)))
    dibujarCalor(
      ctx,
      calculo.puntos.map((p) => ({ x: p.x * escala, y: p.y * escala, peso: p.peso })),
      radio,
    )
    // imagen: el canvas se vuelve a montar cuando llega la captura de otro paso.
  }, [calculo.puntos, captura, imagen, anchoVisible, altoCanvas, capas.clics])

  const irAProblema = (clave: string) => {
    setResaltado(clave)
    const el = marcoRef.current?.querySelector(`[data-clave="${CSS.escape(clave)}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  }

  if (!esMaster) return <SinAcceso />

  const filaDe = (p: string) => filas.find((f) => f.pantalla === p)
  const problemasGraves = calculo.problemas.filter((p) => p.nivel === 'mal' || p.nivel === 'atencion').length
  const topBadges = new Map(calculo.masTocados.slice(0, 5).map(([clave, n], i) => [clave, { n, puesto: i + 1 }]))

  return (
    <div className="mapa-visual w-full min-w-0 space-y-4 [contain:inline-size]">
      {/* Encabezado + filtros */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <MousePointerClick className="size-5" /> Mapa visual
          </h2>
          <p className="text-sm text-muted-foreground">
            Cada paso del formulario con las manchas de dónde toca la gente y, en{' '}
            <span className="font-semibold text-red-700 dark:text-red-400">rojo</span>, dónde se traba.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Field className="min-w-0 sm:w-40">
            <FieldLabel className="text-xs">Desde</FieldLabel>
            <Input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} className="h-8" />
          </Field>
          <Field className="min-w-0 sm:w-40">
            <FieldLabel className="text-xs">Hasta</FieldLabel>
            <Input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} className="h-8" />
          </Field>
          <div role="group" aria-label="Dispositivo" className="col-span-2 flex h-8 overflow-hidden rounded-md border sm:col-span-1">
            {(
              [
                ['mobile', 'Celular', Smartphone],
                ['desktop', 'Computadora', Monitor],
              ] as const
            ).map(([valor, texto, Icono]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={dispositivo === valor}
                onClick={() => setDispositivo(valor)}
                className={`flex flex-1 items-center justify-center gap-1.5 px-3 text-xs font-medium transition-colors ${
                  dispositivo === valor ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                }`}
              >
                <Icono className="size-3.5" /> {texto}
              </button>
            ))}
          </div>
          <Button size="sm" variant="outline" className="col-span-2 h-8 sm:col-span-1" disabled={cargando} onClick={() => setRecarga((n) => n + 1)}>
            <RefreshCw className={`size-3.5 ${cargando ? 'animate-spin' : ''}`} /> Actualizar
          </Button>
        </div>
      </div>

      {/* Cómo leerlo */}
      <div className="grid gap-2 rounded-lg border bg-muted/40 p-3 text-xs sm:grid-cols-3">
        <p className="flex items-start gap-2">
          <span aria-hidden="true" className="mt-0.5 h-2.5 w-8 shrink-0 rounded-full bg-[linear-gradient(90deg,#22aa50,#fade28,#f5801e,#dc2020)]" />
          <span>
            <b>Manchas:</b> dónde tocan o hacen clic. Verde = pocos, rojo = muchos.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <span aria-hidden="true" className="mt-0.5 size-3 shrink-0 rounded-sm border-2 border-red-600" />
          <span>
            <b>Recuadros:</b> dónde se traba la gente (se van, les falta completar, error). Rojo = grave, amarillo = a revisar.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <span aria-hidden="true" className="flex size-3.5 shrink-0 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold leading-none text-white">
            ✕
          </span>
          <span>
            <b>Cruces:</b> tocaron algo que no hace nada (parece un botón y no lo es).
          </span>
        </p>
      </div>

      {error && (
        <Card>
          <CardContent className="flex items-center gap-2 py-4 text-sm text-destructive">
            <AlertTriangle className="size-4" /> {error}
          </CardContent>
        </Card>
      )}

      {/* Tira de pasos */}
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,7.5rem),1fr))] gap-2" aria-label="Pasos del formulario">
        {PASOS.map((p, i) => {
          const fila = filaDe(p)
          const nivel = fila ? peorNivelPantalla(fila) : null
          const activo = p === pantalla
          return (
            <li key={p} className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  setPantalla(p)
                  setResaltado(null)
                }}
                aria-current={activo ? 'step' : undefined}
                className={`flex h-full w-full flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                  activo ? 'border-primary ring-2 ring-primary/30' : 'hover:border-foreground/30'
                } ${nivel ? ESTILO[nivel].borde : ''}`}
              >
                <span className="relative block h-16 w-full overflow-hidden bg-muted">
                  {miniaturas[p] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={miniaturas[p] as string} alt="" className="w-full object-cover object-top" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-muted-foreground">
                      <ImageOff className="size-4" />
                    </span>
                  )}
                  {nivel && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-0.5">
                      <Punto nivel={nivel} />
                    </span>
                  )}
                </span>
                <span className="block px-2 py-1.5">
                  <span className="block truncate text-[11px] font-semibold">
                    {i + 1}. {nombrePantalla(p)}
                  </span>
                  <span className={`block text-[11px] ${nivel ? ESTILO[nivel].texto : 'text-muted-foreground'}`}>
                    {fila ? `${fmt(fila.vistas)} visitas` : 'sin visitas'}
                    {nivel === 'mal' ? ' · se traba' : nivel === 'atencion' ? ' · a revisar' : ''}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Captura + capas */}
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold">
                {nombrePantalla(pantalla)} · {dispositivo === 'mobile' ? 'Celular' : 'Computadora'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {cargando ? 'Cargando…' : `${fmt(calculo.visitas)} visitas · ${fmt(calculo.totalClics)} toques`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Capas">
              {(
                [
                  ['clics', 'Clics y toques'],
                  ['tiempo', 'Tiempo en campos'],
                  ['problemas', 'Problemas'],
                ] as const
              ).map(([capa, texto]) => (
                <button
                  key={capa}
                  type="button"
                  aria-pressed={capas[capa]}
                  onClick={() => setCapas((c) => ({ ...c, [capa]: !c[capa] }))}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    capas[capa] ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {capas[capa] ? '✓ ' : ''}
                  {texto}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {!captura || !imagen ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">
                <ImageOff className="size-6" />
                {cargando ? (
                  'Cargando…'
                ) : (
                  <>
                    <p>Todavía no hay captura de este paso para {dispositivo === 'mobile' ? 'celular' : 'computadora'}.</p>
                    <p className="text-xs">
                      Se generan con el script <code>testing-setup/capturas</code> (ver README). Los problemas igual se
                      listan al costado.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div ref={marcoRef} className="max-h-[75vh] overflow-auto rounded-lg border bg-muted/40 p-2 sm:p-3">
                <div
                  ref={capturaRef}
                  className="relative mx-auto select-none"
                  style={{ width: `min(100%, ${captura.ancho}px)`, aspectRatio: `${captura.ancho} / ${captura.alto}` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagen} alt={`Captura de ${nombrePantalla(pantalla)}`} className="block h-auto w-full" draggable={false} />
                  <canvas
                    ref={canvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 w-full"
                    style={{ height: altoCanvas ? `${(altoCanvas / ((anchoVisible * captura.alto) / captura.ancho)) * 100}%` : 0 }}
                  />

                  {/* Tiempo en campos */}
                  {capas.tiempo &&
                    calculo.tiempos.map((t) => (
                      <div
                        key={`t-${t.clave}`}
                        className="pointer-events-none absolute rounded-sm"
                        style={{
                          left: enPct(t.caja.x, captura.ancho),
                          top: enPct(t.caja.y, captura.alto),
                          width: enPct(t.caja.w, captura.ancho),
                          height: enPct(t.caja.h, captura.alto),
                          background: colorTiempo(t.s / calculo.maxTiempo),
                        }}
                      >
                        <span className="absolute right-1 top-1/2 -translate-y-1/2 rounded bg-background/90 px-1 text-[10px] font-semibold tabular-nums text-foreground shadow-sm">
                          ⏱ {seg(t.s)}
                        </span>
                      </div>
                    ))}

                  {/* Los más tocados: número de toques en la esquina del elemento */}
                  {capas.clics &&
                    [...topBadges.entries()].map(([clave, { n, puesto }]) => {
                      const caja = calculo.cajas.get(clave)
                      if (!caja) return null
                      return (
                        <span
                          key={`n-${clave}`}
                          title={`${calculo.nombreDe(clave)}: ${fmt(n)} toques (el ${puesto}.º más tocado)`}
                          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground px-1.5 text-[10px] font-bold tabular-nums text-background shadow"
                          style={{ left: enPct(caja.x + caja.w, captura.ancho), top: enPct(caja.y, captura.alto) }}
                        >
                          {fmt(n)}
                        </span>
                      )
                    })}

                  {/* Problemas */}
                  {capas.problemas &&
                    calculo.problemas
                      .filter((p) => p.caja)
                      .map((p) => {
                        const caja = p.caja as Caja
                        const t = tono(p.nivel)
                        const activo = resaltado === p.clave
                        return (
                          <div
                            key={`p-${p.clave}`}
                            data-clave={p.clave}
                            title={`${p.nombre}: ${p.textos.join(' · ')}`}
                            onMouseEnter={() => setResaltado(p.clave)}
                            onMouseLeave={() => setResaltado((r) => (r === p.clave ? null : r))}
                            className={`absolute rounded-md border-2 transition-shadow ${COLOR_CAJA[t]} ${
                              activo ? 'z-20 shadow-[0_0_0_4px_rgba(220,38,38,0.35)]' : 'z-10'
                            }`}
                            style={{
                              left: enPct(caja.x, captura.ancho),
                              top: enPct(caja.y, captura.alto),
                              width: enPct(caja.w, captura.ancho),
                              height: enPct(caja.h, captura.alto),
                            }}
                          >
                            {/* Al ancho del recuadro, así las de campos vecinos no se pisan; resaltado, completa. */}
                            <span
                              className={`absolute bottom-full left-0 mb-0.5 truncate rounded px-1.5 py-0.5 text-[10px] font-semibold leading-tight shadow ${COLOR_ETIQUETA[t]} ${
                                activo ? 'z-30 max-w-[18rem]' : 'max-w-full max-sm:hidden'
                              }`}
                            >
                              {p.cortos.join(' · ')}
                            </span>
                          </div>
                        )
                      })}
                  {capas.problemas &&
                    calculo.cruces.slice(0, 300).map((c, i) => (
                      <span
                        key={`x-${i}`}
                        title={`Toque en algo que no hace nada${c.etiqueta ? `: «${c.etiqueta}»` : ''}${c.peso > 1 ? ` (${c.peso} veces)` : ''}`}
                        className="absolute z-10 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold leading-none text-white shadow ring-2 ring-white"
                        style={{ left: enPct(c.x, captura.ancho), top: enPct(c.y, captura.alto) }}
                      >
                        ✕
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Avisos */}
            <ul className="space-y-1 text-[11px] text-muted-foreground">
              {captura && (
                <li>
                  La captura es de ejemplo, con datos de prueba (del {new Date(captura.generado).toLocaleDateString('es-AR')}); las
                  manchas y los recuadros son de visitas reales del período.
                </li>
              )}
              {calculo.aproximados > 0 && (
                <li>
                  {fmt(calculo.aproximados)} {calculo.aproximados === 1 ? 'toque registrado' : 'toques registrados'} antes del mapa
                  visual no tienen la posición exacta: se dibujan en el centro de su botón o campo.
                </li>
              )}
              {calculo.fuera.length > 0 && (
                <li>
                  {fmt(calculo.fuera.reduce((s, [, n]) => s + n, 0))} toques en elementos que no aparecen en la captura (por
                  ejemplo, una confirmación o un aviso que se abre después):{' '}
                  {calculo.fuera
                    .slice(0, 4)
                    .map(([clave, n]) => `${calculo.nombreDe(clave)} (${fmt(n)})`)
                    .join(', ')}
                  {calculo.fuera.length > 4 ? '…' : ''}
                </li>
              )}
              {calculo.sinAccionSinLugar > 0 && (
                <li>
                  {fmt(calculo.sinAccionSinLugar)} toques en algo que no hace nada no tienen lugar en la captura (son de antes
                  del mapa visual o de un elemento que no está en ella).
                </li>
              )}
              {pantalla === 'poliza:salud' && (
                <li className="flex items-start gap-1">
                  <Lock className="mt-0.5 size-3 shrink-0" /> Por privacidad, en las preguntas de salud no se guarda dónde
                  tocan (delataría la respuesta): ahí no hay manchas.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>

        {/* Panel lateral */}
        <div className="min-w-0 space-y-4">
          <Card className={problemasGraves > 0 ? 'border border-red-300 dark:border-red-900' : undefined}>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-semibold">Problemas en esta pantalla</h3>
              <p className="text-xs text-muted-foreground">
                {calculo.conDatos
                  ? 'De lo más grave a lo menos. Pasá el mouse (o tocá) para verlo en la captura.'
                  : `Con menos de ${MIN_VISITAS} visitas no se marca la gravedad: todavía no alcanza para concluir.`}
              </p>
            </CardHeader>
            <CardContent>
              {cargando && !d ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : calculo.problemas.length === 0 ? (
                <p className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                  No hay trabas registradas en este paso para el período.
                </p>
              ) : (
                <ol className="space-y-2">
                  {calculo.problemas.map((p) => {
                    const t = tono(p.nivel)
                    return (
                      <li key={p.clave}>
                        <button
                          type="button"
                          onMouseEnter={() => setResaltado(p.clave)}
                          onMouseLeave={() => setResaltado((r) => (r === p.clave ? null : r))}
                          onFocus={() => setResaltado(p.clave)}
                          onClick={() => irAProblema(p.clave)}
                          className={`w-full rounded-md border-l-4 bg-muted/40 p-2.5 text-left transition-colors hover:bg-muted ${
                            t === 'mal' ? 'border-l-red-500' : t === 'atencion' ? 'border-l-amber-400' : 'border-l-slate-400'
                          } ${resaltado === p.clave ? 'bg-muted ring-1 ring-foreground/20' : ''}`}
                        >
                          <span className="flex items-center gap-2 text-sm font-medium">
                            {p.nivel && p.nivel !== 'ok' ? <Punto nivel={p.nivel} /> : <span className="inline-block size-2.5 shrink-0 rounded-full bg-slate-400" />}
                            <span className="min-w-0 truncate">{p.nombre}</span>
                          </span>
                          <span className="mt-1 block space-y-0.5 text-xs text-muted-foreground">
                            {p.textos.map((tx) => (
                              <span key={tx} className="block">
                                {tx}
                              </span>
                            ))}
                            {!p.caja && (
                              <span className="block italic">
                                {p.clave === 'pagina:sin-accion' ? 'Marcados con ✕ en la captura (si tienen posición).' : 'No aparece en la captura.'}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-semibold">Lo más tocado</h3>
              <p className="text-xs text-muted-foreground">El número aparece también sobre la captura.</p>
            </CardHeader>
            <CardContent>
              {calculo.masTocados.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin toques en el período.</p>
              ) : (
                <ol className="space-y-1.5 text-sm">
                  {calculo.masTocados.slice(0, 8).map(([clave, n]) => {
                    const max = calculo.masTocados[0][1]
                    return (
                      <li key={clave} className="space-y-0.5">
                        <span className="flex justify-between gap-2">
                          <span className="min-w-0 truncate">{calculo.nombreDe(clave)}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{fmt(n)}</span>
                        </span>
                        <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full bg-[linear-gradient(90deg,#22aa50,#fade28,#f5801e,#dc2020)]"
                            style={{ width: `${Math.max(4, (n / max) * 100)}%` }}
                          />
                        </span>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
