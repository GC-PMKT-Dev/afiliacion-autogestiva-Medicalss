'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, File, RotateCcw, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Field, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MotivoDialog } from '@/components/admin/motivo-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { DocumentosDialog } from './documentos-dialog'
import { DocumentPreviewDialog } from './document-preview-dialog'
import type { Documento, DocumentosData, FiltrosPolizas, OpcionesFiltro, Poliza } from './types'

const emptyFiltros: FiltrosPolizas = {
  estado: 'todos',
  vendedor_id: 'todos',
  supervisor_id: 'todos',
  plan: 'todos',
  desde: '',
  hasta: '',
  buscar: '',
  incluir_eliminadas: false,
}

const ESTADO_LABELS: Record<string, { label: string; variant: 'info' | 'warning' | 'default' | 'success' | 'secondary' | 'destructive' }> = {
  asesor: { label: 'Asesor', variant: 'info' },
  supervisor: { label: 'Supervisor', variant: 'warning' },
  back_office: { label: 'Back Office', variant: 'default' },
  venta_cerrada: { label: 'Venta Cerrada', variant: 'success' },
  pendiente_revision: { label: 'Asesor', variant: 'info' },
  cerrada: { label: 'Venta Cerrada', variant: 'success' },
  borrador: { label: 'Borrador', variant: 'secondary' },
  en_revision: { label: 'En Revisión', variant: 'info' },
  activa: { label: 'Activa', variant: 'success' },
  rechazada: { label: 'Rechazada', variant: 'destructive' },
  cancelada: { label: 'Cancelada', variant: 'secondary' },
}

function estadoBadge(estado: string) {
  return ESTADO_LABELS[estado] ?? { label: estado, variant: 'secondary' as const }
}

export default function PolizasAdminPage() {
  const [polizas, setPolizas] = useState<Poliza[]>([])
  const [loading, setLoading] = useState(false)
  const [filtros, setFiltros] = useState<FiltrosPolizas>(emptyFiltros)
  const [opcionesFiltro, setOpcionesFiltro] = useState<OpcionesFiltro>({ vendedores: [], supervisores: [], planes: [], estados: [] })

  const [documentosOpen, setDocumentosOpen] = useState(false)
  const [documentosLoading, setDocumentosLoading] = useState(false)
  const [documentosData, setDocumentosData] = useState<DocumentosData>({})
  const [polizaSeleccionada, setPolizaSeleccionada] = useState<Poliza | null>(null)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewMime, setPreviewMime] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Poliza | null>(null)

  const fetchPolizas = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ page: '1', limit: '20', ...(filtros as any) })
      const { data } = await api.get(`${API_URL}/admin/polizas?${params}`)
      setPolizas(data.data)
    } catch (error) {
      toast.error('No se pudieron cargar las pólizas')
    } finally {
      setLoading(false)
    }
  }

  const fetchFiltrosAvanzados = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/polizas/filtros`)
      setOpcionesFiltro(data.data)
    } catch (error) {
      console.error('Error cargando filtros:', error)
    }
  }

  useEffect(() => {
    fetchPolizas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros])

  useEffect(() => {
    fetchFiltrosAvanzados()
  }, [])

  const handleVerDocumentos = async (poliza: Poliza) => {
    setPolizaSeleccionada(poliza)
    setDocumentosOpen(true)
    setDocumentosLoading(true)
    try {
      const { data } = await api.get(`${API_URL}/admin/polizas/${poliza.id}/documentos`)
      setDocumentosData(data)
    } catch (error) {
      toast.error('No se pudieron cargar los documentos')
    } finally {
      setDocumentosLoading(false)
    }
  }

  const handleDescargarDocumento = async (documento: Documento) => {
    try {
      const response = await api.get(`${API_URL}/admin/documentos/${documento.id}/download`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', documento.nombre_original)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error('No se pudo descargar el documento')
    }
  }

  const handlePreviewDocumento = async (documento: Documento) => {
    if (!documento.tipo_mime.startsWith('image/') && documento.tipo_mime !== 'application/pdf') {
      toast.info('Este tipo de archivo no se puede previsualizar')
      return
    }
    try {
      const response = await api.get(`${API_URL}/admin/documentos/${documento.id}/preview`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      setPreviewUrl(url)
      setPreviewMime(documento.tipo_mime)
      setPreviewOpen(true)
    } catch (error) {
      toast.error('No se pudo previsualizar el documento')
    }
  }

  const handleEliminarDocumento = async (documento: Documento, motivo: string) => {
    try {
      await api.delete(`${API_URL}/admin/documentos/${documento.id}`, { data: { motivo_eliminacion: motivo } })
      toast.success('El documento ha sido eliminado correctamente.')
      if (polizaSeleccionada) handleVerDocumentos(polizaSeleccionada)
    } catch (error) {
      toast.error('No se pudo eliminar el documento')
    }
  }

  const handleEliminarPoliza = async (motivo: string) => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/admin/polizas/${deleteTarget.id}`, { data: { motivo_eliminacion: motivo } })
      toast.success('La póliza ha sido eliminada correctamente.')
      fetchPolizas()
    } catch (error) {
      toast.error('No se pudo eliminar la póliza')
    }
  }

  const restaurarPoliza = async (polizaId: number) => {
    try {
      await api.patch(`${API_URL}/admin/polizas/${polizaId}/restaurar`, {})
      toast.success('La póliza ha sido restaurada correctamente.')
      fetchPolizas()
    } catch (error) {
      toast.error('No se pudo restaurar la póliza')
    }
  }

  return (
    <div className="space-y-4">
      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <h3 className="text-sm font-semibold">Filtros avanzados de admin</h3>
        </CardHeader>
        <CardContent className="space-y-3 py-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field>
              <FieldLabel>Estado</FieldLabel>
              <NativeSelect value={filtros.estado} onChange={(e) => setFiltros((f) => ({ ...f, estado: e.target.value }))}>
                <option value="todos">Todos los estados</option>
                {opcionesFiltro.estados.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Vendedor</FieldLabel>
              <NativeSelect value={filtros.vendedor_id} onChange={(e) => setFiltros((f) => ({ ...f, vendedor_id: e.target.value }))}>
                <option value="todos">Todos los vendedores</option>
                {opcionesFiltro.vendedores.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.first_name} {v.last_name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Supervisor</FieldLabel>
              <NativeSelect value={filtros.supervisor_id} onChange={(e) => setFiltros((f) => ({ ...f, supervisor_id: e.target.value }))}>
                <option value="todos">Todos los supervisores</option>
                {opcionesFiltro.supervisores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Plan</FieldLabel>
              <NativeSelect value={filtros.plan} onChange={(e) => setFiltros((f) => ({ ...f, plan: e.target.value }))}>
                <option value="todos">Todos los planes</option>
                {opcionesFiltro.planes.map((p) => (
                  <option key={p.id} value={p.nombre}>
                    {p.nombre}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Incluir eliminadas</FieldLabel>
              <div className="flex h-8 items-center">
                <Switch
                  checked={filtros.incluir_eliminadas}
                  onCheckedChange={(checked: boolean) => setFiltros((f) => ({ ...f, incluir_eliminadas: checked }))}
                />
              </div>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field className="sm:col-span-1">
              <FieldLabel>Buscar</FieldLabel>
              <Input
                placeholder="Póliza, cliente, vendedor..."
                value={filtros.buscar}
                onChange={(e) => setFiltros((f) => ({ ...f, buscar: e.target.value }))}
              />
            </Field>
            <Field>
              <FieldLabel>Desde</FieldLabel>
              <Input type="date" value={filtros.desde} onChange={(e) => setFiltros((f) => ({ ...f, desde: e.target.value }))} />
            </Field>
            <Field>
              <FieldLabel>Hasta</FieldLabel>
              <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros((f) => ({ ...f, hasta: e.target.value }))} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <h3 className="text-sm font-semibold">Pólizas - Vista de administrador</h3>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Vendedor</TableHead>
                <TableHead>Supervisor</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Docs</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                    Cargando pólizas...
                  </TableCell>
                </TableRow>
              ) : polizas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                    No hay pólizas que coincidan con los filtros.
                  </TableCell>
                </TableRow>
              ) : (
                polizas.map((poliza) => {
                  const badge = estadoBadge(poliza.estado)
                  return (
                    <TableRow key={poliza.id} className={poliza.deleted_at ? 'bg-destructive/5' : ''}>
                      <TableCell>
                        {poliza.numero_poliza}
                        {poliza.deleted_at && (
                          <Badge variant="destructive" className="ml-1">
                            Eliminada
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          {poliza.prospecto_nombre} {poliza.prospecto_apellido}
                        </div>
                        <div className="text-xs text-muted-foreground">{poliza.prospecto_email}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell>
                        {poliza.vendedor?.nombre} {poliza.vendedor?.apellido}
                      </TableCell>
                      <TableCell>
                        {poliza.supervisor ? `${poliza.supervisor.nombre} ${poliza.supervisor.apellido}` : 'Sin revisar'}
                      </TableCell>
                      <TableCell>{poliza.plan_nombre}</TableCell>
                      <TableCell>
                        <Badge variant={poliza.total_documentos > 0 ? 'success' : 'secondary'}>{poliza.total_documentos ?? 0}</Badge>
                      </TableCell>
                      <TableCell>${poliza.total_final?.toLocaleString()}</TableCell>
                      <TableCell>{new Date(poliza.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" title="Ver documentos" onClick={() => handleVerDocumentos(poliza)}>
                            <File />
                          </Button>
                          {poliza.deleted_at ? (
                            <Button size="icon-sm" variant="ghost" title="Restaurar" onClick={() => restaurarPoliza(poliza.id)}>
                              <RotateCcw />
                            </Button>
                          ) : (
                            <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => setDeleteTarget(poliza)}>
                              <Trash2 />
                            </Button>
                          )}
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title="Descargar PDF"
                            onClick={() =>
                              window.open(
                                poliza.pdf_hash ? `${API_URL}/polizas/pdf/${poliza.pdf_hash}` : poliza.urls?.pdf ?? '#',
                                '_blank',
                              )
                            }
                          >
                            <Download />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DocumentosDialog
        open={documentosOpen}
        onOpenChange={setDocumentosOpen}
        loading={documentosLoading}
        data={documentosData}
        onDescargar={handleDescargarDocumento}
        onPreview={handlePreviewDocumento}
        onEliminar={handleEliminarDocumento}
      />

      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={(open) => {
          setPreviewOpen(open)
          if (!open && previewUrl) {
            window.URL.revokeObjectURL(previewUrl)
            setPreviewUrl(null)
          }
        }}
        url={previewUrl}
        mime={previewMime}
        name="Documento de póliza"
      />

      <MotivoDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar póliza?"
        description={deleteTarget && <>Vas a eliminar la póliza {deleteTarget.numero_poliza}.</>}
        onConfirm={handleEliminarPoliza}
      />
    </div>
  )
}
