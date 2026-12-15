'use client'

import { Loader2, MessagesSquare } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import type { Conversacion } from './types'

const ESTADO_VARIANT: Record<string, 'success' | 'warning' | 'secondary'> = {
  activa: 'success',
  pausada: 'warning',
  cerrada: 'secondary',
}

export function ConversacionesDialog({
  open,
  onOpenChange,
  prospecto,
  loading,
  conversaciones,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: { nombre: string; apellido: string } | null
  loading: boolean
  conversaciones: Conversacion[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessagesSquare className="size-4" /> Conversaciones WhatsApp
            {prospecto && (
              <Badge variant="success">
                {prospecto.nombre} {prospecto.apellido}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : conversaciones.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No hay conversaciones registradas para este prospecto</p>
          ) : (
            conversaciones.map((conv) => (
              <Card key={conv.id}>
                <CardHeader className="flex-row items-center justify-between py-3">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {conv.numero_conversacion}
                    <Badge variant={ESTADO_VARIANT[conv.estado] ?? 'secondary'}>{conv.estado}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(conv.created_at).toLocaleDateString('es-AR')}</span>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <div>
                    <strong>Teléfono:</strong> {conv.telefono_cliente}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <strong>Mensajes:</strong> {conv.total_mensajes}
                    {conv.mensajes_no_leidos > 0 && <Badge variant="warning">{conv.mensajes_no_leidos} sin leer</Badge>}
                  </div>
                  {conv.ultimo_mensaje && (
                    <div className="text-xs text-muted-foreground">
                      <strong>Último mensaje:</strong> {conv.ultimo_mensaje.contenido?.substring(0, 100)}...
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
