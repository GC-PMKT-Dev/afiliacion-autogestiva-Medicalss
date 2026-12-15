'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, CircleCheck, ExternalLink, Flame, Lightbulb, Lock, Monitor, RefreshCw, Smartphone, TrendingDown } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { CLARITY_ID, useEsMaster } from '@/lib/master'
import {
  AYUDA,
  AYUDA_PASOS,
  Ayuda,
  CeldaCalor,
  ChipCalor,
  ERRORES,
  ESTILO,
  MIN_VISITAS,
  type Nivel,
  Punto,
  UMBRALES,
  fmt,
  motivoSimple,
  nivelDe,
  nombrePantalla,
  pct,
  seg,
} from './comun'
import { DetallePantalla } from './detalle-pantalla'
import { RecorridoDetalle } from './recorrido-detalle'

// ── Tipos de la API (/admin/mapa-caliente) ─────────────────────────────────
interface PasoEmbudo {
  key: string
  label: string
  sesiones: number
  personas: number
  entradas: number
  porcentaje_inicio: number
  caida_vs_anterior: number | null
}
interface FilaPantalla {
  pantalla: string
  entradas: number
  vistas: number // sesiones que la vieron
  personas: number
  tiempo_promedio_s: number | null
  abandonos: number
  abandono_pct: number | null
  recargas: number
  errores: number
  bloqueos_siguiente: number
  campos_lentos: number
  salio_de_pestana: number
}
interface Resumen {
  periodo: { desde: string; hasta: string }
  kpis: {
    entradas_landing: number
    entradas: number
    personas: number
    sesiones: number
    iniciaron: number
    solicitudes: number
    conversion_pct: number
    pantalla_critica: { pantalla: string; abandono_pct: number } | null
  }
  embudo: PasoEmbudo[]
  pantallas: FilaPantalla[]
  recorridos: Recorrido[]
  campos: {
    faltantes: { pantalla: string; campo: string; etiqueta: string | null; veces: number; sesiones: number }[]
    lentos: { pantalla: string; campo: string; etiqueta: string | null; veces: number; promedio_s: number }[]
    abandono: { pantalla: string; campo: string; etiqueta: string | null; sesiones: number }[]
  }
  errores: { evento: string; pantalla: string | null; motivo: string; veces: number; sesiones: number }[]
  dispositivos: { dispositivo: string; sesiones: number }[]
  serie: { fecha: string; entradas_landing: number; sesiones: number; solicitudes: number }[]
}
interface Recorrido {
  sesion_id: string
  sesion: string
  persona: string | null
  inicio: string
  duracion_s: number
  dispositivo: string | null
  camino: string[]
  entradas: number
  llego_a: string | null
  completo: boolean
  errores: number
  bloqueos_siguiente: number
}
type ClarityPantalla = { pantalla: string } & Partial<
  Record<'sesiones' | 'rage_clicks' | 'dead_clicks' | 'quickbacks' | 'scroll_excesivo' | 'errores_js' | 'scroll_promedio_pct', number>
>
type FilaCalor = FilaPantalla & { clarity?: ClarityPantalla }

/** Una métrica de la tabla de pantallas (la usan la tabla y las tarjetas de celular). */
type ColumnaCalor = {
  titulo: string
  ayuda: string
  texto: (f: FilaCalor) => string
  detalle: (f: FilaCalor) => string
  /** Gravedad por umbral fijo; null = métrica informativa, sin color de alarma. */
  nivel: (f: FilaCalor) => Nivel | null
}

interface ClarityResumen {
  configurado: boolean
  dias?: number
  actualizado_at?: string | null
  puede_actualizar?: boolean
  error?: string | null
  totales?: Record<string, number | null> | null
  por_pantalla?: ClarityPantalla[]
}

// Los eventos llegan casi en vivo (el navegador los manda en tandas de hasta
// 15 s): la pestaña se recarga sola cada minuto mientras está visible.
const REFRESCO_MS = 60_000

const GUIA_KEY = 'mapa_calor_guia'

const hoy = () => new Date().toISOString().slice(0, 10)
const haceDias = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

function Kpi({
  titulo,
  valor,
  detalle,
  ayuda,
  nivel,
}: {
  titulo: string
  valor: string
  detalle?: string
  ayuda?: string
  nivel?: Nivel | null
}) {
  const alarma = nivel && nivel !== 'ok' ? nivel : null
  return (
    <Card className={alarma ? `border ${ESTILO[alarma].borde}` : undefined}>
      <CardContent className="space-y-1 pt-4">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {alarma && <Punto nivel={alarma} />}
          <span>{titulo}</span>
          {ayuda && <Ayuda texto={ayuda} />}
        </p>
        {/* Un valor largo (nombre de pantalla) va más chico para no ocupar tres renglones. */}
        <p
          className={`${valor.length > 12 ? 'text-lg' : 'text-2xl'} font-semibold leading-tight tabular-nums break-words ${alarma ? ESTILO[alarma].texto : ''}`}
        >
          {valor}
        </p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
      </CardContent>
    </Card>
  )
}

export function SinAcceso() {
  return (
    <Card className="mx-auto mt-10 max-w-md">
      <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
        <Lock className="size-6 text-muted-foreground" />
        <h2 className="text-base font-semibold">Sección restringida</h2>
        <p className="text-sm text-muted-foreground">Esta sección sólo la puede ver el usuario master.</p>
      </CardContent>
    </Card>
  )
}

/**
 * Pestaña «Mapa de calor» (métricas del funnel de autogestión). Se monta en el
 * panel admin y en el de back office; sólo la ven los usuarios master.
 */
export function MapaCaliente() {
  const esMaster = useEsMaster()
  const [desde, setDesde] = useState(() => haceDias(29))
  const [hasta, setHasta] = useState(hoy)
  const [dispositivo, setDispositivo] = useState('')
  const [data, setData] = useState<Resumen | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [clarity, setClarity] = useState<ClarityResumen | null>(null)
  const [actualizandoClarity, setActualizandoClarity] = useState(false)
  const [actualizado, setActualizado] = useState<Date | null>(null)
  // Avisa al detalle por pantalla que recargue junto con el resto.
  const [refresco, setRefresco] = useState(0)
  const [recorridoAbierto, setRecorridoAbierto] = useState<string | null>(null)
  const alternarRecorrido = (id: string) => setRecorridoAbierto((a) => (a === id ? null : id))
  // «¿Cómo leer esta pestaña?»: abierta la primera vez; si la cierran, queda cerrada.
  const [guiaAbierta, setGuiaAbierta] = useState(true)
  useEffect(() => {
    try {
      if (localStorage.getItem(GUIA_KEY) === 'cerrada') setGuiaAbierta(false)
    } catch {
      /* sin storage: queda abierta */
    }
  }, [])
  const cambiarGuia = (abierta: boolean) => {
    setGuiaAbierta(abierta)
    try {
      localStorage.setItem(GUIA_KEY, abierta ? 'abierta' : 'cerrada')
    } catch {
      /* sin storage */
    }
  }

  // silencioso: refresco automático, sin pasar a "Cargando…".
  const cargar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setLoading(true)
      setError(null)
      try {
        const { data } = await api.get(`${API_URL}/admin/mapa-caliente/resumen`, {
          params: { desde, hasta, dispositivo: dispositivo || undefined },
        })
        setData(data)
        setActualizado(new Date())
        if (silencioso) setRefresco((n) => n + 1)
      } catch (err: any) {
        setError(err.response?.data?.message ?? 'No se pudieron cargar las métricas.')
      } finally {
        if (!silencioso) setLoading(false)
      }
    },
    [desde, hasta, dispositivo],
  )

  const cargarClarity = useCallback(async (forzar = false) => {
    setActualizandoClarity(true)
    try {
      const { data } = forzar
        ? await api.post(`${API_URL}/admin/mapa-caliente/clarity/actualizar`)
        : await api.get(`${API_URL}/admin/mapa-caliente/clarity`)
      setClarity(data)
    } catch (err: any) {
      setClarity({ configurado: true, error: err.response?.data?.message ?? 'No se pudo consultar Clarity.' })
    } finally {
      setActualizandoClarity(false)
    }
  }, [])

  useEffect(() => {
    if (!esMaster) return
    cargar()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cargar(true)
    }, REFRESCO_MS)
    return () => clearInterval(t)
  }, [esMaster, cargar])
  useEffect(() => {
    if (esMaster) cargarClarity()
  }, [esMaster, cargarClarity])

  if (!esMaster) return <SinAcceso />

  const kpis = data?.kpis
  const totalDispositivos = (data?.dispositivos ?? []).reduce((s, d) => s + d.sesiones, 0)
  const clarityPorPantalla = new Map((clarity?.por_pantalla ?? []).map((c) => [c.pantalla, c]))

  // Tabla de calor: pantallas propias + las que sólo trae Clarity.
  const filas: FilaCalor[] = [
    ...(data?.pantallas ?? []).map((f) => ({ ...f, clarity: clarityPorPantalla.get(f.pantalla) })),
    ...[...clarityPorPantalla.values()]
      .filter((c) => !(data?.pantallas ?? []).some((f) => f.pantalla === c.pantalla))
      .map((c) => ({
        pantalla: c.pantalla,
        entradas: 0,
        vistas: 0,
        personas: 0,
        tiempo_promedio_s: null,
        abandonos: 0,
        abandono_pct: null,
        recargas: 0,
        errores: 0,
        bloqueos_siguiente: 0,
        campos_lentos: 0,
        salio_de_pestana: 0,
        clarity: c,
      })),
  ]
  // ── Gravedad por pantalla: umbrales fijos, y con pocas visitas no se marca nada ──
  const porVisita = (n: number | null | undefined, f: FilaCalor) => (n && f.vistas ? n / f.vistas : n || 0)
  const nivelPantalla = (f: FilaCalor, valor: number | null | undefined, u: readonly [number, number]) =>
    f.vistas >= MIN_VISITAS ? nivelDe(valor, u) : null
  // Las de Clarity sólo se muestran si hay datos de Clarity (si no, son todas «—»).
  const hayClarity = filas.some((f) => f.clarity)
  const columnasCalor: ColumnaCalor[] = [
    {
      titulo: 'Tiempo prom.',
      ayuda: AYUDA.tiempo,
      texto: (f) => seg(f.tiempo_promedio_s),
      detalle: () => 'Tiempo activo promedio en la pantalla (con la página a la vista), por visita',
      nivel: () => null,
    },
    {
      titulo: 'Se van sin seguir',
      ayuda: AYUDA.se_van,
      texto: (f) => pct(f.abandono_pct),
      detalle: (f) =>
        `${fmt(f.abandonos)} de ${fmt(f.vistas)} visitas cerraron o se fueron estando en esta pantalla (recargar no cuenta)`,
      nivel: (f) => nivelPantalla(f, f.abandono_pct, UMBRALES.se_van_pct),
    },
    {
      titulo: 'Recargas',
      ayuda: AYUDA.recargas,
      texto: (f) => fmt(f.recargas || null),
      detalle: () => 'Veces que recargaron la página estando en esta pantalla',
      nivel: (f) => nivelPantalla(f, porVisita(f.recargas, f), UMBRALES.recargas_por_visita),
    },
    {
      titulo: 'Quisieron avanzar sin completar',
      ayuda: AYUDA.sin_completar,
      texto: (f) => fmt(f.bloqueos_siguiente || null),
      detalle: () => 'Veces que tocaron «Siguiente» o «Continuar» con datos obligatorios sin completar',
      nivel: (f) => nivelPantalla(f, porVisita(f.bloqueos_siguiente, f), UMBRALES.sin_completar_por_visita),
    },
    {
      titulo: 'Campos que cuestan',
      ayuda: AYUDA.cuestan,
      texto: (f) => fmt(f.campos_lentos || null),
      detalle: () => 'Veces que alguien estuvo más de 20 s en un mismo campo',
      nivel: (f) => nivelPantalla(f, porVisita(f.campos_lentos, f), UMBRALES.cuestan_por_visita),
    },
    {
      titulo: 'Errores',
      ayuda: AYUDA.errores,
      texto: (f) => fmt(f.errores || null),
      detalle: () => 'Errores del servidor o de validación al enviar',
      // Un error se marca aunque haya pocas visitas: siempre hay que mirarlo.
      nivel: (f) => (f.errores > 0 ? nivelDe(porVisita(f.errores, f), UMBRALES.errores_por_visita) : null),
    },
    {
      titulo: 'Salió a otra app',
      ayuda: AYUDA.otra_app,
      texto: (f) => fmt(f.salio_de_pestana || null),
      detalle: () => 'Visitas que se fueron un momento a otra app o pestaña (p. ej. a buscar el DNI o el código)',
      nivel: () => null,
    },
    ...(hayClarity
      ? ([
          {
            titulo: 'Clicks de bronca',
            ayuda: AYUDA.bronca,
            texto: (f) => fmt(f.clarity?.rage_clicks),
            detalle: () => AYUDA.bronca,
            nivel: () => null,
          },
          {
            titulo: 'Clicks en algo que no responde',
            ayuda: AYUDA.no_responde,
            texto: (f) => fmt(f.clarity?.dead_clicks),
            detalle: () => AYUDA.no_responde,
            nivel: () => null,
          },
          {
            titulo: 'Volvieron atrás enseguida',
            ayuda: AYUDA.vuelven,
            texto: (f) => fmt(f.clarity?.quickbacks),
            detalle: () => AYUDA.vuelven,
            nivel: () => null,
          },
          {
            titulo: 'Scroll prom.',
            ayuda: AYUDA.scroll,
            texto: (f) => (f.clarity?.scroll_promedio_pct !== undefined ? pct(f.clarity.scroll_promedio_pct) : '—'),
            detalle: () => AYUDA.scroll,
            nivel: () => null,
          },
        ] satisfies ColumnaCalor[])
      : []),
  ]
  /** Lo peor de la pantalla: rojo si alguna métrica está en rojo, amarillo si hay alguna a revisar. */
  const peorNivel = (f: FilaCalor): 'mal' | 'atencion' | null => {
    const niveles = columnasCalor.map((c) => c.nivel(f))
    return niveles.includes('mal') ? 'mal' : niveles.includes('atencion') ? 'atencion' : null
  }

  // ── El camino paso a paso y «Dónde se traba la gente» ───────────────────────
  const embudo = data?.embudo ?? []
  const pasoMasCritico = embudo
    .filter((_, i) => {
      const n = nivelPasoEmbudo(embudo, i)
      return n === 'mal' || n === 'atencion'
    })
    .sort((a, b) => (b.caida_vs_anterior ?? 0) - (a.caida_vs_anterior ?? 0))[0]
  const trabas = calcularTrabas(data)
  const hayErrores = (data?.errores ?? []).length > 0
  const pantallaCritica = kpis?.pantalla_critica

  return (
    // [contain:inline-size]: el ancho lo pone el panel, no el contenido. Sin esto, la
    // tabla ancha estiraba el área de contenido y la página se corría hacia la derecha.
    <div className="mapa-caliente w-full min-w-0 space-y-4 [contain:inline-size]">
      {/* Colores de la serie diaria, con su paso para modo oscuro. */}
      <style>{`.mapa-caliente{--serie-1:#2a78d6;--serie-2:#eb6834;--serie-3:#1baf7a}
.dark .mapa-caliente{--serie-1:#3987e5;--serie-2:#d95926;--serie-3:#199e70}`}</style>

      {/* Encabezado + filtros */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Flame className="size-5" /> Mapa de calor
          </h2>
          <p className="text-sm text-muted-foreground">
            Dónde se frenan y abandonan los leads en la afiliación online. En{' '}
            <span className="font-semibold text-red-700 dark:text-red-400">rojo</span>, donde más se traba la gente.
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Se actualiza sola cada minuto
            {actualizado ? ` · última actualización ${actualizado.toLocaleTimeString('es-AR')}` : ''}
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
          <Field className="min-w-0 sm:w-40">
            <FieldLabel className="text-xs">Dispositivo</FieldLabel>
            <NativeSelect value={dispositivo} onChange={(e) => setDispositivo(e.target.value)} className="h-8">
              <option value="">Todos</option>
              <option value="mobile">Celular</option>
              <option value="desktop">Computadora</option>
            </NativeSelect>
          </Field>
          <Button size="sm" variant="outline" className="h-8" disabled={loading} onClick={() => cargar()}>
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizar
          </Button>
        </div>
      </div>

      {error && (
        <Card>
          <CardContent className="flex items-center gap-2 py-4 text-sm text-destructive">
            <AlertTriangle className="size-4" /> {error}
          </CardContent>
        </Card>
      )}

      <GuiaLectura abierta={guiaAbierta} onCambio={cambiarGuia} />

      {/* 1 · Resumen */}
      <TituloSeccion numero={1} titulo="Resumen del período" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-4 [&>*]:min-w-0">
        <Kpi
          titulo="Veces que se abrió la landing"
          ayuda={AYUDA.veces}
          valor={loading ? '…' : fmt(kpis?.entradas_landing)}
          detalle="Contando recargas y volver atrás"
        />
        <Kpi titulo="Personas" ayuda={AYUDA.personas} valor={loading ? '…' : fmt(kpis?.personas)} detalle="Navegadores distintos" />
        <Kpi
          titulo="Visitas"
          ayuda={AYUDA.visitas}
          valor={loading ? '…' : fmt(kpis?.sesiones)}
          detalle={kpis ? `${fmt(kpis.iniciaron)} abrieron el formulario de inicio` : undefined}
        />
        <Kpi
          titulo="Solicitudes enviadas"
          valor={loading ? '…' : fmt(kpis?.solicitudes)}
          detalle={kpis ? `${pct(kpis.conversion_pct)} de las visitas que empezaron la terminó` : undefined}
        />
        <Kpi
          titulo="Donde más gente se va"
          ayuda="La pantalla con más visitas que se van sin seguir (mínimo 3 visitas)."
          valor={loading ? '…' : pantallaCritica ? nombrePantalla(pantallaCritica.pantalla) : '—'}
          detalle={pantallaCritica ? `${pct(pantallaCritica.abandono_pct)} se va sin seguir ahí` : 'Todavía no hay datos suficientes'}
          nivel={pantallaCritica ? nivelDe(pantallaCritica.abandono_pct, UMBRALES.se_van_pct) : null}
        />
      </div>

      {!loading && kpis && kpis.sesiones === 0 && (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Todavía no hay datos en este período. Se empiezan a juntar cuando alguien entra a la landing o al formulario
            de afiliación.
          </CardContent>
        </Card>
      )}

      {/* 2 · Dónde se traba la gente */}
      <Card className={trabas.some((t) => t.nivel === 'mal') ? 'border border-red-300 dark:border-red-900' : undefined}>
        <CardHeader>
          <TituloSeccion numero={2} titulo="Dónde se traba la gente" />
          <p className="text-xs text-muted-foreground">
            Lo que más hace perder gente en el período, de lo más grave a lo menos. Cada punto dice qué revisar.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && !data ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : trabas.length === 0 ? (
            <p className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CircleCheck className="mt-0.5 size-4 shrink-0" /> No hay trabas fuertes en este período.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {trabas.map((t, i) => (
                <li
                  key={i}
                  className={`rounded-md border-l-4 bg-muted/40 p-3 ${t.nivel === 'mal' ? 'border-l-red-500' : 'border-l-amber-400'}`}
                >
                  <p className="flex items-start gap-2 text-sm">
                    <span className="mt-1.5">
                      <Punto nivel={t.nivel} />
                    </span>
                    <span>
                      <span className={`font-semibold ${ESTILO[t.nivel].texto}`}>
                        {t.nivel === 'mal' ? 'Se traba acá' : 'A revisar'}:
                      </span>{' '}
                      {t.texto}
                    </span>
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 pl-[18px] text-xs text-muted-foreground">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0" /> Qué revisar: {t.revisar}
                  </p>
                </li>
              ))}
            </ol>
          )}
          {kpis && kpis.sesiones > 0 && kpis.sesiones < 10 && (
            <p className="text-xs text-muted-foreground">
              Hay pocas visitas en el período ({fmt(kpis.sesiones)}): los porcentajes pueden cambiar mucho con cada visita
              nueva. Tomalo como orientación.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 3 · El camino paso a paso + por día */}
      <div className="grid gap-4 xl:grid-cols-5 [&>*]:min-w-0">
        <Card className="xl:col-span-3">
          <CardHeader>
            <TituloSeccion
              numero={3}
              titulo="El camino paso a paso"
              ayuda="Cuántas visitas llegaron a cada paso de la afiliación, de la landing hasta enviar la solicitud."
            />
            <p className="text-xs text-muted-foreground">
              Cuántas visitas llegaron a cada paso. En rojo, los pasos donde se pierde mucha gente.
              {pasoMasCritico ? (
                <> La caída más grande es al llegar a «{pasoMasCritico.label}» ({pct(pasoMasCritico.caida_vs_anterior)}).</>
              ) : null}
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {embudo.map((p, i) => {
              const n = nivelPasoEmbudo(embudo, i)
              const alarma = n === 'mal' || n === 'atencion' ? n : null
              const esPeor = !!alarma && pasoMasCritico?.key === p.key
              return (
                <div
                  key={p.key}
                  className="space-y-1"
                  title={`${fmt(p.sesiones)} visitas · ${fmt(p.personas)} personas · ${fmt(p.entradas)} veces · ${pct(p.porcentaje_inicio)} del inicio`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 font-medium">
                      {alarma && <Punto nivel={alarma} />}
                      {p.label}
                      <Ayuda texto={AYUDA_PASOS[p.key] ?? p.label} />
                      {esPeor && (
                        <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                          Mayor caída
                        </Badge>
                      )}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 tabular-nums text-muted-foreground">
                      {p.caida_vs_anterior !== null && p.caida_vs_anterior > 0 && (
                        <span className={`flex items-center gap-0.5 ${alarma ? `font-semibold ${ESTILO[alarma].texto}` : ''}`}>
                          <TrendingDown className="size-3" /> se pierde el {pct(p.caida_vs_anterior)}
                        </span>
                      )}
                      <span>
                        {fmt(p.entradas)} {p.entradas === 1 ? 'vez' : 'veces'}
                      </span>
                      <span className="font-semibold text-foreground">
                        {fmt(p.sesiones)} {p.sesiones === 1 ? 'visita' : 'visitas'}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${alarma === 'mal' ? 'bg-red-500' : alarma === 'atencion' ? 'bg-amber-400' : ''}`}
                      style={{
                        width: `${Math.max(p.sesiones ? 1 : 0, p.porcentaje_inicio)}%`,
                        ...(alarma ? {} : { backgroundColor: 'var(--serie-1)' }),
                      }}
                    />
                  </div>
                </div>
              )
            })}
            <p className="pt-1 text-[11px] text-muted-foreground">
              Si un paso tiene más visitas que el anterior es porque hay gente que entra directo (por ejemplo, desde un
              link de WhatsApp o retomando una solicitud).
            </p>
          </CardContent>
        </Card>

        {/* Serie diaria */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <h3 className="text-sm font-semibold">Día por día</h3>
            <p className="text-xs text-muted-foreground">
              Veces que se abrió la landing, visitas y solicitudes enviadas, por día.
              {totalDispositivos > 0 && (
                <span className="mt-1 flex flex-wrap gap-3">
                  {(data?.dispositivos ?? []).map((d) => (
                    <span key={d.dispositivo} className="flex items-center gap-1">
                      {d.dispositivo === 'mobile' ? <Smartphone className="size-3" /> : <Monitor className="size-3" />}
                      {d.dispositivo === 'mobile' ? 'Celular' : d.dispositivo === 'desktop' ? 'Computadora' : 'Sin dato'}{' '}
                      {Math.round((d.sesiones / totalDispositivos) * 100)}%
                    </span>
                  ))}
                </span>
              )}
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data?.serie ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="fecha" tick={{ fontSize: 11 }} tickFormatter={(f: string) => f.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                <RTooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="entradas_landing" name="Veces que se abrió la landing" stroke="var(--serie-1)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="sesiones" name="Visitas" stroke="var(--serie-2)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="solicitudes" name="Solicitudes" stroke="var(--serie-3)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* 4 · Pantallas */}
      <Card>
        <CardHeader>
          <TituloSeccion numero={4} titulo="Pantalla por pantalla" />
          <p className="text-xs text-muted-foreground">
            Cómo le fue a cada pantalla. En rojo, donde se traba la gente; en amarillo, lo que conviene revisar. Pasá el
            mouse por un número (o por el signo «?») para ver qué significa.
            {hayClarity ? ` Las métricas de Clarity son de los últimos ${clarity?.dias ?? 3} días.` : ''}
          </p>
        </CardHeader>
        <CardContent>
          {filas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{loading ? 'Cargando…' : 'Sin datos en el período.'}</p>
          ) : (
            <>
              {/* Pantallas anchas: tabla (encabezados en dos líneas si hace falta) */}
              <div className="hidden xl:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="align-bottom">Pantalla</TableHead>
                      <TableHead className="whitespace-normal text-right align-bottom leading-tight">
                        Veces que se abrió
                        <Ayuda texto={AYUDA.veces} />
                      </TableHead>
                      <TableHead className="text-right align-bottom">
                        Visitas
                        <Ayuda texto={AYUDA.visitas} />
                      </TableHead>
                      {columnasCalor.map((c) => (
                        <TableHead key={c.titulo} className="whitespace-normal text-right align-bottom leading-tight">
                          {c.titulo}
                          <Ayuda texto={c.ayuda} />
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filas.map((f) => {
                      const peor = peorNivel(f)
                      return (
                        <TableRow key={f.pantalla}>
                          <TableCell
                            className={`min-w-[10rem] whitespace-normal border-l-4 font-medium ${
                              peor === 'mal' ? 'border-l-red-500' : peor === 'atencion' ? 'border-l-amber-400' : 'border-l-transparent'
                            }`}
                          >
                            {nombrePantalla(f.pantalla)}
                            <EtiquetaPantalla fila={f} peor={peor} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums" title={AYUDA.veces}>
                            {fmt(f.entradas)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums" title={`${fmt(f.personas)} personas`}>
                            {fmt(f.vistas)}
                          </TableCell>
                          {columnasCalor.map((c) => (
                            <CeldaCalor key={c.titulo} texto={c.texto(f)} detalle={c.detalle(f)} nivel={c.nivel(f)} />
                          ))}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Celular / tablet: una tarjeta por pantalla */}
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3 xl:hidden">
                {filas.map((f) => {
                  const peor = peorNivel(f)
                  return (
                    <li
                      key={f.pantalla}
                      className={`min-w-0 rounded-lg border border-l-4 p-3 ${
                        peor === 'mal' ? 'border-l-red-500' : peor === 'atencion' ? 'border-l-amber-400' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="font-medium">
                          {nombrePantalla(f.pantalla)}
                          <EtiquetaPantalla fila={f} peor={peor} />
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground" title={`${fmt(f.personas)} personas`}>
                          {fmt(f.entradas)} {f.entradas === 1 ? 'vez' : 'veces'} · {fmt(f.vistas)}{' '}
                          {f.vistas === 1 ? 'visita' : 'visitas'}
                        </p>
                      </div>
                      <dl className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1.5">
                        {columnasCalor.map((c) => (
                          <ChipCalor key={c.titulo} titulo={c.titulo} texto={c.texto(f)} detalle={`${c.ayuda} ${c.detalle(f)}`} nivel={c.nivel(f)} />
                        ))}
                      </dl>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* 5 · Detalle de una pantalla (numerado adentro) */}
      <DetallePantalla
        pantallas={(data?.pantallas ?? []).filter((f) => f.entradas > 0).map((f) => f.pantalla)}
        desde={desde}
        hasta={hasta}
        dispositivo={dispositivo}
        refresco={refresco}
      />

      {/* 6 · Campos */}
      <TituloSeccion numero={6} titulo="Los datos que más traban" ayuda="Qué datos del formulario frenan a la gente." />
      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <ListaCampos
          titulo="No los completan al querer avanzar"
          subtitulo="Obligatorios que estaban vacíos cuando tocaron «Siguiente»"
          filas={(data?.campos.faltantes ?? []).map((r) => ({
            ...r,
            valor: `${fmt(r.sesiones)} ${r.sesiones === 1 ? 'visita' : 'visitas'}`,
            alarma: r.sesiones >= 2,
          }))}
        />
        <ListaCampos
          titulo="Los que más tardan en completar"
          subtitulo="Más de 20 segundos con el mismo dato"
          filas={(data?.campos.lentos ?? []).map((r) => ({
            ...r,
            valor: `${fmt(r.veces)} ${r.veces === 1 ? 'vez' : 'veces'} · ${seg(r.promedio_s)}`,
            alarma: r.veces >= 2,
          }))}
        />
        <ListaCampos
          titulo="Último dato que tocaron antes de irse"
          subtitulo="Dónde estaban cuando cerraron o se fueron"
          filas={(data?.campos.abandono ?? []).map((r) => ({
            ...r,
            valor: `${fmt(r.sesiones)} ${r.sesiones === 1 ? 'visita' : 'visitas'}`,
            alarma: r.sesiones >= 2,
          }))}
        />
      </div>

      {/* 7 · Errores */}
      <Card className={hayErrores ? 'border border-red-300 dark:border-red-900' : undefined}>
        <CardHeader>
          <TituloSeccion numero={7} titulo="Errores" ayuda={AYUDA.errores} />
          <p className="text-xs text-muted-foreground">
            {hayErrores
              ? 'Fallas del sistema que le aparecieron a la gente. Hay que revisarlas en el servidor.'
              : 'Fallas del sistema que le aparecieron a la gente.'}
          </p>
        </CardHeader>
        <CardContent>
          {!hayErrores ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CircleCheck className="size-4 text-emerald-600" /> Sin errores en el período.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dónde</TableHead>
                  <TableHead>Qué pasó</TableHead>
                  <TableHead className="text-right">Veces</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.errores ?? []).map((e, i) => (
                  <TableRow key={i}>
                    <TableCell className="whitespace-normal">{ERRORES[e.evento] ?? e.evento}</TableCell>
                    <TableCell className="whitespace-normal">
                      {motivoSimple(e.motivo)}
                      <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">{e.motivo}</span>
                    </TableCell>
                    <CeldaCalor texto={fmt(e.veces)} detalle={`${fmt(e.sesiones)} visitas lo vieron`} nivel="mal" />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 8 · Recorridos */}
      <Card>
        <CardHeader>
          <TituloSeccion numero={8} titulo="Recorridos de visitas reales" />
          <p className="text-xs text-muted-foreground">
            Las últimas {data?.recorridos?.length ?? 0} visitas, una por una: por dónde pasaron, hasta dónde llegaron y
            si enviaron la solicitud. Tocá «Paso a paso» para ver todo lo que hicieron.
          </p>
        </CardHeader>
        <CardContent>
          {(data?.recorridos ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{loading ? 'Cargando…' : 'Sin recorridos en el período.'}</p>
          ) : (
            <>
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cuándo</TableHead>
                      <TableHead>
                        Persona
                        <Ayuda texto="Código anónimo del navegador: el mismo código es la misma persona." />
                      </TableHead>
                      <TableHead>Por dónde pasó</TableHead>
                      <TableHead>Cómo terminó</TableHead>
                      <TableHead className="text-right">Duración</TableHead>
                      <TableHead className="whitespace-normal text-right leading-tight">Pantallas abiertas</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data?.recorridos ?? []).map((r) => (
                      <Fragment key={r.sesion_id}>
                        <TableRow>
                          <TableCell className="whitespace-nowrap tabular-nums text-xs">
                            <InicioRecorrido r={r} />
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground" title={`Visita ${r.sesion}`}>
                            {r.persona ?? '—'}
                          </TableCell>
                          <TableCell className="min-w-[16rem] whitespace-normal text-xs">
                            {r.camino.length ? r.camino.map(nombrePantalla).join(' → ') : '—'}
                          </TableCell>
                          <TableCell className="whitespace-normal text-xs">
                            <ResultadoRecorrido r={r} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">{seg(r.duracion_s)}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs">{fmt(r.entradas)}</TableCell>
                          <TableCell className="text-right">
                            <BotonPasoAPaso abierto={recorridoAbierto === r.sesion_id} onClick={() => alternarRecorrido(r.sesion_id)} />
                          </TableCell>
                        </TableRow>
                        {recorridoAbierto === r.sesion_id && (
                          <TableRow>
                            <TableCell colSpan={7} className="whitespace-normal bg-muted/40">
                              <RecorridoDetalle sesionId={r.sesion_id} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <ul className="space-y-3 lg:hidden">
                {(data?.recorridos ?? []).map((r) => (
                  <li key={r.sesion_id} className="min-w-0 space-y-2 rounded-lg border p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="tabular-nums">
                        <InicioRecorrido r={r} />
                      </span>
                      <span className="font-mono text-muted-foreground" title={`Visita ${r.sesion}`}>
                        {r.persona ?? '—'}
                      </span>
                    </div>
                    <p className="break-words leading-relaxed">{r.camino.length ? r.camino.map(nombrePantalla).join(' → ') : '—'}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <ResultadoRecorrido r={r} />
                      </div>
                      <span className="tabular-nums text-muted-foreground">
                        {seg(r.duracion_s)} · {fmt(r.entradas)} {r.entradas === 1 ? 'pantalla' : 'pantallas'}
                      </span>
                    </div>
                    <BotonPasoAPaso abierto={recorridoAbierto === r.sesion_id} onClick={() => alternarRecorrido(r.sesion_id)} />
                    {recorridoAbierto === r.sesion_id && (
                      <div className="rounded-md bg-muted/40 px-2">
                        <RecorridoDetalle sesionId={r.sesion_id} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* 9 · Clarity */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div>
            <TituloSeccion numero={9} titulo={`Microsoft Clarity · últimos ${clarity?.dias ?? 3} días`} />
            <p className="text-xs text-muted-foreground">
              {clarity?.actualizado_at
                ? `Actualizado ${new Date(clarity.actualizado_at).toLocaleString('es-AR')}. Se refresca solo cada 6 h (Clarity permite 10 consultas por día).`
                : 'Clarity graba las visitas y arma mapas de calor visuales de cada pantalla.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {clarity?.configurado && (
              <Button
                size="sm"
                variant="outline"
                disabled={actualizandoClarity || clarity.puede_actualizar === false}
                onClick={() => cargarClarity(true)}
              >
                <RefreshCw className={`size-3.5 ${actualizandoClarity ? 'animate-spin' : ''}`} /> Actualizar
              </Button>
            )}
            {CLARITY_ID && (
              <Button
                size="sm"
                render={
                  <a
                    href={`https://clarity.microsoft.com/projects/view/${CLARITY_ID}/dashboard`}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLink className="size-3.5" /> Ver grabaciones y mapas visuales
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {clarity?.error && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertTriangle className="size-3.5" /> {clarity.error}
            </p>
          )}
          {clarity && !clarity.configurado ? (
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>Falta conectar la API de Clarity para ver acá sus números:</p>
              <ol className="list-decimal space-y-0.5 pl-5 text-xs">
                <li>En clarity.microsoft.com → tu proyecto → Settings → Data Export → Generate new API token.</li>
                <li>
                  Cargarlo en <code>CLARITY_API_TOKEN</code> del backend.
                </li>
              </ol>
            </div>
          ) : clarity?.totales ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
              {[
                ['Visitas', fmt(clarity.totales.sesiones), AYUDA.visitas],
                ['Clicks de bronca', fmt(clarity.totales.rage_clicks), AYUDA.bronca],
                ['Clicks en algo que no responde', fmt(clarity.totales.dead_clicks), AYUDA.no_responde],
                ['Volvieron atrás enseguida', fmt(clarity.totales.quickbacks), AYUDA.vuelven],
                ['Scroll de más', fmt(clarity.totales.scroll_excesivo), 'Bajan y suben buscando algo que no encuentran.'],
                ['Errores de la página', fmt(clarity.totales.errores_js), 'Errores técnicos del navegador.'],
                ['Scroll promedio', pct(clarity.totales.scroll_promedio_pct), AYUDA.scroll],
                ['Tiempo activo', seg(clarity.totales.tiempo_activo_s), 'Tiempo promedio con la página a la vista.'],
              ].map(([t, v, a]) => (
                <div key={t} className="min-w-0 rounded-md border p-3" title={a}>
                  <p className="truncate text-xs text-muted-foreground">{t}</p>
                  <p className="text-lg font-semibold tabular-nums">{v}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {actualizandoClarity ? 'Consultando Clarity…' : 'Todavía no hay datos de Clarity.'}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Las grabaciones y los mapas de calor visuales (dónde hacen click y hasta dónde bajan) se ven en Clarity, con
            el botón «Ver grabaciones y mapas visuales».
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Piezas de la pestaña ─────────────────────────────────────────────────────

function TituloSeccion({ numero, titulo, ayuda }: { numero: number; titulo: string; ayuda?: string }) {
  return (
    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
      <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px]">{numero}</span>
      {titulo}
      {ayuda && <Ayuda texto={ayuda} />}
    </h3>
  )
}

/** Etiqueta junto al nombre de la pantalla: «Se traba acá», «A revisar» o «pocos datos». */
function EtiquetaPantalla({ fila, peor }: { fila: FilaCalor; peor: 'mal' | 'atencion' | null }) {
  if (peor === 'mal')
    return (
      <Badge variant="destructive" className="ml-1.5 h-4 px-1.5 align-middle text-[10px]">
        Se traba acá
      </Badge>
    )
  if (peor === 'atencion')
    return (
      <Badge variant="outline" className="ml-1.5 h-4 border-amber-400 px-1.5 align-middle text-[10px] text-amber-800 dark:text-amber-300">
        A revisar
      </Badge>
    )
  if (fila.vistas > 0 && fila.vistas < MIN_VISITAS)
    return (
      <span className="ml-1.5 text-[10px] font-normal text-muted-foreground" title="Menos de 3 visitas: todavía no alcanza para sacar conclusiones.">
        pocos datos
      </span>
    )
  return null
}

function GuiaLectura({ abierta, onCambio }: { abierta: boolean; onCambio: (abierta: boolean) => void }) {
  return (
    <details
      open={abierta}
      onToggle={(e) => onCambio((e.currentTarget as HTMLDetailsElement).open)}
      className="rounded-lg border bg-muted/30 p-3 text-sm"
    >
      <summary className="cursor-pointer font-medium">¿Cómo leer esta pestaña?</summary>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <p className="font-medium">Los colores</p>
          <ul className="space-y-1 text-xs">
            <li className="flex items-start gap-2">
              <span className="mt-1">
                <Punto nivel="mal" />
              </span>
              <span>
                <strong>Rojo</strong>: acá se traba la gente (por ejemplo, 4 de cada 10 visitas se van sin seguir).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1">
                <Punto nivel="atencion" />
              </span>
              <span>
                <strong>Amarillo</strong>: a revisar.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1 inline-block size-2.5 shrink-0 rounded-full border" aria-hidden="true" />
              <span>
                <strong>Sin color</strong>: está bien.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-muted-foreground">«pocos datos»</span>
              <span>menos de 3 visitas: todavía no alcanza para sacar conclusiones, así que no se pinta de rojo.</span>
            </li>
          </ul>
        </div>
        <div className="space-y-1.5">
          <p className="font-medium">Las palabras</p>
          <ul className="space-y-1 text-xs">
            <li>
              <strong>Visita</strong>: {AYUDA.visitas}
            </li>
            <li>
              <strong>Persona</strong>: {AYUDA.personas}
            </li>
            <li>
              <strong>Se van sin seguir</strong>: {AYUDA.se_van}
            </li>
            <li>
              <strong>El camino paso a paso</strong>: cuántas visitas llegan a cada paso de la afiliación, desde la landing
              hasta enviar la solicitud.
            </li>
          </ul>
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <p className="font-medium">Cómo usarla</p>
          <ol className="list-decimal space-y-0.5 pl-5 text-xs">
            <li>Mirá «Dónde se traba la gente»: ahí están los problemas explicados en palabras.</li>
            <li>Abrí esa pantalla en «Detalle de una pantalla» para ver qué dato o botón la traba.</li>
            <li>En «Recorridos de visitas reales», mirá paso a paso lo que hizo alguien que se fue.</li>
          </ol>
        </div>
      </div>
    </details>
  )
}

/** Gravedad de la caída al llegar al paso i del embudo (con pocas visitas en el paso anterior, nada). */
function nivelPasoEmbudo(embudo: PasoEmbudo[], i: number): Nivel | null {
  const previo = embudo[i - 1]
  const p = embudo[i]
  if (!previo || !p || previo.sesiones < MIN_VISITAS || !p.caida_vs_anterior || p.caida_vs_anterior <= 0) return null
  return nivelDe(p.caida_vs_anterior, UMBRALES.caida_pct)
}

/** «se pierde la mitad (50%)» / «se pierden 6 de cada 10 (60%)». */
function perdida(porcentaje: number) {
  if (porcentaje >= 45 && porcentaje <= 55) return `se pierde la mitad (${pct(porcentaje)})`
  const n = Math.max(1, Math.round(porcentaje / 10))
  return `se ${n === 1 ? 'pierde 1' : `pierden ${n}`} de cada 10 (${pct(porcentaje)})`
}

// Qué mirar cuando se pierde gente al llegar a cada paso (el problema está en el paso anterior).
const REVISAR_PASO: Record<string, string> = {
  iniciar: 'Que la landing invite a empezar: botón visible y mensaje claro.',
  iniciar_submit: 'El formulario de inicio: qué dato o paso hace que no pidan el código.',
  otp_verificado: 'Que el código de WhatsApp llegue rápido y sea fácil de cargar.',
  cotizacion_generada: 'El paso de la verificación al cotizador.',
  plan_elegido: 'Precios y planes: si ven el precio y no eligen, revisar la oferta.',
  poliza_paso_datos: 'El paso de elegir el plan a empezar la solicitud.',
  poliza_paso_integrantes: 'Los datos personales de la solicitud: qué dato falta o cuesta completar.',
  poliza_paso_salud: 'Integrantes y fotos del DNI: si subir las fotos traba.',
  poliza_paso_resumen: 'La declaración de salud: preguntas largas o difíciles.',
  poliza_generada: 'El resumen final: dudas antes de enviar (precio, términos).',
}

type Traba = { nivel: 'mal' | 'atencion'; texto: string; revisar: string; peso: number }

/** Arma «Dónde se traba la gente» con lo que ya trae el resumen (no hace llamadas). */
function calcularTrabas(data: Resumen | null): Traba[] {
  if (!data) return []
  const trabas: Traba[] = []
  const agregar = (nivel: Nivel | null, peso: number, texto: string, revisar: string) => {
    if (nivel === 'mal' || nivel === 'atencion') trabas.push({ nivel, peso: peso + (nivel === 'mal' ? 1000 : 0), texto, revisar })
  }

  // Pasos del embudo donde se pierde mucha gente.
  const embudo = data.embudo ?? []
  embudo.forEach((p, i) => {
    const previo = embudo[i - 1]
    const nivel = nivelPasoEmbudo(embudo, i)
    if (!previo || !nivel) return
    agregar(
      nivel,
      p.caida_vs_anterior ?? 0,
      `De ${fmt(previo.sesiones)} visitas que llegaron a «${previo.label}», solo ${fmt(p.sesiones)} siguieron a «${p.label}»: ${perdida(p.caida_vs_anterior ?? 0)}.`,
      REVISAR_PASO[p.key] ?? `Qué hay en «${previo.label}» que hace que no sigan.`,
    )
  })

  // Pantallas (sólo con visitas suficientes).
  for (const f of data.pantallas ?? []) {
    if (f.vistas < MIN_VISITAS) continue
    const nombre = nombrePantalla(f.pantalla)
    agregar(
      nivelDe(f.abandono_pct, UMBRALES.se_van_pct),
      (f.abandono_pct ?? 0) - 1,
      `En «${nombre}», ${fmt(f.abandonos)} de cada ${fmt(f.vistas)} visitas se fueron sin seguir (${pct(f.abandono_pct)}).`,
      `Abrí «${nombre}» en «Detalle de una pantalla»: mirá el último dato que tocaban y qué botones probaban.`,
    )
    const faltan = (data.campos?.faltantes ?? [])
      .filter((c) => c.pantalla === f.pantalla)
      .slice(0, 3)
      .map((c) => c.etiqueta || c.campo)
    agregar(
      nivelDe(f.bloqueos_siguiente / f.vistas, UMBRALES.sin_completar_por_visita),
      (f.bloqueos_siguiente / f.vistas) * 50,
      `En «${nombre}» quisieron avanzar ${fmt(f.bloqueos_siguiente)} ${f.bloqueos_siguiente === 1 ? 'vez' : 'veces'} con datos obligatorios sin completar${faltan.length ? `. Los que más faltan: ${faltan.join(', ')}` : ''}.`,
      'Marcar esos datos como obligatorios desde el principio y explicar mejor qué se pide.',
    )
    const lentos = (data.campos?.lentos ?? [])
      .filter((c) => c.pantalla === f.pantalla)
      .slice(0, 3)
      .map((c) => c.etiqueta || c.campo)
    agregar(
      nivelDe(f.campos_lentos / f.vistas, UMBRALES.cuestan_por_visita),
      (f.campos_lentos / f.vistas) * 40,
      `En «${nombre}» hay datos que cuestan: ${fmt(f.campos_lentos)} ${f.campos_lentos === 1 ? 'vez' : 'veces'} alguien tardó más de 20 segundos en uno${lentos.length ? ` (${lentos.join(', ')})` : ''}.`,
      'Simplificar ese dato o agregar un ejemplo de cómo completarlo.',
    )
    agregar(
      nivelDe(f.recargas / f.vistas, UMBRALES.recargas_por_visita),
      (f.recargas / f.vistas) * 30,
      `En «${nombre}» recargaron la página ${fmt(f.recargas)} ${f.recargas === 1 ? 'vez' : 'veces'}: puede que algo no cargue o no responda.`,
      'Probar esa pantalla en el celular y ver si algo tarda o no aparece.',
    )
  }

  // Errores del sistema (siempre, aunque sean pocos).
  for (const e of data.errores ?? []) {
    const f = (data.pantallas ?? []).find((x) => x.pantalla === e.pantalla)
    const nivel = nivelDe(f?.vistas ? e.sesiones / f.vistas : 1, UMBRALES.errores_por_visita)
    agregar(
      nivel === 'ok' ? 'atencion' : nivel,
      60 + e.veces,
      `Hubo ${fmt(e.veces)} ${e.veces === 1 ? 'error' : 'errores'} ${(ERRORES[e.evento] ?? 'del sistema').toLowerCase()} (${motivoSimple(e.motivo)}).`,
      'Es una falla técnica: hay que revisarla en el servidor.',
    )
  }

  return trabas.sort((a, b) => b.peso - a.peso).slice(0, 5)
}

function InicioRecorrido({ r }: { r: Recorrido }) {
  return (
    <>
      {r.inicio.slice(8, 10)}/{r.inicio.slice(5, 7)} {r.inicio.slice(11, 16)}
      <span className="ml-1 text-muted-foreground">
        {r.dispositivo === 'mobile' ? <Smartphone className="inline size-3" /> : <Monitor className="inline size-3" />}
      </span>
    </>
  )
}

function ResultadoRecorrido({ r }: { r: Recorrido }) {
  return (
    <>
      {r.completo ? <Badge>Envió la solicitud</Badge> : <span>Llegó hasta {nombrePantalla(r.llego_a)}</span>}
      {(r.errores > 0 || r.bloqueos_siguiente > 0) && (
        <span className="mt-0.5 block text-muted-foreground">
          {r.errores > 0 && `${r.errores} error${r.errores === 1 ? '' : 'es'}`}
          {r.errores > 0 && r.bloqueos_siguiente > 0 && ' · '}
          {r.bloqueos_siguiente > 0 && `${r.bloqueos_siguiente} bloqueo${r.bloqueos_siguiente === 1 ? '' : 's'} en «Siguiente»`}
        </span>
      )}
    </>
  )
}

function BotonPasoAPaso({ abierto, onClick }: { abierto: boolean; onClick: () => void }) {
  return (
    <Button size="sm" variant="ghost" className="h-7 text-xs" aria-expanded={abierto} onClick={onClick}>
      {abierto ? 'Ocultar' : 'Paso a paso'}
    </Button>
  )
}

function ListaCampos({
  titulo,
  subtitulo,
  filas,
}: {
  titulo: string
  subtitulo: string
  /** alarma = afecta a varias visitas: se marca en rojo. */
  filas: { pantalla: string; campo: string; etiqueta: string | null; valor: string; alarma?: boolean }[]
}) {
  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold">{titulo}</h3>
        <p className="text-xs text-muted-foreground">{subtitulo}</p>
      </CardHeader>
      <CardContent>
        {filas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin datos en el período.</p>
        ) : (
          <ul className="space-y-2">
            {filas.map((f) => (
              <li key={`${f.pantalla}-${f.campo}`} className="flex items-start justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium" title={f.campo}>
                    {f.etiqueta || f.campo}
                  </span>
                  <Badge variant="outline" className="mt-0.5 text-[10px]">
                    {nombrePantalla(f.pantalla)}
                  </Badge>
                </span>
                <span
                  className={`shrink-0 tabular-nums ${f.alarma ? `rounded px-1.5 font-semibold ${ESTILO.mal.chip} border` : 'text-muted-foreground'}`}
                >
                  {f.valor}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
