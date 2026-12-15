'use client'

import { useState } from 'react'
import { Download, Eye, Info, Loader2, Trash2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { MotivoDialog } from '@/components/admin/motivo-dialog'
import type { Documento, DocumentosData } from './types'

const TIPOS_DOCUMENTO: Record<string, string> = {
  codem: 'CODEM',
  formulario_f152: 'Formulario F152',
  formulario_f184: 'Formulario F184',
  constancia_inscripcion: 'Constancia de Inscripción',
  comprobante_pago_cuota: 'Comprobante de Pago de Cuota',
  estudios_medicos: 'Estudios Médicos',
  dni_titular: 'DNI Titular',
  dni_conyuge: 'DNI Cónyuge',
  dni_hijo: 'DNI Hijo/a',
  recibo_sueldo: 'Recibo de Sueldo',
  monotributo: 'Monotributo',
  certificado_nacimiento: 'Certificado de Nacimiento',
  autorizacion_menor: 'Autorización Menor',
  poliza_firmada: 'Póliza Firmada',
  auditoria_medica: 'Auditoría Médica',
  documento_identidad_adicional: 'Documento de Identidad Adicional',
  comprobante_ingresos: 'Comprobante de Ingresos',
  autorizacion_debito: 'Autorización de Débito',
  otros: 'Otros',
}

function formatTipoDocumento(tipo: string) {
  return TIPOS_DOCUMENTO[tipo] ?? tipo
}

function formatFileSize(bytes: number) {
  if (!bytes) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}

export function DocumentosDialog({
  open,
  onOpenChange,
  loading,
  data,
  onDescargar,
  onPreview,
  onEliminar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  data: DocumentosData
  onDescargar: (documento: Documento) => void
  onPreview: (documento: Documento) => void
  onEliminar: (documento: Documento, motivo: string) => Promise<void>
}) {
  const [deleteTarget, setDeleteTarget] = useState<Documento | null>(null)

  const totalEspacio =
    data.estadisticas_documentos?.documentos_por_tipo.reduce((sum, t) => sum + t.tamaño_total, 0) ?? 0
  const grupos = Object.entries(data.documentos ?? {})

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Documentos de póliza N° {data.numero_poliza}
              {data.poliza_eliminada && <Badge variant="destructive">Póliza eliminada</Badge>}
            </DialogTitle>
          </DialogHeader>

          <div className="max-h-[70vh] space-y-4 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center gap-2 py-16">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">Cargando documentos...</span>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Card>
                    <CardHeader className="pb-1 text-xs font-semibold text-muted-foreground">Cliente</CardHeader>
                    <CardContent className="text-sm">
                      <div className="font-medium">
                        {data.titular?.nombre} {data.titular?.apellido}
                      </div>
                      <div className="text-xs text-muted-foreground">{data.titular?.email}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-1 text-xs font-semibold text-muted-foreground">Vendedor</CardHeader>
                    <CardContent className="text-sm">
                      <div className="font-medium">
                        {data.vendedor?.nombre} {data.vendedor?.apellido}
                      </div>
                      <div className="text-xs text-muted-foreground">{data.vendedor?.email}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-1 text-xs font-semibold text-muted-foreground">Supervisor</CardHeader>
                    <CardContent className="text-sm">
                      {data.supervisor ? (
                        <>
                          <div className="font-medium">
                            {data.supervisor.nombre} {data.supervisor.apellido}
                          </div>
                          <div className="text-xs text-muted-foreground">{data.supervisor.email}</div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Sin supervisor asignado</span>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {data.estadisticas_documentos && (
                  <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
                    <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
                    <span>
                      <strong>{data.total_documentos}</strong> documentos en{' '}
                      {data.estadisticas_documentos.tipos_documento} tipos diferentes.
                      {totalEspacio > 0 && <> Espacio total: {formatFileSize(totalEspacio)}.</>}
                    </span>
                  </div>
                )}

                {grupos.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No hay documentos disponibles para esta póliza
                  </p>
                ) : (
                  grupos.map(([tipoDoc, docs]) => (
                    <div key={tipoDoc}>
                      <h4 className="mb-2 flex items-center gap-2 border-b pb-1.5 text-sm font-semibold">
                        {formatTipoDocumento(tipoDoc)}
                        <Badge variant="secondary">{docs.length}</Badge>
                      </h4>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {docs.map((documento) => (
                          <Card key={documento.id} className="gap-2 py-3">
                            <CardHeader className="px-3 text-xs text-muted-foreground">
                              {documento.integrante_index !== null && (
                                <Badge variant="info" className="mr-1">
                                  Integrante {documento.integrante_index + 1}
                                </Badge>
                              )}
                              {formatFileSize(documento.tamaño_bytes)}
                            </CardHeader>
                            <CardContent className="space-y-1.5 px-3 text-xs">
                              <div>
                                <span className="font-medium">Archivo:</span>{' '}
                                <span className="text-muted-foreground">{documento.nombre_original}</span>
                              </div>
                              <div>
                                <span className="font-medium">Subido:</span>{' '}
                                <span className="text-muted-foreground">
                                  {new Date(documento.created_at).toLocaleDateString('es-AR', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </CardContent>
                            <CardFooter className="grid grid-cols-3 gap-1 px-3">
                              <Button size="icon-sm" variant="outline" title="Descargar" onClick={() => onDescargar(documento)}>
                                <Download />
                              </Button>
                              <Button size="icon-sm" variant="outline" title="Previsualizar" onClick={() => onPreview(documento)}>
                                <Eye />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="outline"
                                title="Eliminar"
                                className="text-destructive"
                                onClick={() => setDeleteTarget(documento)}
                              >
                                <Trash2 />
                              </Button>
                            </CardFooter>
                          </Card>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MotivoDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar documento?"
        description={deleteTarget && <>Se eliminará permanentemente: {deleteTarget.nombre_original}</>}
        onConfirm={(motivo) => deleteTarget && onEliminar(deleteTarget, motivo)}
      />
    </>
  )
}
