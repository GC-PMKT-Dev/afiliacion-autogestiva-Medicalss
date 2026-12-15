'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Clock, Eye, Hourglass, PhoneCall, RefreshCw, Trash2, TrendingUp, Users } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MotivoDialog } from '@/components/admin/motivo-dialog'
import { ProgressBar } from '@/components/backoffice/progress-bar'
import { RecontactarDialog } from '@/components/backoffice/recontactar-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { BorradorDetalleDialog } from './detalle-dialog'
import { PASO_LABEL, type Borrador, type BorradorDetalle, type BorradoresMetricas, type FiltrosBorradores } from './types'

const emptyFiltros: FiltrosBorradores = {
  buscar: '',
  paso: 'todos',
  tramo: 'todos',
  actividad: 'todos',
  desde: '',
  hasta: '',
  orden: 'recientes',
}

function MetricaCard({ icon: Icon, title, value, tone }: { icon: typeof Clock; title: string; value: string; tone: string }) {
  return (
    <Card className="rounded-xl">
      <CardContent className="flex items-center gap-3.5 py-1">
        <div className={`flex size-[38px] shrink-0 items-center justify-center rounded-[10px] ${tone}`}>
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

function formatFecha(fecha: string) {
  return new Date(fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

export default function BorradoresBackOfficePage() {
  const [borradores, setBorradores] = useState<Borrador[]>([])
  const [loading, setLoading] = useState(true)
  const [metricas, setMetricas] = useState<BorradoresMetricas | null>(null)
  const [filtros, setFiltros] = useState<FiltrosBorradores>(emptyFiltros)
  const [paginacion, setPaginacion] = useState({ current_page: 1, total: 0, total_pages: 0 })
  const [showFiltros, setShowFiltros] = useState(true)

  const [detalleOpen, setDetalleOpen] = useState(false)
  const [detalleLoading, setDetalleLoading] = useState(false)
  const [detalle, setDetalle] = useState<BorradorDetalle | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Borrador | null>(null)

  const [recontactarBorrador, setRecontactarBorrador] = useState<Borrador | null>(null)

  const fetchBorradores = async () => {
    try {
      setLoading(true)
      const filtrosLimpios = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== 'todos' && v !== ''))
      const params = new URLSearchParams({ page: String(paginacion.current_page), limit: '20', ...filtrosLimpios })
      const { data } = await api.get(`${API_URL}/backoffice/borradores?${params}`)
      setBorradores(data.data)
      setPaginacion((prev) => ({ ...prev, ...data.pagination }))
    } catch {
      toast.error('No se pudieron cargar las solicitudes en curso')
    } finally {
      setLoading(false)
    }
  }

  const fetchMetricas = async () => {
    try {
      const params = Object.fromEntries(Object.entries({ desde: filtros.desde, hasta: filtros.hasta }).filter(([, v]) => v))
      const { data } = await api.get(`${API_URL}/backoffice/borradores/metricas`, { params })
      if (data.success) setMetricas(data.data)
    } catch {
      // Las métricas son un complemento del listado: si fallan no bloquean la vista.
    }
  }

  useEffect(() => {
    fetchBorradores()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros, paginacion.current_page])

  useEffect(() => {
    fetchMetricas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros.desde, filtros.hasta])

  const handleFiltroChange = (campo: keyof FiltrosBorradores, valor: string) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }))
    setPaginacion((prev) => ({ ...prev, current_page: 1 }))
  }

  const handleVerDetalle = async (borrador: Borrador) => {
    setDetalleOpen(true)
    setDetalleLoading(true)
    setDetalle(null)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/borradores/${borrador.id}`)
      if (data.success) setDetalle(data.data)
    } catch {
      toast.error('No se pudo cargar el detalle de la solicitud')
      setDetalleOpen(false)
    } finally {
      setDetalleLoading(false)
    }
  }

  const handleConfirmarRecontacto = async (plantilla: string | null) => {
    if (!recontactarBorrador?.prospecto_id) return { success: false, message: 'Esta solicitud no tiene un prospecto asociado' }
    try {
      const { data } = await api.post(`${API_URL}/backoffice/prospectos/${recontactarBorrador.prospecto_id}/recontactar`, { plantilla })
      return { success: !!data.success, message: data.message }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Error al enviar el mensaje de recontacto',
      }
    }
  }

  const handleDescartar = async (motivo: string) => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/backoffice/borradores/${deleteTarget.id}`, { data: { motivo } })
      toast.success('La solicitud en curso fue descartada')
      fetchBorradores()
      fetchMetricas()
    } catch (error: any) {
      toast.error('No se pudo descartar', { description: error.response?.data?.message })
    }
  }

  return (
    <div className="space-y-4">
      {metricas && (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <MetricaCard icon={Users} title="Solicitudes en curso" value={String(metricas.activos)} tone="bg-info/12 text-info dark:bg-info/20" />
          <MetricaCard
            icon={TrendingUp}
            title="Avance promedio"
            value={`${metricas.progreso_promedio}%`}
            tone="bg-success/12 text-success dark:bg-success/20"
          />
          <MetricaCard
            icon={Clock}
            title={`Inactivas (+${metricas.dias_inactividad}d)`}
            value={String(metricas.inactivos)}
            tone="bg-warning/15 text-warning-foreground dark:bg-warning/20 dark:text-warning"
          />
          <MetricaCard
            icon={Hourglass}
            title="Tasa de finalización"
            value={metricas.tasa_finalizacion !== null ? `${metricas.tasa_finalizacion}%` : '—'}
            tone="bg-chart-5/12 text-chart-5 dark:bg-chart-5/20"
          />
        </div>
      )}

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="text-sm font-semibold">Filtros — Solicitudes en curso</h3>
          <Button size="sm" variant="outline" onClick={() => setShowFiltros((v) => !v)}>
            {showFiltros ? 'Ocultar' : 'Mostrar'}
          </Button>
        </CardHeader>
        {showFiltros && (
          <CardContent className="space-y-3 py-4">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <Field>
                <FieldLabel>Paso actual</FieldLabel>
                <NativeSelect value={filtros.paso} onChange={(e) => handleFiltroChange('paso', e.target.value)}>
                  <option value="todos">Todos</option>
                  {Object.entries(PASO_LABEL).map(([paso, label]) => (
                    <option key={paso} value={paso}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Avance</FieldLabel>
                <NativeSelect value={filtros.tramo} onChange={(e) => handleFiltroChange('tramo', e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="0-24">0% - 24%</option>
                  <option value="25-49">25% - 49%</option>
                  <option value="50-74">50% - 74%</option>
                  <option value="75-99">75% - 99%</option>
                  <option value="100">Completo (100%)</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Actividad</FieldLabel>
                <NativeSelect value={filtros.actividad} onChange={(e) => handleFiltroChange('actividad', e.target.value)}>
                  <option value="todos">Todas</option>
                  <option value="hoy">Actualizadas hoy</option>
                  <option value="semana">Últimos 7 días</option>
                  <option value="inactivos">Inactivas (+7 días)</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Ordenar por</FieldLabel>
                <NativeSelect value={filtros.orden} onChange={(e) => handleFiltroChange('orden', e.target.value)}>
                  <option value="recientes">Más recientes</option>
                  <option value="antiguos">Más antiguos</option>
                  <option value="progreso_desc">Mayor avance</option>
                  <option value="progreso_asc">Menor avance</option>
                  <option value="creados">Recién iniciadas</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Búsqueda</FieldLabel>
                <Input placeholder="Nombre, DNI, teléfono..." value={filtros.buscar} onChange={(e) => handleFiltroChange('buscar', e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field>
                <FieldLabel>Desde</FieldLabel>
                <Input type="date" value={filtros.desde} onChange={(e) => handleFiltroChange('desde', e.target.value)} />
              </Field>
              <Field>
                <FieldLabel>Hasta</FieldLabel>
                <Input type="date" value={filtros.hasta} onChange={(e) => handleFiltroChange('hasta', e.target.value)} />
              </Field>
            </div>
            <Button variant="outline" onClick={() => setFiltros(emptyFiltros)}>
              Limpiar filtros
            </Button>
          </CardContent>
        )}
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="text-sm font-semibold">Solicitudes de autogestión sin finalizar ({paginacion.total})</h3>
          <Button size="sm" variant="outline" onClick={fetchBorradores} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
          </Button>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Avance</TableHead>
                <TableHead>Paso</TableHead>
                <TableHead>Docs.</TableHead>
                <TableHead>Última actividad</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Cargando solicitudes en curso...
                  </TableCell>
                </TableRow>
              ) : borradores.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No hay solicitudes en curso con los filtros aplicados.
                  </TableCell>
                </TableRow>
              ) : (
                borradores.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="font-medium">
                        {b.cliente.nombre} {b.cliente.apellido}
                      </div>
                      <div className="text-xs text-muted-foreground">{b.cliente.telefono || b.cliente.correo}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{b.plan_nombre ?? '—'}</div>
                      {b.total_final != null && <div className="text-xs text-muted-foreground">${b.total_final.toLocaleString('es-AR')}</div>}
                    </TableCell>
                    <TableCell className="min-w-40">
                      <ProgressBar value={b.progreso} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{b.paso ? PASO_LABEL[b.paso] : '—'}</Badge>
                    </TableCell>
                    <TableCell>{b.documentos}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatFecha(b.updated_at)}
                      {b.dias_inactivo >= 7 && (
                        <Badge variant="warning" className="ml-1.5">
                          Inactiva
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title={b.prospecto_id ? 'Recontactar' : 'Sin prospecto asociado'}
                          disabled={!b.prospecto_id}
                          onClick={() => setRecontactarBorrador(b)}
                        >
                          <PhoneCall />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver detalle" onClick={() => handleVerDetalle(b)}>
                          <Eye />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Descartar solicitud" className="text-destructive" onClick={() => setDeleteTarget(b)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
        {paginacion.total_pages > 1 && (
          <div className="flex items-center justify-center gap-3 border-t px-4 py-3">
            <Button
              size="sm"
              variant="outline"
              disabled={paginacion.current_page === 1}
              onClick={() => setPaginacion((prev) => ({ ...prev, current_page: prev.current_page - 1 }))}
            >
              Anterior
            </Button>
            <span className="text-xs text-muted-foreground">
              Página {paginacion.current_page} de {paginacion.total_pages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={paginacion.current_page === paginacion.total_pages}
              onClick={() => setPaginacion((prev) => ({ ...prev, current_page: prev.current_page + 1 }))}
            >
              Siguiente
            </Button>
          </div>
        )}
      </Card>

      <BorradorDetalleDialog open={detalleOpen} onOpenChange={setDetalleOpen} loading={detalleLoading} borrador={detalle} />

      <RecontactarDialog
        open={!!recontactarBorrador}
        onOpenChange={(open) => !open && setRecontactarBorrador(null)}
        persona={recontactarBorrador?.cliente ?? null}
        prospectoId={recontactarBorrador?.prospecto_id ?? null}
        onConfirmar={handleConfirmarRecontacto}
      />

      <MotivoDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Descartar solicitud en curso?"
        description={
          deleteTarget && (
            <>
              Vas a descartar la solicitud de {deleteTarget.cliente.nombre} {deleteTarget.cliente.apellido}. El cliente podrá volver a empezarla desde cero.
            </>
          )
        }
        confirmLabel="Descartar"
        onConfirm={handleDescartar}
      />
    </div>
  )
}
