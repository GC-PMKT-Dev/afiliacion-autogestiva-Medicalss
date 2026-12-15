'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Bus, Globe, MessageCircle, Phone, Target, TrendingDown, TrendingUp, UserRound } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

const MapaCoropleta = dynamic(() => import('@/components/admin/mapa-coropleta').then((m) => m.MapaCoropleta), {
  ssr: false,
  loading: () => <div className="flex h-96 items-center justify-center text-sm text-muted-foreground">Cargando mapa...</div>,
})

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82ca9d']

const CANAL_ICONS: Record<string, any> = {
  Web: Globe,
  Referidos: UserRound,
  'Redes Sociales': MessageCircle,
  Llamada: Phone,
  Broker: UserRound,
  Campaña: Target,
}

function normalize(str?: string) {
  return (str ?? '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

const POSITIVE_STATES = new Set(
  [
    'lead',
    '1er contacto',
    '1º contacto',
    'primer contacto',
    'contacto',
    'contactado',
    '1er contacto exitoso',
    'calificado cotizacion',
    'calificado cotizacion exitosa',
    'calificado poliza',
    'calificado pago',
    'venta',
    'vendido',
    'cierre',
  ].map(normalize),
)

function getEmptyData() {
  return {
    kpis: {
      fechas: { inicio: '', fin: '' },
      polizasGeneradas: { total: 0 },
    },
    prospectosPorDia: [] as any[],
    prospectosPorCanal: [] as any[],
    ventas: { total_ventas: 0 },
    ingresos: { total_polizas: 0, total_ingresos: '0.00' },
    prospectosPorPartido: [] as any[],
    asignacionesPorEstado: [] as any[],
  }
}

export default function DashboardMetricasProspectosPage() {
  const [loading, setLoading] = useState(true)
  const [dashboardData, setDashboardData] = useState<ReturnType<typeof getEmptyData> | null>(null)
  const [desde, setDesde] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
  })
  const [hasta, setHasta] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

  const fetchDashboardData = async () => {
    if (!desde || !hasta) return
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/dashboard/metricas`, { params: { desde, hasta } })
      setDashboardData(data.success ? data.data : getEmptyData())
    } catch (error) {
      setDashboardData(getEmptyData())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, hasta])

  const asignaciones = useMemo(() => {
    const arr = Array.isArray(dashboardData?.asignacionesPorEstado) ? dashboardData!.asignacionesPorEstado : []
    let positivos = 0
    let negativos = 0
    arr.forEach((item: any) => {
      const key = normalize(item.estado ?? item.name ?? '')
      const cantidad = Number(item.total ?? item.cantidad ?? item.value ?? 0) || 0
      if (POSITIVE_STATES.has(key)) positivos += cantidad
      else negativos += cantidad
    })
    return { positivos, negativos, total: positivos + negativos }
  }, [dashboardData])

  const { positivosData, negativosData } = useMemo(() => {
    const arr = Array.isArray(dashboardData?.asignacionesPorEstado) ? dashboardData!.asignacionesPorEstado : []
    const source = arr.map((item: any) => ({
      name: (item.estado ?? item.name ?? item.etiqueta ?? '').toString(),
      value: Number(item.total ?? item.cantidad ?? item.value ?? 0) || 0,
      porcentaje: parseFloat(item.porcentaje ?? 0),
    }))
    const positivos: typeof source = []
    const negativos: typeof source = []
    source.forEach((item) => {
      if (!item.value) return
      ;(POSITIVE_STATES.has(normalize(item.name)) ? positivos : negativos).push(item)
    })
    return { positivosData: positivos, negativosData: negativos }
  }, [dashboardData])

  if (loading || !dashboardData) {
    return <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">Cargando dashboard...</div>
  }

  const { kpis, prospectosPorDia, prospectosPorCanal } = dashboardData
  const prospectosPorPartido = dashboardData.prospectosPorPartido ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Dashboard de prospectos</h2>
          <p className="text-sm text-muted-foreground">Métricas y análisis en tiempo real</p>
        </div>
        <Badge>{kpis?.fechas?.inicio ? `${kpis.fechas.inicio} → ${kpis.fechas.fin}` : 'Periodo'}</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Prospectos ingresados</h3>
              <p className="text-xs text-muted-foreground">Nuevos prospectos vs. convertidos</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:w-72">
              <Field>
                <FieldLabel className="text-xs">Desde</FieldLabel>
                <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="h-8" />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Hasta</FieldLabel>
                <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="h-8" />
              </Field>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={prospectosPorDia}>
                <defs>
                  <linearGradient id="colorProspectos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0088FE" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0088FE" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorConvertidos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00C49F" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00C49F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <RTooltip />
                <Legend />
                <Area type="monotone" dataKey="prospectos" stroke="#0088FE" fillOpacity={1} fill="url(#colorProspectos)" name="Prospectos" />
                <Area type="monotone" dataKey="convertidos" stroke="#00C49F" fillOpacity={1} fill="url(#colorConvertidos)" name="Convertidos" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold">Embudo de ventas</h3>
            <p className="text-xs text-muted-foreground">Pipeline de conversión</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'Ventas', value: dashboardData.ventas?.total_ventas ?? 0, width: '100%', color: '#0088FE' },
              { label: 'Pólizas generadas', value: kpis.polizasGeneradas?.total ?? 0, width: '75%', color: '#00C49F' },
              {
                label: 'Ingresos totales',
                value: `$${parseFloat(String(dashboardData.ingresos?.total_ingresos ?? 0)).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
                width: '50%',
                color: '#FFBB28',
                sub: `${dashboardData.ingresos?.total_polizas ?? 0} pólizas cerradas`,
              },
            ].map((stage, idx) => (
              <div key={stage.label}>
                <div className="mb-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{idx + 1}</Badge>
                    <span className="text-sm font-medium">{stage.label}</span>
                  </div>
                  <span className="text-sm font-bold">{stage.value}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: stage.width, backgroundColor: stage.color }} />
                </div>
                {stage.sub && <p className="mt-1 text-xs text-muted-foreground">{stage.sub}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <h3 className="text-sm font-semibold">Prospectos por canal</h3>
            <p className="text-xs text-muted-foreground">Distribución de origen</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={prospectosPorCanal} dataKey="cantidad" nameKey="canal" cx="50%" cy="50%" outerRadius={75} label={(d: any) => `${d.canal}: ${d.porcentaje}%`}>
                  {prospectosPorCanal.map((_: any, index: number) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RTooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-3 space-y-2">
              {prospectosPorCanal.map((item: any, index: number) => {
                const Icon = CANAL_ICONS[item.canal] ?? Bus
                return (
                  <div key={item.canal} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="size-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                      <Icon className="size-3.5 text-muted-foreground" />
                      <span>{item.canal}</span>
                    </div>
                    <span>
                      <strong>{item.cantidad}</strong> <span className="text-xs text-muted-foreground">({item.porcentaje}%)</span>
                    </span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                  <TrendingUp className="size-4 text-emerald-600" /> Estados positivos
                </h4>
                <p className="text-xs text-muted-foreground">Desglose por estado</p>
              </div>
              <Badge variant="success">{asignaciones.positivos}</Badge>
            </CardHeader>
            <CardContent>
              {positivosData.length > 0 ? (
                <ResponsiveContainer width="100%" height={Math.max(180, positivosData.length * 38)}>
                  <BarChart data={positivosData} layout="vertical" margin={{ top: 4, right: 48, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 14)}…` : v)} />
                    <RTooltip formatter={(value: any, _name: any, props: any) => [`${value} (${props.payload.porcentaje ?? ''}%)`, 'Cantidad']} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {positivosData.map((_, index) => (
                        <Cell key={index} fill={['#00C49F', '#0088FE', '#82ca9d', '#00b4d8', '#43aa8b', '#52b788'][index % 6]} />
                      ))}
                      <LabelList dataKey="value" position="right" style={{ fontSize: 11, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">Sin datos</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                  <TrendingDown className="size-4 text-destructive" /> Estados negativos
                </h4>
                <p className="text-xs text-muted-foreground">Desglose por estado</p>
              </div>
              <Badge variant="destructive">{asignaciones.negativos}</Badge>
            </CardHeader>
            <CardContent>
              {negativosData.length > 0 ? (
                <ResponsiveContainer width="100%" height={Math.max(180, negativosData.length * 38)}>
                  <BarChart data={negativosData} layout="vertical" margin={{ top: 4, right: 48, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 14)}…` : v)} />
                    <RTooltip formatter={(value: any, _name: any, props: any) => [`${value} (${props.payload.porcentaje ?? ''}%)`, 'Cantidad']} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {negativosData.map((_, index) => (
                        <Cell key={index} fill={['#FF6B6B', '#FF8042', '#e63946', '#f4a261', '#e76f51', '#c1121f'][index % 6]} />
                      ))}
                      <LabelList dataKey="value" position="right" style={{ fontSize: 11, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">Sin datos</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <MapaCoropleta data={prospectosPorPartido} />
    </div>
  )
}
