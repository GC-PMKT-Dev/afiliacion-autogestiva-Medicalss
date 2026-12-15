'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  CalendarDays,
  Clock,
  FileText,
  Handshake,
  Hourglass,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Field, FieldLabel } from '@/components/ui/field'
import { ProgressBar } from '@/components/backoffice/progress-bar'
import { useAuth } from '@/lib/auth-context'
import type { BorradoresMetricas } from './borradores/types'
import { cn } from '@/lib/utils'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** Series del gráfico, con los tonos del template mapeados a los tokens del tema. */
const SERIES = [
  { key: 'nuevosProspectos', label: 'Nuevos prospectos', color: 'var(--chart-1)' },
  { key: 'ventas', label: 'Ventas', color: 'var(--chart-3)' },
  { key: 'polizasGeneradas', label: 'Pólizas generadas', color: 'var(--chart-2)' },
] as const

function formatNumber(n: number | undefined | null) {
  if (n === null || n === undefined) return '0'
  return Number(n).toLocaleString('es-AR')
}

function getHistorico(datos: any) {
  const normalize = (arr: any[], len: number) => {
    if (!Array.isArray(arr) || arr.length === 0) return Array(len).fill(0)
    if (arr.length === len) return arr
    const diff = len - arr.length
    return [...Array(diff).fill(0), ...arr.slice(-len)]
  }

  if (Array.isArray(datos?.labels) && datos.labels.length > 0) {
    const len = datos.labels.length
    return {
      meses: datos.labels,
      prospectos: normalize(datos?.prospectos_historico, len),
      ventas: normalize(datos?.ventas_historico, len),
      polizas: normalize(datos?.polizas_historico, len),
    }
  }

  const lPros = (datos?.prospectos_historico ?? []).length
  const lVent = (datos?.ventas_historico ?? []).length
  const lPoli = (datos?.polizas_historico ?? []).length
  let len = Math.max(lPros, lVent, lPoli, 8)

  const isFullYear = len === 12 && (lPros === 12 || lVent === 12 || lPoli === 12)
  let meses: string[]
  if (isFullYear) {
    const year = new Date().getFullYear()
    meses = Array.from({ length: 12 }, (_, i) => new Date(year, i, 1).toLocaleString('es', { month: 'short' }))
    len = 12
  } else {
    meses = Array.from({ length: len }, (_, i) => {
      const d = new Date()
      d.setMonth(d.getMonth() - (len - 1 - i))
      return d.toLocaleString('es', { month: 'short' })
    })
  }

  return {
    meses,
    prospectos: normalize(datos?.prospectos_historico, len),
    ventas: normalize(datos?.ventas_historico, len),
    polizas: normalize(datos?.polizas_historico, len),
  }
}

/** `.stat-card` del template: ícono en pastilla teñida + etiqueta + número grande. */
function StatCard({
  icon: Icon,
  title,
  value,
  tone,
}: {
  icon: LucideIcon
  title: string
  value: string
  tone: string
}) {
  return (
    <Card className="rounded-xl">
      <CardContent className="flex items-center gap-3.5 py-1">
        <div className={cn('flex size-[38px] shrink-0 items-center justify-center rounded-[10px]', tone)}>
          <Icon className="size-5" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[11px] text-muted-foreground">{title}</div>
          <div className="mt-1 text-[21px] font-bold tracking-[-0.04em]">{value}</div>
        </div>
      </CardContent>
    </Card>
  )
}

/** `.chart-tooltip` del template. */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="grid min-w-[150px] gap-1.5 rounded-lg border border-border bg-popover p-2.5 shadow-lg">
      <strong className="text-[11px] text-popover-foreground">{label}</strong>
      {SERIES.map((serie) => {
        const item = payload.find((p: any) => p.dataKey === serie.key)
        return (
          <span key={serie.key} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <i className="size-1.5 rounded-full" style={{ background: serie.color }} />
            {serie.label}
            <b className="ml-auto text-popover-foreground">{formatNumber(item?.value)}</b>
          </span>
        )
      })}
    </div>
  )
}

export default function BackofficeDashboardPage() {
  const { user } = useAuth()
  const [estadisticas, setEstadisticas] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [periodType, setPeriodType] = useState<'month' | 'year'>('month')
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  // Se calcula después del montaje: en el prerender no hay huso ni hora del visitante.
  const [hoy, setHoy] = useState<{ fecha: string; saludo: string } | null>(null)
  const [borradoresMetricas, setBorradoresMetricas] = useState<BorradoresMetricas | null>(null)

  useEffect(() => {
    const ahora = new Date()
    const hora = ahora.getHours()
    setHoy({
      fecha: ahora
        .toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        .toUpperCase(),
      saludo: hora < 12 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches',
    })
  }, [])

  const fetchEstadisticas = async () => {
    try {
      setLoading(true)
      setError(null)
      const params: Record<string, string> = { periodType, year: String(selectedYear) }
      if (periodType === 'month') params.month = String(selectedMonth)
      const { data } = await api.get(`${API_URL}/backoffice/dashboard`, { params })
      if (data.success) setEstadisticas(data.data)
      else setError('Error al cargar estadísticas')
    } catch (err: any) {
      toast.error('Error al conectar con el servidor')
      setError('Error al conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEstadisticas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodType, selectedYear, selectedMonth])

  useEffect(() => {
    api
      .get(`${API_URL}/backoffice/borradores/metricas`)
      .then(({ data }) => {
        if (data.success) setBorradoresMetricas(data.data)
      })
      .catch(() => {
        // Complemento del dashboard: si falla no bloquea el resto de las métricas.
      })
  }, [])

  const chartData = useMemo(() => {
    if (!estadisticas?.generales) return []
    const hist = getHistorico(estadisticas)
    return hist.meses.map((mes: string, i: number) => ({
      mes,
      nuevosProspectos: hist.prospectos[i] ?? 0,
      ventas: hist.ventas[i] ?? 0,
      polizasGeneradas: hist.polizas[i] ?? 0,
    }))
  }, [estadisticas])

  if (loading && !estadisticas) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
        <RefreshCw className="size-6 animate-spin text-primary" />
        <p className="text-sm">Cargando dashboard de back office...</p>
      </div>
    )
  }

  if (error && !estadisticas) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
        <TriangleAlert className="size-4 text-destructive" /> {error}
      </div>
    )
  }

  const { generales } = estadisticas ?? {}
  if (!generales) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm">
        <TriangleAlert className="size-4 text-warning" /> No hay datos disponibles para mostrar.
      </div>
    )
  }

  const totalProspectos = generales.total_prospectos ?? generales.prospectos_activos_total ?? 0
  const totalPolizas = generales.polizas_generadas_total ?? generales.polizas_mes ?? 0
  const totalVentas = generales.ventas_mes ?? 0
  const periodoLabel = periodType === 'month' ? `${MESES[selectedMonth - 1]} ${selectedYear}` : `Año ${selectedYear}`

  return (
    <div className="space-y-4">
      {/* welcome-row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.1em] text-muted-foreground">
            {hoy?.fecha ?? ' '}
          </p>
          <h2 className="mt-2 text-[25px] font-semibold tracking-[-0.04em]">
            {hoy?.saludo ?? 'Hola'}, {user?.firstName ?? ''} <span className="text-muted-foreground">—</span>
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Acá tenés el resumen de la operación de {periodoLabel.toLowerCase()}.
          </p>
        </div>
        <Button onClick={fetchEstadisticas} disabled={loading}>
          <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar datos
        </Button>
      </div>

      {/* stats-grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={UserRound}
          title="Total prospectos"
          value={formatNumber(totalProspectos)}
          tone="bg-info/12 text-info dark:bg-info/20"
        />
        <StatCard
          icon={FileText}
          title="Pólizas generadas"
          value={formatNumber(totalPolizas)}
          tone="bg-chart-5/12 text-chart-5 dark:bg-chart-5/20"
        />
        <StatCard
          icon={Handshake}
          title="Ventas del período"
          value={formatNumber(totalVentas)}
          tone="bg-warning/15 text-warning-foreground dark:bg-warning/20 dark:text-warning"
        />
      </div>

      {/* Avance de autogestión: solicitudes todavía en borrador */}
      {borradoresMetricas && (
        <Card className="rounded-xl">
          <CardHeader className="flex-row items-center justify-between border-b py-3">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                <Hourglass className="size-3.5" /> Autogestión web
              </div>
              <h3 className="mt-1.5 text-[15px] font-semibold tracking-[-0.02em]">Solicitudes en curso</h3>
            </div>
            <Button size="sm" variant="outline" render={<Link href="/backoffice/borradores" />}>
              Ver solicitudes en curso
            </Button>
          </CardHeader>
          <CardContent className="grid gap-3.5 py-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={Users}
              title="Solicitudes en curso"
              value={formatNumber(borradoresMetricas.activos)}
              tone="bg-info/12 text-info dark:bg-info/20"
            />
            <div className="flex flex-col justify-center gap-1.5 rounded-xl border px-3.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <TrendingUp className="size-3.5" /> Avance promedio
              </div>
              <ProgressBar value={borradoresMetricas.progreso_promedio} />
            </div>
            <StatCard
              icon={Clock}
              title={`Inactivas (+${borradoresMetricas.dias_inactividad}d)`}
              value={formatNumber(borradoresMetricas.inactivos)}
              tone="bg-warning/15 text-warning-foreground dark:bg-warning/20 dark:text-warning"
            />
            <StatCard
              icon={Handshake}
              title="Tasa de finalización"
              value={borradoresMetricas.tasa_finalizacion !== null ? `${borradoresMetricas.tasa_finalizacion}%` : '—'}
              tone="bg-success/12 text-success dark:bg-success/20"
            />
          </CardContent>
        </Card>
      )}

      {/* chart-card */}
      <Card className="rounded-xl">
        <CardContent className="space-y-5">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
              <TrendingUp className="size-3.5" /> Rendimiento comercial
            </div>
            <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.025em]">Tendencias mensuales</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Evolución de prospectos, vendedores, ventas y pólizas — {periodoLabel}
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            {SERIES.map((serie) => (
              <span key={serie.key} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span className="size-[7px] rounded-full" style={{ backgroundColor: serie.color }} />
                {serie.label}
              </span>
            ))}
          </div>

          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <defs>
                <linearGradient id="areaProspectos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="mes"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={46}
                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 4' }} />
              <Area
                type="monotone"
                dataKey="nuevosProspectos"
                stroke="none"
                fill="url(#areaProspectos)"
                isAnimationActive={false}
              />
              {SERIES.map((serie) => (
                <Line
                  key={serie.key}
                  type="monotone"
                  dataKey={serie.key}
                  stroke={serie.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  // Con granularidad diaria los puntos se amontonan: sólo se
                  // muestran cuando la serie es corta (meses).
                  dot={chartData.length <= 15 ? { r: 3.2, strokeWidth: 2, fill: 'var(--card)' } : false}
                  activeDot={{ r: 5, strokeWidth: 3 }}
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* filter-bar */}
      <Card className="rounded-xl">
        <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="size-4 text-primary" />
            <strong className="text-xs font-semibold">Período de análisis</strong>
            <span className="text-[10px] text-muted-foreground">{periodoLabel}</span>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <Field className="w-32">
              <FieldLabel className="text-[10px] text-muted-foreground">Período</FieldLabel>
              <NativeSelect value={periodType} onChange={(e) => setPeriodType(e.target.value as 'month' | 'year')}>
                <option value="month">Mes</option>
                <option value="year">Año</option>
              </NativeSelect>
            </Field>
            {periodType === 'month' && (
              <Field className="w-36">
                <FieldLabel className="text-[10px] text-muted-foreground">Mes</FieldLabel>
                <NativeSelect value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>
                  {MESES.map((m, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}
            <Field className="w-24">
              <FieldLabel className="text-[10px] text-muted-foreground">Año</FieldLabel>
              <NativeSelect value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
                {Array.from({ length: periodType === 'year' ? 7 : 5 }, (_, i) => new Date().getFullYear() - (periodType === 'year' ? 3 : 2) + i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
