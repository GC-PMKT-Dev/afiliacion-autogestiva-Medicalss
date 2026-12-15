'use client'

import { ArrowDown, ArrowUp, FileIcon, Loader2, MessageCircle, MessagesSquare } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { MensajeWhatsAppBO, ProspectoBO } from './types'
import { AdjuntoMensaje } from '@/components/whatsapp/adjunto-mensaje'

function TipoIcon({ tipo }: { tipo: string }) {
  if (tipo === 'enviado') return <ArrowUp className="size-3" />
  if (tipo === 'recibido') return <ArrowDown className="size-3" />
  return <FileIcon className="size-3" />
}

function getTipoOrigen(tipo: string) {
  return { enviado: 'Enviado', recibido: 'Recibido', sistema: 'Sistema' }[tipo] ?? tipo
}

function getEstadoTexto(estado: string) {
  return ({ entregado: 'Entregado', leido: 'Leído', enviado: 'Enviado', pendiente: 'Pendiente', fallido: 'Fallido' } as Record<string, string>)[estado] ?? estado
}

export function WhatsAppDialog({
  open,
  onOpenChange,
  prospecto,
  loading,
  mensajes,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: ProspectoBO | null
  loading: boolean
  mensajes: MensajeWhatsAppBO[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <MessageCircle className="size-4 text-emerald-600" /> Historial de conversaciones WhatsApp
            {prospecto && (
              <span className="font-normal text-muted-foreground">
                {prospecto.nombre} {prospecto.apellido}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto rounded-lg bg-muted/30 p-3">
          {loading ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Cargando historial de conversaciones...</span>
            </div>
          ) : mensajes.length > 0 ? (
            mensajes.map((mensaje, index) => {
              const esEnviado = mensaje.tipo === 'enviado'
              return (
                <div key={mensaje.id ?? index} className={`flex ${esEnviado ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-xl p-3 shadow-sm ${esEnviado ? 'bg-background' : 'bg-muted'}`}>
                    <div className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <TipoIcon tipo={mensaje.tipo} />
                      {getTipoOrigen(mensaje.tipo)}
                      {mensaje.origen && ` - ${mensaje.origen}`}
                      {mensaje.vendedor_nombre && (
                        <span className="ml-2">
                          {mensaje.vendedor_nombre} {mensaje.vendedor_apellido}
                        </span>
                      )}
                    </div>
                    <p className="text-sm">{mensaje.contenido}</p>
                    <AdjuntoMensaje url={mensaje.archivo_url} tipo={mensaje.archivo_tipo} nombre={mensaje.archivo_nombre} />
                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{new Date(mensaje.fecha_envio).toLocaleString('es-AR')}</span>
                      {mensaje.estado && <Badge variant="outline">{getEstadoTexto(mensaje.estado)}</Badge>}
                    </div>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
              <MessagesSquare className="size-14" />
              <h4 className="text-sm font-semibold">Sin conversaciones</h4>
              <p className="text-sm">No se encontraron conversaciones de WhatsApp para este prospecto.</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
