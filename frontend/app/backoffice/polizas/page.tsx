'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowLeftRight,
  Download,
  FileCheck2,
  FileText,
  FileUp,
  FileX2,
  Hash,
  History,
  Landmark,
  Hourglass,
  LayoutGrid,
  List,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MotivoDialog } from '@/components/admin/motivo-dialog'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { BadgeEstadoFirma } from '@/components/backoffice/badge-estado-firma'
import { useNotificacionesFirmaPolizas } from '@/hooks/use-notificaciones-firma-polizas'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { estadoBadgeInfo } from './estado-badge'
import { DocumentosDialog } from './documentos-dialog'
import { CambiarEstadoDialog } from './cambiar-estado-dialog'
import { ConversacionesDialog } from './conversaciones-dialog'
import { HistorialDialog } from './historial-dialog'
import { EnviarFirmaDialog, type EnviarFirmaValores } from './enviar-firma-dialog'
import { CargarFirmadaDialog } from './cargar-firmada-dialog'
import { SubirDocumentosDialog } from './subir-documentos-dialog'
import { ActualizarDocumentoDialog } from './actualizar-documento-dialog'
import { EditarPolizaDialog } from './editar-poliza-dialog'
import { NumeroOficialDialog } from './numero-oficial-dialog'
import { Ley19032Dialog } from './ley19032-dialog'
import {
  consultarEstadoFirma,
  descargarPolizaFirmada,
  eliminarDocumentoFirmado,
  mensajeError,
  numeroPoliza,
  reenviarSolicitudFirma,
} from './firma'
import { DocumentPreviewDialog } from '../../admin/polizas/document-preview-dialog'
// Solicitudes de autogestión sin enviar (borradores) con su % de avance: misma
// vista que /backoffice/borradores, embebida en la sección «En progreso».
import SolicitudesEnProgreso from '../borradores/page'
import type { Conversacion, Documento, FiltrosPolizas, HistorialEstado, OpcionesFiltro, Poliza } from './types'

const emptyFiltros: FiltrosPolizas = {
  estado: 'todos',
  plan: 'todos',
  estado_firma: 'todos',
  origen: 'todos',
  desde: '',
  hasta: '',
  buscar: '',
  orden: 'mas_nuevos',
}

const ETIQUETA_FIRMA: Record<string, string> = {
  pending: 'pendiente de firma',
  signed: 'firmada',
  rejected: 'rechazada',
  expired: 'expirada',
}

type ConfirmacionFirma = { tipo: 'reenviar' | 'eliminar_firmado'; poliza: Poliza }

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(amount || 0)
}

// btoa no soporta buffers grandes de una: se codifica en bloques.
function arrayBufferABase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return window.btoa(binary)
}

export default function PolizasBackOfficePage() {
  const [polizas, setPolizas] = useState<Poliza[]>([])
  const [loading, setLoading] = useState(true)
  const [filtros, setFiltros] = useState<FiltrosPolizas>(emptyFiltros)
  const [opcionesFiltro, setOpcionesFiltro] = useState<OpcionesFiltro>({ planes: [], estados: [] })
  const [paginacion, setPaginacion] = useState({ current_page: 1, total: 0, total_pages: 0 })
  const [showFiltros, setShowFiltros] = useState(true)
  const [vista, setVista] = useState<'tabla' | 'tarjetas'>('tabla')
  // Acción de fila en curso ("estado-12", "firmada-12"), para el spinner del menú.
  const [accionEnCurso, setAccionEnCurso] = useState<string | null>(null)

  const [documentosOpen, setDocumentosOpen] = useState(false)
  const [documentosLoading, setDocumentosLoading] = useState(false)
  const [documentos, setDocumentos] = useState<Record<string, Documento[]>>({})
  const [polizaSeleccionada, setPolizaSeleccionada] = useState<Poliza | null>(null)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewMime, setPreviewMime] = useState<string | null>(null)

  const [cambiarEstadoTarget, setCambiarEstadoTarget] = useState<Poliza | null>(null)
  const [numeroOficialTarget, setNumeroOficialTarget] = useState<Poliza | null>(null)
  const [ley19032Target, setLey19032Target] = useState<Poliza | null>(null)

  const [conversacionesOpen, setConversacionesOpen] = useState(false)
  const [conversacionesLoading, setConversacionesLoading] = useState(false)
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([])
  const [prospectoSeleccionado, setProspectoSeleccionado] = useState<{ nombre: string; apellido: string } | null>(null)

  const [historialOpen, setHistorialOpen] = useState(false)
  const [historialLoading, setHistorialLoading] = useState(false)
  const [historial, setHistorial] = useState<HistorialEstado[]>([])
  const [polizaHistorial, setPolizaHistorial] = useState<Poliza | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Poliza | null>(null)
  const [enviarFirmaTarget, setEnviarFirmaTarget] = useState<Poliza | null>(null)
  const [cargarFirmadaTarget, setCargarFirmadaTarget] = useState<Poliza | null>(null)
  const [subirDocsTarget, setSubirDocsTarget] = useState<Poliza | null>(null)
  const [editarTarget, setEditarTarget] = useState<Poliza | null>(null)
  const [actualizarDocTarget, setActualizarDocTarget] = useState<Documento | null>(null)
  const [confirmacionFirma, setConfirmacionFirma] = useState<ConfirmacionFirma | null>(null)

  const [seccion, setSeccion] = useState<'enviadas' | 'en_progreso'>('enviadas')
  const [enProgreso, setEnProgreso] = useState<{ activos: number; progreso_promedio: number } | null>(null)

  // Cantidad y avance promedio de las solicitudes en curso, para la pestaña.
  useEffect(() => {
    api
      .get(`${API_URL}/backoffice/borradores/metricas`)
      .then(({ data }) => data?.success && setEnProgreso(data.data))
      .catch(() => {})
  }, [seccion])

  const fetchPolizas = async () => {
    try {
      setLoading(true)
      const filtrosLimpios = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== 'todos' && v !== ''))
      const params = new URLSearchParams({ page: String(paginacion.current_page), limit: '20', ...filtrosLimpios })
      const { data } = await api.get(`${API_URL}/backoffice/polizas?${params}`)
      setPolizas(data.data)
      setPaginacion((prev) => ({ ...prev, ...data.pagination }))
    } catch (error) {
      toast.error('No se pudieron cargar las pólizas')
    } finally {
      setLoading(false)
    }
  }

  const fetchOpcionesFiltro = async () => {
    try {
      const { data } = await api.get(`${API_URL}/backoffice/polizas/filtros`)
      setOpcionesFiltro(data.data)
    } catch (error) {
      console.error(error)
    }
  }

  useEffect(() => {
    fetchOpcionesFiltro()
  }, [])

  useEffect(() => {
    fetchPolizas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros, paginacion.current_page])

  // Estado de firma en tiempo real (webhook de VaFirma) y tras consultarlo a mano.
  const actualizarEstadoFirma = useCallback((polizaId: number | string, estado: string | null) => {
    setPolizas((prev) => prev.map((p) => (String(p.id) === String(polizaId) ? { ...p, estado_firma: estado } : p)))
  }, [])
  useNotificacionesFirmaPolizas(
    polizas.map((p) => p.id),
    actualizarEstadoFirma,
  )

  const handleFiltroChange = (campo: keyof FiltrosPolizas, valor: string) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }))
    setPaginacion((prev) => ({ ...prev, current_page: 1 }))
  }

  const handleDescargarPDF = (poliza: Poliza) => {
    window.open(poliza.pdf_hash ? `${API_URL}/polizas/pdf/${poliza.pdf_hash}` : poliza.urls?.pdf ?? '#', '_blank')
  }

  const handleVerDocumentos = async (poliza: Poliza) => {
    setPolizaSeleccionada(poliza)
    setDocumentosOpen(true)
    setDocumentosLoading(true)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/polizas/${poliza.id}/documentos`)
      if (data.success) setDocumentos(data.documentos ?? {})
    } catch (error) {
      toast.error('Error al cargar documentos')
    } finally {
      setDocumentosLoading(false)
    }
  }

  /** Si el diálogo de documentos está abierto para esa póliza, lo recarga. */
  const recargarDocumentos = (poliza: Poliza | null) => {
    if (documentosOpen && poliza && polizaSeleccionada?.id === poliza.id) handleVerDocumentos(poliza)
  }

  const handleDescargarDocumento = async (documento: Documento) => {
    try {
      const response = await api.get(`${API_URL}/backoffice/polizas/documentos/${documento.id}/download`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = documento.nombre_original
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error('Error al descargar documento')
    }
  }

  const handlePreviewDocumento = async (documento: Documento) => {
    try {
      const response = await api.get(`${API_URL}/backoffice/polizas/documentos/${documento.id}/preview`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      setPreviewUrl(url)
      setPreviewMime(documento.tipo_mime)
      setPreviewOpen(true)
    } catch (error) {
      toast.error('Error al previsualizar documento')
    }
  }

  const handleEliminarDocumento = async (documento: Documento) => {
    try {
      await api.delete(`${API_URL}/backoffice/polizas/documentos/${documento.id}`)
      toast.success('Documento eliminado correctamente')
      if (polizaSeleccionada) handleVerDocumentos(polizaSeleccionada)
    } catch (error) {
      toast.error('Error al eliminar documento')
    }
  }

  const handleCambiarEstado = async (estado: string, motivo: string) => {
    if (!cambiarEstadoTarget) return
    try {
      const { data } = await api.patch(`${API_URL}/backoffice/polizas/${cambiarEstadoTarget.id}/estado`, {
        estado,
        motivo_cambio_estado: motivo,
      })
      if (data.success) {
        toast.success('Estado actualizado correctamente')
        setCambiarEstadoTarget(null)
        fetchPolizas()
      }
    } catch (error) {
      toast.error('Error al cambiar estado')
    }
  }

  const handleAsignarNumeroOficial = async (numero: string) => {
    if (!numeroOficialTarget) return
    try {
      await api.patch(`${API_URL}/backoffice/polizas/${numeroOficialTarget.id}/numero-oficial`, {
        numero_poliza_oficial: numero,
      })
      toast.success(`Número oficial ${numero} asignado`)
      setNumeroOficialTarget(null)
      fetchPolizas()
    } catch (error) {
      toast.error(await mensajeError(error, 'No se pudo asignar el número oficial'))
    }
  }

  const handleVerConversaciones = async (poliza: Poliza) => {
    setProspectoSeleccionado({ nombre: poliza.prospecto_nombre, apellido: poliza.prospecto_apellido })
    setConversacionesOpen(true)
    setConversacionesLoading(true)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/polizas/prospectos/${poliza.prospecto_id}/conversaciones`)
      if (data.success) setConversaciones(data.data.conversaciones ?? [])
    } catch (error) {
      toast.error('Error al cargar conversaciones')
    } finally {
      setConversacionesLoading(false)
    }
  }

  const handleVerHistorial = async (poliza: Poliza) => {
    setPolizaHistorial(poliza)
    setHistorialOpen(true)
    setHistorialLoading(true)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/polizas/${poliza.id}/historial`)
      if (data.success) setHistorial(data.data ?? [])
    } catch (error) {
      toast.error('Error al cargar historial de estados')
      setHistorial([])
    } finally {
      setHistorialLoading(false)
    }
  }

  // Como en Producción: sólo una venta cerrada no se puede eliminar; si tiene
  // firma electrónica, se avisa que su solicitud también se elimina.
  const puedeEliminar = (poliza: Poliza) => poliza.estado !== 'venta_cerrada'
  const tieneFirma = (poliza: Poliza) =>
    !!poliza.fecha_envio_firma || poliza.estado_firma === 'pending' || poliza.estado_firma === 'signed'

  const handleEliminarPoliza = async (motivo: string) => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/backoffice/polizas/${deleteTarget.id}`, { data: { motivo_eliminacion: motivo } })
      toast.success('La póliza fue eliminada correctamente.')
      fetchPolizas()
    } catch (error: any) {
      toast.error('No se pudo eliminar', { description: error.response?.data?.message ?? error.response?.data?.error })
    }
  }

  const handleEnviarFirma = async (valores: EnviarFirmaValores) => {
    if (!enviarFirmaTarget) return
    try {
      const pdfUrl = enviarFirmaTarget.pdf_hash
        ? `${API_URL}/polizas/pdf/${enviarFirmaTarget.pdf_hash}`
        : (enviarFirmaTarget.urls?.pdf ?? `${API_URL}/polizas/${enviarFirmaTarget.id}/pdf`)
      const pdfResp = await api.get(pdfUrl, { responseType: 'arraybuffer' })
      const pdfBase64 = arrayBufferABase64(pdfResp.data as ArrayBuffer)

      const { data } = await api.post(`${API_URL}/vafirma/enviar-poliza`, {
        pdfBase64,
        fileName: `poliza_${enviarFirmaTarget.id}.pdf`,
        signerName: valores.signerName,
        signerEmail: valores.signerEmail,
        emailSubject: "Firma de Póliza - Medical's",
        emailMessage: valores.emailMessage || undefined,
        requireBiometric: valores.requireBiometric,
        polizaId: enviarFirmaTarget.id,
      })
      if (data.success) {
        toast.success('Póliza enviada a firma correctamente')
        setEnviarFirmaTarget(null)
        fetchPolizas()
      } else {
        toast.error(data.error || 'No se pudo enviar la póliza a firma')
      }
    } catch (error: any) {
      toast.error('No se pudo enviar a firma', { description: error.response?.data?.error ?? error.response?.data?.message })
    }
  }

  /** Corre una acción de fila mostrando su spinner y el error en un toast. */
  const ejecutar = async (clave: string, accion: () => Promise<void>) => {
    setAccionEnCurso(clave)
    try {
      await accion()
    } catch (err: any) {
      toast.error(err?.message ?? 'No se pudo completar la acción')
    } finally {
      setAccionEnCurso(null)
    }
  }

  const handleConsultarEstadoFirma = (poliza: Poliza) =>
    ejecutar(`estado-${poliza.id}`, async () => {
      const estado = await consultarEstadoFirma(poliza.id)
      actualizarEstadoFirma(poliza.id, estado)
      toast.info(estado ? `Estado de firma: ${ETIQUETA_FIRMA[estado] ?? estado}` : 'La póliza no tiene cambios en la firma')
    })

  const handleDescargarFirmada = (poliza: Poliza) => ejecutar(`firmada-${poliza.id}`, () => descargarPolizaFirmada(poliza))

  const confirmarAccionFirma = async () => {
    if (!confirmacionFirma) return
    const { tipo, poliza } = confirmacionFirma
    try {
      if (tipo === 'reenviar') {
        await reenviarSolicitudFirma(poliza.id)
        toast.success('Solicitudes pendientes expiradas', { description: 'Ya podés enviar la póliza a firma de nuevo.' })
      } else {
        await eliminarDocumentoFirmado(poliza.id, poliza.referencia_vafirma)
        toast.success('Documento firmado eliminado', { description: 'Podés generar y enviar a firmar una nueva versión.' })
      }
      fetchPolizas()
    } catch (err: any) {
      toast.error(err?.message ?? 'No se pudo completar la acción')
    }
  }

  const renderBadges = (poliza: Poliza) => {
    const badge = estadoBadgeInfo(poliza.estado)
    return (
      <div className="flex flex-wrap gap-1">
        <Badge variant={badge.variant}>{badge.text}</Badge>
        <BadgeEstadoFirma estadoFirma={poliza.estado_firma} />
        {poliza.requiere_auditoria_medica === 1 && <Badge variant="destructive">Auditoría</Badge>}
        {poliza.es_autogestion && <Badge variant="secondary">Autogestión web</Badge>}
        {!poliza.numero_poliza_oficial && <Badge variant="outline">Sin nº oficial</Badge>}
      </div>
    )
  }

  const renderAcciones = (poliza: Poliza) => {
    const firmaPendiente = poliza.estado_firma === 'pending'
    const firmada = poliza.estado_firma === 'signed'
    const huboEnvio = !!poliza.estado_firma || !!poliza.fecha_envio_firma
    const ocupada = accionEnCurso?.endsWith(`-${poliza.id}`)
    return (
      <div className="flex items-center justify-end gap-1">
        <Button size="icon-sm" variant="ghost" title="Descargar PDF" onClick={() => handleDescargarPDF(poliza)}>
          <Download />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Ver documentos" onClick={() => handleVerDocumentos(poliza)}>
          <FileText />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          title={firmada ? 'Reenviar a firma' : 'Enviar a firma'}
          onClick={() => setEnviarFirmaTarget(poliza)}
        >
          <Send />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Cambiar estado" onClick={() => setCambiarEstadoTarget(poliza)}>
          <ArrowLeftRight />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" title="Más acciones" disabled={ocupada} />}>
            {ocupada ? <RefreshCw className="animate-spin" /> : <MoreHorizontal />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Firma electrónica</DropdownMenuLabel>
              {firmada && (
                <DropdownMenuItem onClick={() => handleDescargarFirmada(poliza)}>
                  <FileCheck2 /> Descargar póliza firmada
                </DropdownMenuItem>
              )}
              {huboEnvio && (
                <DropdownMenuItem onClick={() => handleConsultarEstadoFirma(poliza)}>
                  <RefreshCw /> Consultar estado ahora
                </DropdownMenuItem>
              )}
              {firmaPendiente && (
                <DropdownMenuItem onClick={() => setConfirmacionFirma({ tipo: 'reenviar', poliza })}>
                  <RotateCcw /> Expirar pendientes para reenviar
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setCargarFirmadaTarget(poliza)}>
                <FileUp /> Cargar póliza firmada
              </DropdownMenuItem>
              {firmada && (
                <DropdownMenuItem variant="destructive" onClick={() => setConfirmacionFirma({ tipo: 'eliminar_firmado', poliza })}>
                  <FileX2 /> Eliminar documento firmado
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Gestión</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setNumeroOficialTarget(poliza)}>
                <Hash /> {poliza.numero_poliza_oficial ? 'Cambiar nº de póliza oficial' : 'Asignar nº de póliza oficial'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLey19032Target(poliza)}>
                <Landmark /> Aporte Ley 19032
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEditarTarget(poliza)}>
                <Pencil /> Editar póliza
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSubirDocsTarget(poliza)}>
                <Upload /> Agregar documentos
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleVerHistorial(poliza)}>
                <History /> Ver historial
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleVerConversaciones(poliza)}>
                <MessageCircle /> Conversaciones WhatsApp
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={!puedeEliminar(poliza)} onClick={() => setDeleteTarget(poliza)}>
                <Trash2 /> {puedeEliminar(poliza) ? 'Eliminar póliza' : 'No se puede eliminar (venta cerrada)'}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-lg border bg-card p-1" role="tablist" aria-label="Secciones de pólizas">
        <Button
          size="sm"
          role="tab"
          aria-selected={seccion === 'enviadas'}
          variant={seccion === 'enviadas' ? 'secondary' : 'ghost'}
          onClick={() => setSeccion('enviadas')}
        >
          <FileCheck2 /> Pólizas enviadas
          <Badge variant="outline" className="ml-1">
            {paginacion.total}
          </Badge>
        </Button>
        <Button
          size="sm"
          role="tab"
          aria-selected={seccion === 'en_progreso'}
          variant={seccion === 'en_progreso' ? 'secondary' : 'ghost'}
          onClick={() => setSeccion('en_progreso')}
        >
          <Hourglass /> En progreso
          {enProgreso && (
            <Badge variant="outline" className="ml-1" title={`Avance promedio: ${enProgreso.progreso_promedio}%`}>
              {enProgreso.activos} · {enProgreso.progreso_promedio}% prom.
            </Badge>
          )}
        </Button>
      </div>

      {seccion === 'en_progreso' ? (
        <SolicitudesEnProgreso />
      ) : (
      <>
      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="text-sm font-semibold">Filtros avanzados — Back Office</h3>
          <Button size="sm" variant="outline" onClick={() => setShowFiltros((v) => !v)}>
            {showFiltros ? 'Ocultar' : 'Mostrar'}
          </Button>
        </CardHeader>
        {showFiltros && (
          <CardContent className="space-y-3 py-4">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <Field>
                <FieldLabel>Estado</FieldLabel>
                <NativeSelect value={filtros.estado} onChange={(e) => handleFiltroChange('estado', e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="asesor">Asesor</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="back_office">Back Office</option>
                  <option value="venta_cerrada">Venta Cerrada</option>
                  <option value="venta_rechazada">Venta Rechazada</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Plan</FieldLabel>
                <NativeSelect value={filtros.plan} onChange={(e) => handleFiltroChange('plan', e.target.value)}>
                  <option value="todos">Todos</option>
                  {opcionesFiltro.planes.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Firma</FieldLabel>
                <NativeSelect value={filtros.estado_firma} onChange={(e) => handleFiltroChange('estado_firma', e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="pending">Pendiente firma</option>
                  <option value="signed">Firmada</option>
                  <option value="rejected">Rechazada</option>
                  <option value="expired">Expirada</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Origen</FieldLabel>
                <NativeSelect value={filtros.origen} onChange={(e) => handleFiltroChange('origen', e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="autogestion">Autogestión web</option>
                  <option value="vendedor">Cargadas por vendedor</option>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel>Ordenar por</FieldLabel>
                <NativeSelect value={filtros.orden} onChange={(e) => handleFiltroChange('orden', e.target.value)}>
                  <option value="mas_nuevos">Más nuevos</option>
                  <option value="mas_antiguos">Más antiguos</option>
                  <option value="alfabetico">A-Z cliente</option>
                  <option value="alfabetico_desc">Z-A cliente</option>
                  <option value="monto_desc">Mayor monto</option>
                </NativeSelect>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field className="sm:col-span-2">
                <FieldLabel>Búsqueda global</FieldLabel>
                <Input placeholder="Póliza, cliente, teléfono..." value={filtros.buscar} onChange={(e) => handleFiltroChange('buscar', e.target.value)} />
              </Field>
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
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-3">
          <h3 className="text-sm font-semibold">Pólizas del sistema completo ({paginacion.total})</h3>
          <div className="flex rounded-lg border p-0.5">
            <Button size="xs" variant={vista === 'tabla' ? 'secondary' : 'ghost'} onClick={() => setVista('tabla')}>
              <List /> Tabla
            </Button>
            <Button size="xs" variant={vista === 'tarjetas' ? 'secondary' : 'ghost'} onClick={() => setVista('tarjetas')}>
              <LayoutGrid /> Tarjetas
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {vista === 'tarjetas' && !loading && polizas.length > 0 ? (
            <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {polizas.map((poliza) => (
                <Card key={poliza.id} className="gap-3 py-3">
                  <CardContent className="space-y-2 px-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{numeroPoliza(poliza)}</div>
                        {poliza.numero_poliza_oficial && <div className="text-xs text-muted-foreground">#{poliza.numero_poliza}</div>}
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{new Date(poliza.created_at).toLocaleDateString('es-AR')}</span>
                    </div>
                    {renderBadges(poliza)}
                    <div>
                      <div className="truncate font-medium">
                        {poliza.prospecto_nombre} {poliza.prospecto_apellido}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {poliza.plan_nombre} · {poliza.prospecto_telefono}
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2">
                      <strong className="text-emerald-600">{formatCurrency(poliza.total_final)}</strong>
                      {renderAcciones(poliza)}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Póliza</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      Cargando pólizas del sistema...
                    </TableCell>
                  </TableRow>
                ) : polizas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      No se encontraron pólizas con los filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  polizas.map((poliza) => (
                    <TableRow key={poliza.id}>
                      <TableCell>
                        <div className="font-medium">{poliza.numero_poliza_oficial ?? poliza.numero_poliza}</div>
                        {poliza.numero_poliza_oficial && <div className="text-xs text-muted-foreground">#{poliza.numero_poliza}</div>}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {poliza.prospecto_nombre} {poliza.prospecto_apellido}
                        </div>
                        <div className="text-xs text-muted-foreground">{poliza.prospecto_telefono}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{poliza.plan_nombre}</div>
                        {poliza.anio_plan && <div className="text-xs text-muted-foreground">Año {poliza.anio_plan}</div>}
                      </TableCell>
                      <TableCell>{renderBadges(poliza)}</TableCell>
                      <TableCell className="font-semibold text-emerald-600">{formatCurrency(poliza.total_final)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(poliza.created_at).toLocaleDateString('es-AR')}</TableCell>
                      <TableCell>{renderAcciones(poliza)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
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
      </>
      )}

      <DocumentosDialog
        open={documentosOpen}
        onOpenChange={setDocumentosOpen}
        poliza={polizaSeleccionada}
        loading={documentosLoading}
        documentos={documentos}
        onDescargar={handleDescargarDocumento}
        onPreview={handlePreviewDocumento}
        onEliminar={handleEliminarDocumento}
        onActualizar={setActualizarDocTarget}
        onAgregar={() => setSubirDocsTarget(polizaSeleccionada)}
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

      <CambiarEstadoDialog open={!!cambiarEstadoTarget} onOpenChange={(open) => !open && setCambiarEstadoTarget(null)} poliza={cambiarEstadoTarget} onConfirm={handleCambiarEstado} />

      <NumeroOficialDialog
        open={!!numeroOficialTarget}
        onOpenChange={(open) => !open && setNumeroOficialTarget(null)}
        poliza={numeroOficialTarget}
        onConfirm={handleAsignarNumeroOficial}
      />

      <Ley19032Dialog
        open={!!ley19032Target}
        onOpenChange={(open) => !open && setLey19032Target(null)}
        poliza={ley19032Target}
        onAplicada={fetchPolizas}
      />

      <EnviarFirmaDialog open={!!enviarFirmaTarget} onOpenChange={(open) => !open && setEnviarFirmaTarget(null)} poliza={enviarFirmaTarget} onConfirm={handleEnviarFirma} />

      <CargarFirmadaDialog
        open={!!cargarFirmadaTarget}
        onOpenChange={(open) => !open && setCargarFirmadaTarget(null)}
        poliza={cargarFirmadaTarget}
        onCargada={() => {
          fetchPolizas()
          recargarDocumentos(cargarFirmadaTarget)
        }}
      />

      <SubirDocumentosDialog
        open={!!subirDocsTarget}
        onOpenChange={(open) => !open && setSubirDocsTarget(null)}
        poliza={subirDocsTarget}
        onSubidos={() => recargarDocumentos(subirDocsTarget)}
      />

      <ActualizarDocumentoDialog
        open={!!actualizarDocTarget}
        onOpenChange={(open) => !open && setActualizarDocTarget(null)}
        documento={actualizarDocTarget}
        onActualizado={() => recargarDocumentos(polizaSeleccionada)}
      />

      <EditarPolizaDialog open={!!editarTarget} onOpenChange={(open) => !open && setEditarTarget(null)} poliza={editarTarget} onGuardada={fetchPolizas} />

      <ConfirmDialog
        open={!!confirmacionFirma}
        onOpenChange={(open) => !open && setConfirmacionFirma(null)}
        title={confirmacionFirma?.tipo === 'reenviar' ? '¿Expirar solicitudes pendientes?' : '¿Eliminar documento firmado?'}
        description={
          confirmacionFirma?.tipo === 'reenviar'
            ? 'No se borra ninguna firma existente. Las solicitudes pendientes quedan expiradas y podés enviar una nueva.'
            : 'Se elimina el documento de VaFirma y de la base de datos. Después podés generar y firmar una nueva versión.'
        }
        confirmLabel={confirmacionFirma?.tipo === 'reenviar' ? 'Sí, expirar' : 'Sí, eliminar'}
        variant={confirmacionFirma?.tipo === 'reenviar' ? 'default' : 'destructive'}
        onConfirm={confirmarAccionFirma}
      />

      <ConversacionesDialog open={conversacionesOpen} onOpenChange={setConversacionesOpen} prospecto={prospectoSeleccionado} loading={conversacionesLoading} conversaciones={conversaciones} />

      <HistorialDialog
        open={historialOpen}
        onOpenChange={setHistorialOpen}
        poliza={polizaHistorial}
        loading={historialLoading}
        historial={historial}
        onCambiarEstado={() => {
          setHistorialOpen(false)
          setCambiarEstadoTarget(polizaHistorial)
        }}
      />

      <MotivoDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar póliza?"
        description={
          deleteTarget && (
            <>
              Vas a eliminar la póliza {deleteTarget.numero_poliza_oficial ?? deleteTarget.numero_poliza}.
              {tieneFirma(deleteTarget) && ' También se elimina su solicitud de firma electrónica.'} Esta acción no se puede deshacer.
            </>
          )
        }
        onConfirm={handleEliminarPoliza}
      />
    </div>
  )
}
