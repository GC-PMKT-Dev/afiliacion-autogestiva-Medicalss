'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Filter,
  MessageCircle,
  RefreshCw,
  Repeat,
  Search,
  SquarePen,
  Trash2,
  UserRoundCog,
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
import { estadosDisponibles, formatearFecha, getEstadoVariant, getFechaPrincipal } from './helpers'
import { ProspectoDetailDialog } from './prospecto-detail-dialog'
import { ReasignarDialog, CambioEstadoDialog } from './reasignar-estado-dialogs'
import { WhatsappVerificadoBadge } from '@/components/prospectos/whatsapp-verificado-badge'
import { EliminarProspectoDialog } from './eliminar-prospecto-dialog'
import { WhatsAppDialog } from './whatsapp-dialog'
import type { Cotizacion, HistorialEvento, MensajeWhatsApp, Prospecto, VendedorSimple } from './types'

const ITEMS_PER_PAGE = 20

type ModalTipo = 'detalle' | 'historial' | 'cotizacion'

interface Filtros {
  vendedor: string
  estado: string
  nombre: string
  apellido: string
  telefono: string
}

const emptyFiltros: Filtros = { vendedor: '', estado: '', nombre: '', apellido: '', telefono: '' }

export default function ProspectosAdminPage() {
  const [prospectos, setProspectos] = useState<Prospecto[]>([])
  const [loading, setLoading] = useState(true)
  const [vendedoresDisponibles, setVendedoresDisponibles] = useState<VendedorSimple[]>([])
  const [filtros, setFiltros] = useState<Filtros>(emptyFiltros)
  const [showFiltros, setShowFiltros] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)

  const [detailOpen, setDetailOpen] = useState(false)
  const [modalTipo, setModalTipo] = useState<ModalTipo>('detalle')
  const [prospectoSeleccionado, setProspectoSeleccionado] = useState<Prospecto | null>(null)
  const [historial, setHistorial] = useState<HistorialEvento[]>([])
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([])

  const [reasignarProspecto, setReasignarProspecto] = useState<Prospecto | null>(null)
  const [cambioEstadoProspecto, setCambioEstadoProspecto] = useState<Prospecto | null>(null)
  const [eliminarProspecto, setEliminarProspecto] = useState<Prospecto | null>(null)

  const [whatsappOpen, setWhatsappOpen] = useState(false)
  const [whatsappProspecto, setWhatsappProspecto] = useState<Prospecto | null>(null)
  const [whatsappLoading, setWhatsappLoading] = useState(false)
  const [whatsappMensajes, setWhatsappMensajes] = useState<MensajeWhatsApp[]>([])
  const [whatsappSinConversaciones, setWhatsappSinConversaciones] = useState(false)

  const fetchProspectos = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/prospectos/all`)
      setProspectos(data)
    } catch (error) {
      toast.error('No se pudieron cargar los prospectos')
    } finally {
      setLoading(false)
    }
  }

  const fetchVendedoresDisponibles = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores`)
      setVendedoresDisponibles(data)
    } catch (error) {
      console.error('Error al obtener vendedores:', error)
    }
  }

  useEffect(() => {
    fetchProspectos()
    fetchVendedoresDisponibles()
    const interval = setInterval(fetchProspectos, 30000)
    return () => clearInterval(interval)
  }, [])

  const prospectosConVendedor = useMemo(
    () =>
      prospectos.map((p) => ({
        ...p,
        vendedor:
          p.vendedor_nombre && p.vendedor_apellido
            ? `${p.vendedor_nombre} ${p.vendedor_apellido}`
            : p.vendedor_nombre || p.vendedor_apellido || 'Sin asignar',
      })),
    [prospectos],
  )

  const prospectosFiltrados = useMemo(
    () =>
      prospectosConVendedor.filter(
        (p) =>
          (filtros.vendedor === '' || p.vendedor.toLowerCase().includes(filtros.vendedor.toLowerCase())) &&
          (filtros.nombre === '' || p.nombre.toLowerCase().includes(filtros.nombre.toLowerCase())) &&
          (filtros.apellido === '' || p.apellido.toLowerCase().includes(filtros.apellido.toLowerCase())) &&
          (filtros.estado === '' || p.estado === filtros.estado) &&
          (filtros.telefono === '' || (p.telefono && p.telefono.includes(filtros.telefono))),
      ),
    [prospectosConVendedor, filtros],
  )

  const totalItems = prospectosFiltrados.length
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE))
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalItems)
  const prospectosPagina = prospectosFiltrados.slice(startIndex, endIndex)

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [totalPages, currentPage])

  const handleFiltroChange = (field: keyof Filtros, value: string) => {
    setFiltros((prev) => ({ ...prev, [field]: value }))
    setCurrentPage(1)
  }

  const handleOpenModal = (p: Prospecto) => {
    setProspectoSeleccionado(p)
    setModalTipo('detalle')
    setDetailOpen(true)
  }

  const handleOpenHistorial = async (p: Prospecto) => {
    setProspectoSeleccionado(p)
    setModalTipo('historial')
    setDetailOpen(true)
    try {
      const { data } = await api.get(`${API_URL}/admin/prospectos/${p.id}/historial`)
      setHistorial(data)
    } catch (error) {
      setHistorial([])
    }
  }

  const handleOpenCotizacion = async (p: Prospecto) => {
    setProspectoSeleccionado(p)
    setModalTipo('cotizacion')
    setDetailOpen(true)
    try {
      const { data } = await api.get(`${API_URL}/admin/prospectos/${p.id}/cotizaciones`)
      if (Array.isArray(data) && data.length > 0 && data[0].plan_nombre) {
        setCotizaciones(data)
      } else {
        const agrupadas = data.reduce((acc: Record<number, Cotizacion>, c: any) => {
          const planId = c.plan_id
          if (!acc[planId]) {
            acc[planId] = {
              id: c.id,
              plan_nombre: c.plan_nombre,
              tipo_afiliacion_nombre: c.tipo_afiliacion_nombre,
              total_bruto: c.total_bruto,
              total_descuento_aporte: c.total_descuento_aporte || 0,
              total_descuento_promocion: c.total_descuento_promocion || 0,
              total_final: c.total_final,
              anio: c.anio || new Date().getFullYear(),
              fecha: c.fecha || new Date().toISOString(),
              detalles: [],
            }
          }
          acc[planId].detalles.push({
            id: c.id,
            persona: c.persona,
            vinculo: c.vinculo,
            edad: c.edad,
            tipo_afiliacion_id: c.tipo_afiliacion_id,
            tipo_afiliacion: c.tipo_afiliacion_nombre,
            precio_base: c.precio_base,
            descuento_aporte: c.descuento_aporte,
            promocion_aplicada: c.promocion_aplicada,
            descuento_promocion: c.descuento_promocion,
            precio_final: c.precio_final,
          })
          return acc
        }, {})
        setCotizaciones(Object.values(agrupadas))
      }
    } catch (error) {
      setCotizaciones([])
    }
  }

  const handleRecalcularCotizacion = async (cotizacion: Cotizacion) => {
    try {
      const { data } = await api.post(`${API_URL}/cotizaciones/${cotizacion.id}/recalcular`, {})
      if (data.success) {
        toast.success('Cotización actualizada', {
          description: `Total final: ${new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(data.data.nuevos_totales.total_final)}`,
        })
        if (prospectoSeleccionado) await handleOpenCotizacion(prospectoSeleccionado)
      } else {
        toast.error(data.message ?? 'No se pudo recalcular la cotización')
      }
    } catch (error: any) {
      toast.error('Error al recalcular la cotización', { description: error.response?.data?.message })
    }
  }

  const handleReasignar = async (vendedorId: string) => {
    if (!reasignarProspecto) return
    try {
      await api.put(`${API_URL}/admin/prospectos/${reasignarProspecto.id}/reasignar`, { nuevo_vendedor_id: vendedorId })
      toast.success('Prospecto reasignado correctamente')
      setReasignarProspecto(null)
      fetchProspectos()
    } catch (error) {
      toast.error('No se pudo reasignar el prospecto')
    }
  }

  const handleGuardarEstado = async (estado: string, notas: string) => {
    if (!cambioEstadoProspecto) return
    try {
      await api.patch(`${API_URL}/admin/prospectos/${cambioEstadoProspecto.id}/estado`, { estado, notas })
      toast.success('Estado actualizado correctamente')
      setCambioEstadoProspecto(null)
      fetchProspectos()
    } catch (error) {
      toast.error('No se pudo actualizar el estado del prospecto')
    }
  }

  // Borrado completo (testing): el backend exige confirmar el ID.
  const handleEliminar = async (p: Prospecto) => {
    try {
      await api.delete(`${API_URL}/admin/prospectos/${p.id}`, { data: { confirmar: String(p.id) } })
      toast.success(`Prospecto #${p.id} eliminado`, { description: 'El teléfono quedó libre para volver a probar.' })
      setEliminarProspecto(null)
      fetchProspectos()
    } catch (error: any) {
      toast.error('No se pudo eliminar el prospecto', { description: error.response?.data?.message })
    }
  }

  const handleEnviarWhatsApp = async (p: Prospecto) => {
    setWhatsappProspecto(p)
    setWhatsappOpen(true)
    setWhatsappLoading(true)
    setWhatsappMensajes([])
    setWhatsappSinConversaciones(false)
    try {
      const { data } = await api.get(`${API_URL}/admin/whatsapp/conversaciones/${p.telefono}`)
      const conversaciones = data.data ?? data
      setWhatsappSinConversaciones(!conversaciones || conversaciones.length === 0)
      if (conversaciones?.length > 0) {
        const respuestas = await Promise.all(
          conversaciones.map((c: any) => api.get(`${API_URL}/admin/whatsapp/conversacion/${c.id}/mensajes`)),
        )
        const todos = respuestas.flatMap((r) => r.data.data ?? r.data)
        todos.sort((a: any, b: any) => new Date(a.fecha_envio).getTime() - new Date(b.fecha_envio).getTime())
        setWhatsappMensajes(todos)
      }
    } catch (error: any) {
      toast.error('No se pudieron cargar las conversaciones de WhatsApp', {
        description: error.response?.data?.message,
      })
    } finally {
      setWhatsappLoading(false)
    }
  }

  const stats = {
    total: prospectos.length,
    ventas: prospectos.filter((p) => p.estado === 'Venta').length,
    calificadoPoliza: prospectos.filter((p) => p.estado === 'Calificado Cotización').length,
    primerContacto: prospectos.filter((p) => p.estado === '1º Contacto').length,
    calificadoPago: prospectos.filter((p) => p.estado === 'Calificado Pago').length,
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-semibold text-primary">
              <Users className="size-4" /> Prospectos - Vista admin
            </h2>
            <p className="text-sm text-muted-foreground">Gestión completa de todos los prospectos del sistema</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="text-center">
              <div className="text-lg font-bold text-primary">{stats.total}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-emerald-600">{stats.ventas}</div>
              <div className="text-xs text-muted-foreground">Ventas</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-sky-600">{stats.calificadoPoliza}</div>
              <div className="text-xs text-muted-foreground">Calificado póliza</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-amber-600">{stats.primerContacto}</div>
              <div className="text-xs text-muted-foreground">1º contacto</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-muted-foreground">{stats.calificadoPago}</div>
              <div className="text-xs text-muted-foreground">Calificado pago</div>
            </div>
          </div>
        </CardContent>
      </Card>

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
          <CardContent className="flex flex-wrap items-end gap-3 py-4">
            <Input placeholder="Vendedor..." value={filtros.vendedor} onChange={(e) => handleFiltroChange('vendedor', e.target.value)} className="w-40" />
            <Input placeholder="Nombre..." value={filtros.nombre} onChange={(e) => handleFiltroChange('nombre', e.target.value)} className="w-40" />
            <Input placeholder="Apellido..." value={filtros.apellido} onChange={(e) => handleFiltroChange('apellido', e.target.value)} className="w-40" />
            <Input placeholder="Teléfono..." value={filtros.telefono} onChange={(e) => handleFiltroChange('telefono', e.target.value)} className="w-40" />
            <NativeSelect value={filtros.estado} onChange={(e) => handleFiltroChange('estado', e.target.value)} className="w-56">
              <option value="">Todos los estados</option>
              {estadosDisponibles.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </NativeSelect>
            <Button variant="outline" onClick={() => setFiltros(emptyFiltros)}>
              Limpiar
            </Button>
          </CardContent>
        )}
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Users className="size-4 text-primary" /> Lista de prospectos ({prospectosFiltrados.length})
          </h3>
          <Button size="sm" variant="outline" onClick={fetchProspectos}>
            <Search /> Actualizar
          </Button>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prospecto</TableHead>
                <TableHead>Vendedor</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Edad</TableHead>
                <TableHead>Reciclado</TableHead>
                <TableHead>Fecha</TableHead>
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
              ) : prospectosPagina.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    {prospectos.length === 0 ? 'No hay prospectos registrados en el sistema.' : 'No hay prospectos que coincidan con los filtros aplicados.'}
                  </TableCell>
                </TableRow>
              ) : (
                prospectosPagina.map((prospecto) => (
                  <TableRow key={prospecto.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5 font-medium">
                        {prospecto.nombre} {prospecto.apellido}
                        <WhatsappVerificadoBadge verificado={prospecto.whatsapp_verificado} />
                      </div>
                      <div className="text-xs text-muted-foreground">ID: {prospecto.id}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={prospecto.vendedor_id ? 'success' : 'warning'}>{prospecto.vendedor}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{prospecto.telefono ?? 'No disponible'}</div>
                      <div className="text-muted-foreground">{prospecto.email}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getEstadoVariant(prospecto.estado)}>{prospecto.estado || 'Sin asignar'}</Badge>
                    </TableCell>
                    <TableCell>{prospecto.edad ?? 'N/A'}</TableCell>
                    <TableCell>
                      {prospecto.es_reciclado ? (
                        <Badge variant="info">
                          <Repeat className="size-3" /> Refrito
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatearFecha(getFechaPrincipal(prospecto))}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => handleOpenModal(prospecto)}>
                          <Eye />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver historial" onClick={() => handleOpenHistorial(prospecto)}>
                          <FileText />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver cotizaciones" onClick={() => handleOpenCotizacion(prospecto)}>
                          <Wallet />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="WhatsApp" onClick={() => handleEnviarWhatsApp(prospecto)}>
                          <MessageCircle />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" title="Más acciones" />}>
                            <UserRoundCog />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setCambioEstadoProspecto(prospecto)}>
                              <SquarePen /> Cambiar estado
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setReasignarProspecto(prospecto)}>
                              <RefreshCw /> Reasignar vendedor
                            </DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onClick={() => setEliminarProspecto(prospecto)}>
                              <Trash2 /> Eliminar prospecto
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {totalItems > 0 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
              <span className="text-xs text-muted-foreground">
                Mostrando {totalItems === 0 ? 0 : startIndex + 1}–{endIndex} de {totalItems}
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
          )}
        </CardContent>
      </Card>

      <ProspectoDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        tipo={modalTipo}
        prospecto={prospectoSeleccionado}
        historial={historial}
        cotizaciones={cotizaciones}
        onRecalcular={handleRecalcularCotizacion}
      />

      <ReasignarDialog
        open={!!reasignarProspecto}
        onOpenChange={(open) => !open && setReasignarProspecto(null)}
        prospecto={reasignarProspecto}
        vendedores={vendedoresDisponibles}
        onReasignar={handleReasignar}
      />

      <EliminarProspectoDialog
        open={!!eliminarProspecto}
        onOpenChange={(open) => !open && setEliminarProspecto(null)}
        prospecto={eliminarProspecto}
        onConfirm={handleEliminar}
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
        sinConversaciones={whatsappSinConversaciones}
      />
    </div>
  )
}
