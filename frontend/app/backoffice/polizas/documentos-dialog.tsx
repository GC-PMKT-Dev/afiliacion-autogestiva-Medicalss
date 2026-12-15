'use client'

import { useState } from 'react'
import { ChevronDown, Download, Eye, FileText, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { Documento, Poliza } from './types'

function formatFileSize(bytes: number) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}

const TIPOS_DOCUMENTO: Record<string, string> = {
  codem: 'CODEM',
  formulario_f152: 'Formulario F152',
  formulario_f184: 'Formulario F184',
  constancia_inscripcion: 'Constancia de Inscripción',
  comprobante_pago_cuota: 'Comprobante de Pago',
  estudios_medicos: 'Estudios Médicos',
  poliza_firmada: 'Póliza Firmada',
  auditoria_medica: 'Auditoría Médica',
  documento_identidad_adicional: 'Doc. Identidad',
  comprobante_ingresos: 'Comp. Ingresos',
  autorizacion_debito: 'Autorización Débito',
  documento_adicional: 'Doc. Adicional',
  dni_frente: 'DNI Frente',
  dni_dorso: 'DNI Dorso',
  recibo_sueldo: 'Recibo de Sueldo',
  constancia_ingresos: 'Constancia de Ingresos',
}

export function DocumentosDialog({
  open,
  onOpenChange,
  poliza,
  loading,
  documentos,
  onDescargar,
  onPreview,
  onEliminar,
  onActualizar,
  onAgregar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  loading: boolean
  documentos: Record<string, Documento[]>
  onDescargar: (documento: Documento) => void
  onPreview: (documento: Documento) => void
  onEliminar: (documento: Documento) => void
  /** Reemplazar el archivo del documento. */
  onActualizar?: (documento: Documento) => void
  /** Agregar documentos libres a la póliza. */
  onAgregar?: () => void
}) {
  const [expandido, setExpandido] = useState<string | null>(null)
  const grupos = Object.entries(documentos)
  const total = grupos.reduce((sum, [, docs]) => sum + docs.length, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-4" /> Documentos de póliza
            {poliza && <Badge>{poliza.numero_poliza_oficial ?? poliza.numero_poliza}</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-3 overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : grupos.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <p className="text-center text-sm text-muted-foreground">No hay documentos cargados para esta póliza</p>
              {onAgregar && (
                <Button size="sm" variant="outline" onClick={onAgregar}>
                  <Upload /> Agregar documentos
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">Total de documentos: {total}</p>
                {onAgregar && (
                  <Button size="sm" variant="outline" onClick={onAgregar}>
                    <Upload /> Agregar documentos
                  </Button>
                )}
              </div>
              {grupos.map(([tipo, docs]) => {
                const abierto = expandido === tipo
                return (
                  <div key={tipo} className="rounded-lg border">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium"
                      onClick={() => setExpandido(abierto ? null : tipo)}
                    >
                      <span className="flex items-center gap-2">
                        {TIPOS_DOCUMENTO[tipo] ?? tipo} <Badge variant="secondary">{docs.length}</Badge>
                      </span>
                      <ChevronDown className={`size-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                    </button>
                    {abierto && (
                      <div className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
                        {docs.map((doc) => (
                          <Card key={doc.id} className="gap-2 py-3">
                            <CardContent className="space-y-1 px-3 text-xs">
                              {doc.observaciones && <div className="font-medium text-primary">{doc.observaciones}</div>}
                              <div className="truncate font-medium" title={doc.nombre_original}>
                                {doc.nombre_original}
                              </div>
                              <div className="text-muted-foreground">Tamaño: {formatFileSize(doc.tamaño_bytes)}</div>
                              <div className="text-muted-foreground">Subido: {new Date(doc.fecha_subida).toLocaleDateString('es-AR')}</div>
                              <div className="flex gap-1 pt-1">
                                <Button size="icon-sm" variant="outline" onClick={() => onDescargar(doc)}>
                                  <Download />
                                </Button>
                                <Button size="icon-sm" variant="outline" title="Previsualizar" onClick={() => onPreview(doc)}>
                                  <Eye />
                                </Button>
                                {onActualizar && (
                                  <Button size="icon-sm" variant="outline" title="Reemplazar archivo" onClick={() => onActualizar(doc)}>
                                    <RefreshCw />
                                  </Button>
                                )}
                                <Button size="icon-sm" variant="outline" className="text-destructive" onClick={() => onEliminar(doc)}>
                                  <Trash2 />
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
