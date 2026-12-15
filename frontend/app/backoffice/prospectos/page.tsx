'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Globe,
  History,
  MessageCircle,
  PhoneCall,
  Recycle,
  Shield,
  SquarePen,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { estadosDisponibles, formatearFecha, getEstadoVariant } from '../../admin/prospectos/helpers'
import type { Cotizacion } from '../../admin/prospectos/types'
import { HistorialDialog } from './historial-dialog'
import { CotizacionesDialog } from './cotizaciones-dialog'
import { CambioEstadoDialog } from './cambio-estado-dialog'
import { WhatsappVerificadoBadge } from '@/components/prospectos/whatsapp-verificado-badge'
import { WhatsAppDialog } from './whatsapp-dialog'
import { RecontactarDialog } from '@/components/backoffice/recontactar-dialog'
import type { EstadisticasBO, HistorialItemBO, MensajeWhatsAppBO, OpcionesFiltrosBO, ProspectoBO } from './types'

interface Filtros {
  id: string
  search: string
  estado: string
  fecha_desde: string
  fecha_hasta: string
}

const emptyFiltros: Filtros = {
  id: '',
  search: '',
  estado: '',
  fecha_desde: '',
  fecha_hasta: '',
}

function OrigenBadge({ origen }: { origen: string | null }) {
  if (origen === 'Refrito - Campaña')
    return (
      <Badge variant="warning">
        <Recycle className="size-3" /> Refrito
      </Badge>
    )
  if (origen === 'Formulario Web')
    return (
      <Badge variant="success">
        <Globe className="size-3" /> Web
      </Badge>
    )
  if (origen === 'Vendedor-App')
    return (
      <Badge variant="info">
        <Smartphone className="size-3" /> App
      </Badge>
    )
  return <span className="text-xs text-muted-foreground">—</span>
}

export default function ProspectosBackOfficePage() {
  const [prospectos, setProspectos] = useState<ProspectoBO[]>([])
  const [loading, setLoading] = useState(false)
  const [estadisticas, setEstadisticas] = useState<EstadisticasBO | null>(null)
  const [opciones, setOpciones] = useState<OpcionesFiltrosBO>({ estados: [] })

  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalProspectos, setTotalProspectos] = useState(0)
  const [itemsPerPage, setItemsPerPage] = useState(50)
  const [filtros, setFiltros] = useState<Filtros>(emptyFiltros)
  const [showFiltros, setShowFiltros] = useState(true)

  const [historialProspecto, setHistorialProspecto] = useState<ProspectoBO | null>(null)
  const [historial, setHistorial] = useState<HistorialItemBO[]>([])

  const [cotizacionesProspecto, setCotizacionesProspecto] = useState<ProspectoBO | null>(null)
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([])

  const [cambioEstadoProspecto, setCambioEstadoProspecto] = useState<ProspectoBO | null>(null)

  const [recontactarProspecto, setRecontactarProspecto] = useState<ProspectoBO | null>(null)

  const [whatsappOpen, setWhatsappOpen] = useState(false)
  const [whatsappProspecto, setWhatsappProspecto] = useState<ProspectoBO | null>(null)
  const [whatsappLoading, setWhatsappLoading] = useState(false)
  const [whatsappMensajes, setWhatsappMensajes] = useState<MensajeWhatsAppBO[]>([])

  const fetchProspectos = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        ...filtros,
      })
      const { data } = await api.get(`${API_URL}/backoffice/prospectos?${params}`)
      if (data.success) {
        setProspectos(data.data)
        setTotalPages(data.pagination.pages)
        setTotalProspectos(data.pagination.total)
      }
    } catch (error) {
      toast.error('No se pudieron cargar los prospectos')
    } finally {
      setLoading(false)
    }
  }

  const fetchOpciones = async () => {
    try {
      const { data } = await api.get(`${API_URL}/backoffice/prospectos/filtros`)
      if (data.success) setOpciones(data.data)
    } catch (error) {
      console.error('Error al cargar opciones de filtros:', error)
    }
  }

  // Las tarjetas siguen el rango Desde/Hasta de los filtros; sin rango, totales.
  const fetchEstadisticas = async () => {
    try {
      const params: Record<string, string> = {}
      if (filtros.fecha_desde) params.fecha_desde = filtros.fecha_desde
      if (filtros.fecha_hasta) params.fecha_hasta = filtros.fecha_hasta
      const { data } = await api.get(`${API_URL}/backoffice/prospectos/estadisticas`, { params })
      if (data.success) setEstadisticas(data.data)
    } catch (error) {
      console.error('Error al cargar estadísticas:', error)
    }
  }

  useEffect(() => {
    fetchOpciones()
  }, [])

  useEffect(() => {
    fetchEstadisticas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros.fecha_desde, filtros.fecha_hasta])

  useEffect(() => {
    fetchProspectos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, itemsPerPage])

  useEffect(() => {
    if (currentPage !== 1) setCurrentPage(1)
    else fetchProspectos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros])

  const handleFiltroChange = (campo: keyof Filtros, valor: string) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }))
  }

  const handleOpenHistorial = async (p: ProspectoBO) => {
    setHistorialProspecto(p)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/prospectos/${p.id}/historial`)
      setHistorial(data.success ? data.data ?? [] : [])
    } catch (error) {
      setHistorial([])
    }
  }

  const handleOpenCotizaciones = async (p: ProspectoBO) => {
    setCotizacionesProspecto(p)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/prospectos/${p.id}/cotizaciones`)
      setCotizaciones(data.success ? data.data ?? [] : [])
    } catch (error) {
      setCotizaciones([])
    }
  }

  const handleGuardarEstado = async (estado: string, notas: string) => {
    if (!cambioEstadoProspecto) return
    try {
      await api.put(`${API_URL}/backoffice/prospectos/${cambioEstadoProspecto.id}/estado`, { estado, notas })
      toast.success('Estado actualizado correctamente')
      setCambioEstadoProspecto(null)
      fetchProspectos()
    } catch (error: any) {
      toast.error('No se pudo actualizar el estado', { description: error.response?.data?.message })
    }
  }

  const handleConfirmarRecontacto = async (plantilla: string | null) => {
    if (!recontactarProspecto) return { success: false, message: 'Prospecto inválido' }
    try {
      const { data } = await api.post(`${API_URL}/backoffice/prospectos/${recontactarProspecto.id}/recontactar`, { plantilla })
      if (data.success) fetchProspectos()
      return { success: !!data.success, message: data.message }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Error al enviar el mensaje de recontacto',
      }
    }
  }

  const handleWhatsApp = async (p: ProspectoBO) => {
    setWhatsappProspecto(p)
    setWhatsappOpen(true)
    setWhatsappLoading(true)
    setWhatsappMensajes([])
    try {
      const telefono = p.numero_contacto
      if (!telefono) {
        toast.warning('El prospecto no tiene teléfono registrado')
        return
      }
      const { data } = await api.get(`${API_URL}/backoffice/prospectos/whatsapp/telefono/${encodeURIComponent(telefono)}`)
      const conversaciones = data?.data ?? []
      if (conversaciones.length > 0) {
        const respuestas = await Promise.all(
          conversaciones.map((c: any) => api.get(`${API_URL}/backoffice/prospectos/whatsapp/conversaciones/${c.id}/mensajes`)),
        )
        const todos = respuestas.flatMap((r) => r.data?.data ?? r.data ?? [])
        todos.sort((a: any, b: any) => new Date(a.fecha_envio).getTime() - new Date(b.fecha_envio).getTime())
        setWhatsappMensajes(todos)
      }
    } catch (error) {
      toast.error('Error al cargar conversaciones de WhatsApp')
    } finally {
      setWhatsappLoading(false)
    }
  }

  const handleExportar = async (formato: 'csv' | 'excel') => {
    try {
      const params = new URLSearchParams({ formato, ...filtros })
      const response = await api.get(`${API_URL}/backoffice/prospectos/exportar?${params}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.download = `prospectos_${new Date().toISOString().slice(0, 10)}.${formato}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success(`Archivo ${formato.toUpperCase()} descargado exitosamente`)
    } catch (error) {
      toast.error('Error al exportar datos')
    }
  }

  const pageWindow = () => {
    const maxVisible = 5
    const start = Math.max(1, currentPage - Math.floor(maxVisible / 2))
    const end = Math.min(totalPages, start + maxVisible - 1)
    const pages: number[] = []
    for (let p = start; p <= end; p++) pages.push(p)
    return pages
  }

  return (
    <div className="space-y-4">
      {estadisticas && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Card>
            <CardContent className="text-center">
              <Users className="mx-auto mb-1 size-5 text-primary" />
              <div className="text-xl font-bold text-primary">{estadisticas.total_prospectos.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">Total prospectos</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <Users className="mx-auto mb-1 size-5 text-emerald-600" />
              <div className="text-xl font-bold text-emerald-600">{estadisticas.prospectos_hoy.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">Hoy</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <Wallet className="mx-auto mb-1 size-5 text-amber-600" />
              <div className="text-xl font-bold text-amber-600">{estadisticas.con_cotizaciones.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">Con cotizaciones</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <Shield className="mx-auto mb-1 size-5 text-sky-600" />
              <div className="text-xl font-bold text-sky-600">{estadisticas.con_polizas.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">Con pólizas</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <Wallet className="mx-auto mb-1 size-5 text-emerald-600" />
              <div className="text-xl font-bold text-emerald-600">{estadisticas.ventas.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">Ventas</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <MessageCircle className="mx-auto mb-1 size-5 text-emerald-600" />
              <div className="text-xl font-bold text-emerald-600">{estadisticas.whatsapp_activo.toLocaleString('es-ES')}</div>
              <div className="text-xs text-muted-foreground">WhatsApp</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Filter className="size-4" /> Filtros
          </h3>
          <Button size="sm" variant="outline" onClick={() => setShowFiltros((v) => !v)}>
            {showFiltros ? 'Ocultar' : 'Mostrar'} filtros
          </Button>
        </CardHeader>
        {showFiltros && (
          <CardContent className="space-y-3 py-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-24">
                <label className="mb-1 block text-xs text-muted-foreground">ID</label>
                <Input type="number" min={1} placeholder="ID" value={filtros.id} onChange={(e) => handleFiltroChange('id', e.target.value)} />
              </div>
              <div className="w-56">
                <label className="mb-1 block text-xs text-muted-foreground">Buscar</label>
                <Input
                  placeholder="Nombre, email, teléfono..."
                  value={filtros.search}
                  onChange={(e) => handleFiltroChange('search', e.target.value)}
                />
              </div>
              <div className="w-56">
                <label className="mb-1 block text-xs text-muted-foreground">Estado</label>
                <NativeSelect value={filtros.estado} onChange={(e) => handleFiltroChange('estado', e.target.value)}>
                  <option value="">Todos</option>
                  {opciones.estados.map((e) => (
                    <option key={e.estado} value={e.estado}>
                      {e.estado} ({e.count})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button variant="outline" onClick={() => setFiltros(emptyFiltros)}>
                Limpiar
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" />}>
                  <Download /> Exportar
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleExportar('csv')}>Exportar CSV</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExportar('excel')}>Exportar Excel</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="w-40">
                <label className="mb-1 block text-xs text-muted-foreground">Desde</label>
                <Input type="date" value={filtros.fecha_desde} onChange={(e) => handleFiltroChange('fecha_desde', e.target.value)} />
              </div>
              <div className="w-40">
                <label className="mb-1 block text-xs text-muted-foreground">Hasta</label>
                <Input type="date" value={filtros.fecha_hasta} onChange={(e) => handleFiltroChange('fecha_hasta', e.target.value)} />
              </div>
              <div className="w-32">
                <label className="mb-1 block text-xs text-muted-foreground">Por página</label>
                <NativeSelect value={itemsPerPage} onChange={(e) => setItemsPerPage(parseInt(e.target.value, 10))}>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </NativeSelect>
              </div>
              <span className="pb-2 text-xs text-muted-foreground">
                Mostrando {prospectos.length} de {totalProspectos.toLocaleString('es-ES')} prospectos
              </span>
            </div>
          </CardContent>
        )}
      </Card>

      <Card className="gap-0 py-0">
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Prospecto</TableHead>
                <TableHead>Recontacto</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Registro</TableHead>
                <TableHead>Actividad</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    Cargando prospectos...
                  </TableCell>
                </TableRow>
              ) : prospectos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    No se encontraron prospectos con los filtros aplicados
                  </TableCell>
                </TableRow>
              ) : (
                prospectos.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-primary">#{p.id}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5 font-medium">
                        {p.nombre} {p.apellido}
                        <WhatsappVerificadoBadge verificado={p.whatsapp_verificado} />
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {p.edad ? `${p.edad} años` : ''}
                        {p.localidad ? ` • ${p.localidad}` : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button size="icon-sm" variant="ghost" title="Recontactar" onClick={() => setRecontactarProspecto(p)}>
                        <PhoneCall />
                      </Button>
                    </TableCell>
                    <TableCell>
                      <OrigenBadge origen={p.origen} />
                    </TableCell>
                    <TableCell>
                      <Badge variant={getEstadoVariant(p.estado)}>{p.estado}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatearFecha(p.fecha_hora_registro || p.fecha_registro)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {p.cotizaciones_count > 0 && (
                          <Badge variant="warning" title={`${p.cotizaciones_count} cotizaciones`}>
                            <Wallet className="size-3" /> {p.cotizaciones_count}
                          </Badge>
                        )}
                        {p.polizas_count > 0 && (
                          <Badge variant="success" title={`${p.polizas_count} pólizas`}>
                            <Shield className="size-3" /> {p.polizas_count}
                          </Badge>
                        )}
                        {p.acciones_count > 0 && (
                          <Badge variant="info" title={`${p.acciones_count} acciones`}>
                            <History className="size-3" /> {p.acciones_count}
                          </Badge>
                        )}
                      </div>
                      {p.ultima_accion && <div className="mt-0.5 text-xs text-muted-foreground">{p.ultima_accion}</div>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Ver historial" onClick={() => handleOpenHistorial(p)}>
                          <History />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver cotizaciones" onClick={() => handleOpenCotizaciones(p)}>
                          <Wallet />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="WhatsApp" onClick={() => handleWhatsApp(p)}>
                          <MessageCircle />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Cambiar estado" onClick={() => setCambioEstadoProspecto(p)}>
                          <SquarePen />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 border-t px-4 py-3">
              <Button size="icon-sm" variant="outline" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>
                <ChevronLeft />
              </Button>
              {pageWindow().map((p) => (
                <Button key={p} size="icon-sm" variant={p === currentPage ? 'default' : 'outline'} onClick={() => setCurrentPage(p)}>
                  {p}
                </Button>
              ))}
              <Button size="icon-sm" variant="outline" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)}>
                <ChevronRight />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <HistorialDialog
        open={!!historialProspecto}
        onOpenChange={(open) => !open && setHistorialProspecto(null)}
        prospecto={historialProspecto}
        historial={historial}
      />

      <CotizacionesDialog
        open={!!cotizacionesProspecto}
        onOpenChange={(open) => !open && setCotizacionesProspecto(null)}
        prospecto={cotizacionesProspecto}
        cotizaciones={cotizaciones}
      />

      <RecontactarDialog
        open={!!recontactarProspecto}
        onOpenChange={(open) => !open && setRecontactarProspecto(null)}
        persona={recontactarProspecto}
        prospectoId={recontactarProspecto?.id ?? null}
        onConfirmar={handleConfirmarRecontacto}
      />

      <CambioEstadoDialog
        open={!!cambioEstadoProspecto}
        onOpenChange={(open) => !open && setCambioEstadoProspecto(null)}
        prospecto={cambioEstadoProspecto}
        onSave={handleGuardarEstado}
      />

      <WhatsAppDialog
        open={whatsappOpen}
        onOpenChange={setWhatsappOpen}
        prospecto={whatsappProspecto}
        loading={whatsappLoading}
        mensajes={whatsappMensajes}
      />
    </div>
  )
}
