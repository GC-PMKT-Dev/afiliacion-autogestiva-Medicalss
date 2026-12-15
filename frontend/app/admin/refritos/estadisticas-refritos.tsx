'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BarChart3, ChevronLeft, ChevronRight, Eye, RefreshCw } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { HistorialProspectoDialog } from './historial-dialog'
import type { EstadisticasRefritos as Estadisticas, HistorialItem, ReporteVendedor, RefritoListado, VendedorConRefritos } from './types'

const PAGE_SIZE = 25
const COLOR_MAP: Record<string, string> = { Venta: '#059669', 'No contesta': '#dc2626', Lead: '#d97706', '1º Contacto': '#0284c7' }

function estadoVariant(estado: string) {
  if (estado === 'Venta') return 'success' as const
  if (estado === 'No contesta') return 'destructive' as const
  return 'warning' as const
}

export function EstadisticasRefritosTab({ refreshTrigger }: { refreshTrigger: number }) {
  const [estadisticas, setEstadisticas] = useState<Estadisticas | null>(null)
  const [vendedores, setVendedores] = useState<VendedorConRefritos[]>([])
  const [reporteVendedores, setReporteVendedores] = useState<ReporteVendedor[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingVendedores, setLoadingVendedores] = useState(false)
  const [loadingReporte, setLoadingReporte] = useState(false)
  const [todosRefritos, setTodosRefritos] = useState<RefritoListado[]>([])
  const [loadingListado, setLoadingListado] = useState(false)
  const [filtroListado, setFiltroListado] = useState<'todos' | 'definitivos' | 'pendientes'>('todos')
  const [currentPage, setCurrentPage] = useState(1)

  const [historialOpen, setHistorialOpen] = useState(false)
  const [historialTitulo, setHistorialTitulo] = useState('')
  const [historial, setHistorial] = useState<HistorialItem[]>([])

  const obtenerListadoCompleto = async () => {
    try {
      setLoadingListado(true)
      const { data } = await api.get(`${API_URL}/admin/refritos/listar`)
      setTodosRefritos(data.refritos || [])
    } catch (error) {
      console.error('Error al listar refritos:', error)
    } finally {
      setLoadingListado(false)
    }
  }

  const obtenerVendedoresConRefritos = async () => {
    try {
      setLoadingVendedores(true)
      const { data: vendedoresList } = await api.get(`${API_URL}/admin/vendedores`)
      const conDatos = await Promise.all(
        vendedoresList.map(async (vendedor: any) => {
          try {
            const { data } = await api.get(`${API_URL}/admin/refritos/vendedor/${vendedor.id}`)
            return { ...vendedor, totalRefritos: data.totalRefritos, refritos: data.refritos || [] }
          } catch {
            return { ...vendedor, totalRefritos: 0, refritos: [] }
          }
        }),
      )
      setVendedores(conDatos.filter((v: VendedorConRefritos) => v.totalRefritos > 0))
    } catch (error) {
      console.error('Error al obtener vendedores:', error)
    } finally {
      setLoadingVendedores(false)
    }
  }

  const obtenerReporteVendedores = async () => {
    try {
      setLoadingReporte(true)
      const { data } = await api.get(`${API_URL}/admin/refritos/reporte-vendedores`)
      setReporteVendedores(data.reporte || [])
    } catch (error) {
      console.error('Error al obtener reporte de vendedores:', error)
    } finally {
      setLoadingReporte(false)
    }
  }

  const obtenerEstadisticas = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/refritos/estadisticas`)
      setEstadisticas(data.estadisticas)
      obtenerVendedoresConRefritos()
      obtenerListadoCompleto()
      obtenerReporteVendedores()
    } catch (error) {
      toast.error('No se pudieron cargar las estadísticas')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    obtenerEstadisticas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger])

  useEffect(() => {
    setCurrentPage(1)
  }, [filtroListado])

  const filteredRefritos = todosRefritos.filter((r) => {
    if (filtroListado === 'definitivos') return !!r.comentario?.includes('DEFINITIVO')
    if (filtroListado === 'pendientes') return r.estado === 'Lead'
    return true
  })

  const totalPages = Math.max(1, Math.ceil(filteredRefritos.length / PAGE_SIZE))
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const endIndex = Math.min(startIndex + PAGE_SIZE, filteredRefritos.length)
  const currentItems = filteredRefritos.slice(startIndex, endIndex)

  const verRefritosVendedor = async (vendedorId: number, nombre: string) => {
    try {
      const { data } = await api.get(`${API_URL}/admin/refritos/vendedor/${vendedorId}`)
      const refritos = data.refritos || []
      setHistorialTitulo(`Refritos de ${nombre}`)
      setHistorial(
        refritos.map((r: any) => ({
          fecha_asignacion: r.fecha_asignacion ?? new Date().toISOString(),
          vendedor: nombre,
          estado: r.estado,
          comentario: `${r.nombre} ${r.apellido} · ${r.numero_contacto} · ${r.localidad}`,
        })),
      )
      setHistorialOpen(true)
    } catch (error) {
      toast.error('No se pudieron obtener los refritos del vendedor')
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <RefreshCw className="size-6 animate-spin text-primary" />
      </div>
    )
  }

  const definitivos = todosRefritos.filter((r) => r.comentario?.includes('DEFINITIVO')).length

  const chartData = estadisticas?.desglose_por_estado
    ? [...estadisticas.desglose_por_estado]
        .sort((a, b) => b.total - a.total)
        .map((item) => ({
          name: item.visible_refrito === 1 ? `${item.estado} ✓` : `${item.estado} (cola)`,
          value: item.total,
          color: item.visible_refrito === 1 ? (COLOR_MAP[item.estado] ?? '#0284c7') : '#94a3b8',
        }))
    : []

  return (
    <div className="space-y-4">
      <Button size="sm" variant="outline" onClick={obtenerEstadisticas} disabled={loading}>
        <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
      </Button>

      {estadisticas && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Card>
              <CardContent className="text-center">
                <div className="text-xs text-muted-foreground">Total de refritos</div>
                <div className="text-2xl font-bold text-primary">{estadisticas.total_refritos}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center">
                <div className="text-xs text-muted-foreground">Pendientes</div>
                <div className="text-2xl font-bold text-amber-600">{estadisticas.pendientes}</div>
                <div className="text-xs text-muted-foreground">
                  {estadisticas.total_refritos > 0 ? `${((estadisticas.pendientes / estadisticas.total_refritos) * 100).toFixed(1)}%` : '0%'}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center">
                <div className="text-xs text-muted-foreground">Contactados</div>
                <div className="text-2xl font-bold text-sky-600">{estadisticas.contactados}</div>
                <div className="text-xs text-muted-foreground">
                  {estadisticas.total_refritos > 0 ? `${((estadisticas.contactados / estadisticas.total_refritos) * 100).toFixed(1)}%` : '0%'}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center">
                <div className="text-xs text-muted-foreground">Ventas concretadas</div>
                <div className="text-2xl font-bold text-emerald-600">{estadisticas.ventas}</div>
                <div className="text-xs text-muted-foreground">
                  {estadisticas.total_refritos > 0 ? `${((estadisticas.ventas / estadisticas.total_refritos) * 100).toFixed(1)}%` : '0%'}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center">
                <div className="text-xs text-muted-foreground">Definitivos</div>
                <div className="text-2xl font-bold">{definitivos}</div>
                <div className="text-xs text-muted-foreground">Pasaron por todos los vendedores</div>
              </CardContent>
            </Card>
          </div>

          {chartData.length > 0 && (
            <Card>
              <CardHeader className="flex-row items-center gap-2 text-sm font-semibold">
                <BarChart3 className="size-4" /> Desglose por estado
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={Math.max(280, chartData.length * 40)}>
                  <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 60, left: 140, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => [`${value} refritos`, 'Cantidad']} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                      <LabelList dataKey="value" position="right" style={{ fontSize: 12, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-3 text-sm font-semibold">Estado de asignaciones por vendedor</CardHeader>
            <CardContent className="px-0 py-0">
              {loadingReporte ? (
                <div className="py-6 text-center">
                  <RefreshCw className="mx-auto size-5 animate-spin text-primary" />
                </div>
              ) : reporteVendedores.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vendedor</TableHead>
                      <TableHead className="text-center">Visibles</TableHead>
                      <TableHead className="text-center">En cola</TableHead>
                      <TableHead className="text-center">No contesta</TableHead>
                      <TableHead className="text-center">Trabajados</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead>% Gestionado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...reporteVendedores]
                      .sort((a, b) => {
                        const totalA = a.total_asignaciones || 0
                        const totalB = b.total_asignaciones || 0
                        const gestA = totalA > 0 ? (Number(a.no_contesta) + Number(a.otros_estados)) / totalA : 0
                        const gestB = totalB > 0 ? (Number(b.no_contesta) + Number(b.otros_estados)) / totalB : 0
                        return gestB - gestA
                      })
                      .map((v, idx) => {
                        const total = Number(v.total_asignaciones) || 0
                        const trabajados = Number(v.otros_estados) || 0
                        const noContesta = Number(v.no_contesta) || 0
                        const sinRefritos = total === 0
                        const pctGestionado = total > 0 ? ((noContesta + trabajados) / total) * 100 : 0
                        return (
                          <TableRow key={idx}>
                            <TableCell className="font-medium">
                              {v.first_name} {v.last_name}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={Number(v.visible_actual) > 0 ? 'success' : 'secondary'}>{sinRefritos ? '—' : v.visible_actual}</Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="info">{sinRefritos ? '—' : v.en_cola}</Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="destructive">{sinRefritos ? '—' : noContesta}</Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge>{sinRefritos ? '—' : trabajados}</Badge>
                            </TableCell>
                            <TableCell className="text-center font-semibold">{sinRefritos ? '—' : total}</TableCell>
                            <TableCell>
                              {sinRefritos ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                <div>
                                  <div className="mb-1 text-xs text-muted-foreground">{pctGestionado.toFixed(1)}%</div>
                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                      className={`h-full ${pctGestionado >= 60 ? 'bg-emerald-600' : pctGestionado >= 20 ? 'bg-amber-500' : 'bg-destructive'}`}
                                      style={{ width: `${pctGestionado}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No hay datos de asignaciones por vendedor.</p>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <CardHeader className="flex-row items-center gap-2 border-b py-3 text-sm font-semibold">
              Distribución por vendedor
              {loadingVendedores && <RefreshCw className="size-3.5 animate-spin" />}
            </CardHeader>
            <CardContent className="px-0 py-0">
              {vendedores.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vendedor</TableHead>
                      <TableHead>Total refritos</TableHead>
                      <TableHead>Pendientes</TableHead>
                      <TableHead>Contactados</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vendedores.map((v) => {
                      const pendientes = v.refritos.filter((r) => r.estado === 'Lead').length
                      const contactados = v.refritos.filter((r) => r.estado !== 'Lead' && r.estado !== 'No contesta').length
                      return (
                        <TableRow key={v.id}>
                          <TableCell className="font-medium">
                            {v.nombre ?? v.first_name} {v.apellido ?? v.last_name}
                          </TableCell>
                          <TableCell>
                            <Badge>{v.totalRefritos}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="warning">{pendientes}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="info">{contactados}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => verRefritosVendedor(v.id, `${v.nombre ?? v.first_name} ${v.apellido ?? v.last_name}`)}>
                              <Eye /> Ver
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No hay refritos asignados aún.</p>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b py-3">
          <h4 className="text-sm font-semibold">Listado de refritos (asignación actual)</h4>
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              <Button size="sm" variant={filtroListado === 'todos' ? 'default' : 'outline'} onClick={() => setFiltroListado('todos')}>
                Todos
              </Button>
              <Button size="sm" variant={filtroListado === 'pendientes' ? 'default' : 'outline'} onClick={() => setFiltroListado('pendientes')}>
                Pendientes
              </Button>
              <Button size="sm" variant={filtroListado === 'definitivos' ? 'default' : 'outline'} onClick={() => setFiltroListado('definitivos')}>
                Definitivos
              </Button>
            </div>
            <Button size="icon-sm" variant="outline" onClick={obtenerListadoCompleto} disabled={loadingListado}>
              <RefreshCw className={loadingListado ? 'animate-spin' : ''} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {loadingListado ? (
            <div className="py-6 text-center">
              <RefreshCw className="mx-auto size-5 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prospecto</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Localidad</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Vendedor asignado</TableHead>
                  <TableHead>Fecha asignación</TableHead>
                  <TableHead>Intentos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRefritos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                      No hay refritos con este filtro
                    </TableCell>
                  </TableRow>
                ) : (
                  currentItems.map((r) => {
                    const esDefinitivo = !!r.comentario?.includes('DEFINITIVO')
                    return (
                      <TableRow key={`${r.id}-${r.id_vendedor}`} className={esDefinitivo ? 'bg-destructive/5' : ''}>
                        <TableCell>
                          {r.nombre} {r.apellido}
                          {esDefinitivo && (
                            <Badge className="ml-2" title="Pasó por todos los vendedores sin contacto">
                              Definitivo
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{r.numero_contacto}</TableCell>
                        <TableCell>{r.localidad}</TableCell>
                        <TableCell>
                          <Badge variant={estadoVariant(r.estado)}>{r.estado}</Badge>
                        </TableCell>
                        <TableCell>{r.vendedor}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{new Date(r.fecha_asignacion).toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={r.total_intentos >= 3 ? 'destructive' : 'secondary'}>
                            {r.total_intentos ?? 1} intento{(r.total_intentos ?? 1) > 1 ? 's' : ''}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
          <span className="text-xs text-muted-foreground">
            {filteredRefritos.length > 0 ? `Mostrando ${startIndex + 1}–${endIndex} de ${filteredRefritos.length}` : 'Sin resultados'}
          </span>
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="outline" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft />
            </Button>
            <span className="px-2 text-xs">
              Página {currentPage} de {totalPages}
            </span>
            <Button size="icon-sm" variant="outline" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Card>

      <HistorialProspectoDialog open={historialOpen} onOpenChange={setHistorialOpen} titulo={historialTitulo} historial={historial} />
    </div>
  )
}
