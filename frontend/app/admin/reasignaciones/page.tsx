'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarDays, CheckCircle2, ChevronDown, Clock, LineChart, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

interface EfectividadHora {
  hora_ejecucion: string
  total_reasignados: number
  porcentaje_con_actividad: number
  porcentaje_cambio_estado: number
}

interface Feriado {
  date: string
  localName?: string
  name?: string
  types?: string[]
  type?: string
}

const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

function pad2(n: number) {
  return String(n).padStart(2, '0')
}
function isoLocal(y: number, m0: number, d: number) {
  return `${y}-${pad2(m0 + 1)}-${pad2(d)}`
}

function buildMonthMatrix(y: number, m0: number, feriadosSet: Set<string>) {
  const first = new Date(y, m0, 1)
  let startIdx = first.getDay()
  startIdx = (startIdx + 6) % 7
  const daysInMonth = new Date(y, m0 + 1, 0).getDate()
  const prevMonthDays = new Date(y, m0, 0).getDate()
  const cells: { date: Date; inMonth: boolean; iso: string; isHoliday: boolean }[] = []

  for (let i = 0; i < startIdx; i++) {
    const day = prevMonthDays - startIdx + 1 + i
    const date = new Date(y, m0 - 1, day)
    const iso = isoLocal(date.getFullYear(), date.getMonth(), date.getDate())
    cells.push({ date, inMonth: false, iso, isHoliday: feriadosSet.has(iso) })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(y, m0, d)
    const iso = isoLocal(y, m0, d)
    cells.push({ date, inMonth: true, iso, isHoliday: feriadosSet.has(iso) })
  }
  while (cells.length % 7 !== 0 || cells.length < 42) {
    const last = cells[cells.length - 1].date
    const next = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1)
    const iso = isoLocal(next.getFullYear(), next.getMonth(), next.getDate())
    cells.push({ date: next, inMonth: false, iso, isHoliday: feriadosSet.has(iso) })
  }
  const rows = []
  for (let i = 0; i < 6; i++) rows.push(cells.slice(i * 7, i * 7 + 7))
  return rows
}

export default function ReasignacionAutomaticaAdminPage() {
  const [loading, setLoading] = useState(true)
  const [efectividadPorHora, setEfectividadPorHora] = useState<EfectividadHora[]>([])
  const [resumenHoy, setResumenHoy] = useState<{ porcentaje_efectividad_hoy?: number; con_actividad_hoy?: number }>({})
  const [candidatosCount, setCandidatosCount] = useState(0)

  const [feriados, setFeriados] = useState<Feriado[]>([])
  const [loadingFeriados, setLoadingFeriados] = useState(false)
  const [anioFeriados, setAnioFeriados] = useState(new Date().getFullYear())
  const [mesFeriados, setMesFeriados] = useState(new Date().getMonth())
  const [mesAbierto, setMesAbierto] = useState<number | null>(new Date().getMonth())

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [efectividadRes, candRes] = await Promise.all([
        api.get(`${API_URL}/reasignaciones/estadisticas-efectividad`),
        api.get(`${API_URL}/reasignaciones/candidatos`),
      ])
      setEfectividadPorHora(efectividadRes.data?.efectividad_por_hora ?? [])
      setResumenHoy(efectividadRes.data?.resumen_hoy ?? {})
      setCandidatosCount(candRes.data?.candidatos?.length ?? 0)
    } catch (error: any) {
      toast.error('Error al cargar la información', { description: error.response?.data?.message })
    } finally {
      setLoading(false)
    }
  }

  const fetchFeriados = async (anio: number, refresh = false) => {
    setLoadingFeriados(true)
    try {
      const { data } = await api.get(`${API_URL}/reasignaciones/feriados`, { params: { anio, refresh: refresh ? 1 : 0 } })
      setFeriados(data?.holidays ?? [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoadingFeriados(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  useEffect(() => {
    fetchFeriados(anioFeriados)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anioFeriados])

  const ultimaEjecucion = efectividadPorHora[0] ?? null

  const promedioActividad = useMemo(() => {
    if (!efectividadPorHora.length) return 0
    return Math.round(efectividadPorHora.reduce((acc, e) => acc + (Number(e.porcentaje_con_actividad) || 0), 0) / efectividadPorHora.length)
  }, [efectividadPorHora])

  const promedioCambioEstado = useMemo(() => {
    if (!efectividadPorHora.length) return 0
    return Math.round(efectividadPorHora.reduce((acc, e) => acc + (Number(e.porcentaje_cambio_estado) || 0), 0) / efectividadPorHora.length)
  }, [efectividadPorHora])

  const chartData = useMemo(
    () =>
      [...efectividadPorHora]
        .reverse()
        .map((e) => ({ hora: e.hora_ejecucion, 'Cambio de estado': Number(e.porcentaje_cambio_estado || 0), 'Actividad posterior': Number(e.porcentaje_con_actividad || 0) })),
    [efectividadPorHora],
  )

  const horasMostradas = efectividadPorHora.slice(0, 6)

  const feriadosPorMes = useMemo(() => {
    const map = new Map<number, Feriado[]>()
    feriados.forEach((f) => {
      const d = new Date(`${f.date}T00:00:00`)
      const mes = d.getMonth()
      if (!map.has(mes)) map.set(mes, [])
      map.get(mes)!.push(f)
    })
    for (const arr of map.values()) arr.sort((a, b) => a.date.localeCompare(b.date))
    return map
  }, [feriados])

  const feriadosSet = useMemo(() => new Set(feriados.map((f) => f.date)), [feriados])
  const matrix = useMemo(() => buildMonthMatrix(anioFeriados, mesFeriados, feriadosSet), [anioFeriados, mesFeriados, feriadosSet])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LineChart className="size-4 text-primary" />
          <span className="text-sm font-semibold">Reasignación automática — vista simple</span>
        </div>
        <Button onClick={fetchAll} disabled={loading}>
          <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <RefreshCw className="size-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent>
                <div className="text-xs uppercase text-muted-foreground">Última corrida</div>
                {ultimaEjecucion ? (
                  <>
                    <div className="text-lg font-semibold">{ultimaEjecucion.hora_ejecucion}</div>
                    <div className="text-xs text-muted-foreground">{ultimaEjecucion.total_reasignados} reasignados</div>
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground">Sin ejecuciones hoy</div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <div className="text-xs uppercase text-muted-foreground">Efectividad hoy</div>
                <div className="text-lg font-semibold">{resumenHoy.porcentaje_efectividad_hoy ?? 0}%</div>
                <div className="text-xs text-muted-foreground">Con actividad: {resumenHoy.con_actividad_hoy ?? 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <div className="text-xs uppercase text-muted-foreground">Promedio por hora</div>
                <div className="text-sm font-semibold text-primary">Actividad {promedioActividad}%</div>
                <div className="text-sm font-semibold text-sky-600">Cambio de estado {promedioCambioEstado}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <div className="text-xs uppercase text-muted-foreground">Candidatos en cola</div>
                <div className="text-3xl font-bold">{candidatosCount}</div>
                <div className="text-xs text-muted-foreground">Pendientes de actividad</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="size-4 text-emerald-600" /> Efectividad por hora (hoy)
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay ejecuciones registradas hoy.</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="hora" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => `${value}%`} />
                    <Legend />
                    <Bar dataKey="Cambio de estado" fill="#0d6efd" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Actividad posterior" fill="#20c997" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <CardHeader className="flex-row items-center gap-2 border-b py-3 text-sm font-semibold">
              <Clock className="size-4 text-muted-foreground" /> Detalle rápido de las últimas horas
            </CardHeader>
            <CardContent className="px-0 py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hora</TableHead>
                    <TableHead className="text-right">Reasignados</TableHead>
                    <TableHead className="text-right">% Actividad</TableHead>
                    <TableHead className="text-right">% Cambio de estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {horasMostradas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                        Sin datos para mostrar
                      </TableCell>
                    </TableRow>
                  ) : (
                    horasMostradas.map((h, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Badge variant="secondary">{h.hora_ejecucion}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold">{h.total_reasignados}</TableCell>
                        <TableCell className="text-right text-emerald-600">{h.porcentaje_con_actividad ?? 0}%</TableCell>
                        <TableCell className="text-right text-sky-600">{h.porcentaje_cambio_estado ?? 0}%</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
            Esta vista muestra solo lo esencial: última corrida, efectividad del día, promedios por hora y backlog de candidatos.
          </div>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">Feriados nacionales (Argentina)</span>
              <div className="flex items-center gap-2">
                <NativeSelect value={mesFeriados} onChange={(e) => setMesFeriados(Number(e.target.value))} className="w-36">
                  {NOMBRES_MES.map((m, i) => (
                    <option key={i} value={i}>
                      {m}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect value={anioFeriados} onChange={(e) => setAnioFeriados(Number(e.target.value))} className="w-24">
                  {[anioFeriados - 1, anioFeriados, anioFeriados + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </NativeSelect>
                <Button variant="outline" size="sm" onClick={() => fetchFeriados(anioFeriados, true)} disabled={loadingFeriados}>
                  <RefreshCw className={loadingFeriados ? 'animate-spin' : ''} /> Refrescar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingFeriados ? (
                <div className="flex justify-center py-6">
                  <RefreshCw className="size-5 animate-spin text-primary" />
                </div>
              ) : feriados.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin datos de feriados para {anioFeriados}.</p>
              ) : (
                <>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <CalendarDays className="size-4" /> {NOMBRES_MES[mesFeriados]} {anioFeriados}
                      </span>
                      <span className="text-xs text-muted-foreground">Días feriados marcados en verde</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {DIAS_SEMANA.map((d) => (
                        <div key={d} className="text-center text-xs text-muted-foreground">
                          {d}
                        </div>
                      ))}
                      {matrix.flat().map((cell, idx) => (
                        <div
                          key={idx}
                          className={`min-h-12 rounded-lg border p-1.5 text-center ${cell.isHoliday ? 'bg-emerald-500/10' : ''} ${cell.inMonth ? '' : 'opacity-40'}`}
                          title={cell.isHoliday ? feriados.find((f) => f.date === cell.iso)?.localName ?? feriados.find((f) => f.date === cell.iso)?.name : ''}
                        >
                          <div className="text-sm font-semibold leading-none">{cell.date.getDate()}</div>
                          {cell.isHoliday && (
                            <Badge variant="success" className="mt-1">
                              Feriado
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {NOMBRES_MES.map((nombre, mes) => {
                      const items = feriadosPorMes.get(mes) ?? []
                      const abierto = mesAbierto === mes
                      return (
                        <div key={mes} className="rounded-lg border">
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
                            onClick={() => setMesAbierto(abierto ? null : mes)}
                          >
                            <span className="flex items-center gap-2">
                              {nombre} <Badge variant="secondary">{items.length}</Badge>
                            </span>
                            <ChevronDown className={`size-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                          </button>
                          {abierto && (
                            <div className="border-t px-3 py-2">
                              {items.length === 0 ? (
                                <p className="text-xs text-muted-foreground">Sin feriados</p>
                              ) : (
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Fecha</TableHead>
                                      <TableHead>Nombre</TableHead>
                                      <TableHead>Tipo</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {items.map((f, idx) => (
                                      <TableRow key={idx}>
                                        <TableCell>
                                          <Badge variant="secondary">{f.date}</Badge>
                                        </TableCell>
                                        <TableCell>{f.localName ?? f.name}</TableCell>
                                        <TableCell>
                                          {(Array.isArray(f.types) ? f.types : [f.type ?? 'Public']).map((t, i) => (
                                            <Badge key={i} variant={t === 'Public' ? 'success' : 'info'} className="mr-1">
                                              {t}
                                            </Badge>
                                          ))}
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
