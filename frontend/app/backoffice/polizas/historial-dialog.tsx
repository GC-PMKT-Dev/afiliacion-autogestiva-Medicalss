'use client'

import { ArrowLeftRight, Calendar, History, Loader2, MessageSquare, User } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { estadoBadgeInfo } from './estado-badge'
import type { HistorialEstado, Poliza } from './types'

export function HistorialDialog({
  open,
  onOpenChange,
  poliza,
  loading,
  historial,
  onCambiarEstado,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  loading: boolean
  historial: HistorialEstado[]
  onCambiarEstado: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-4" /> Historial de estados
            {poliza && <Badge>{poliza.numero_poliza_oficial ?? poliza.numero_poliza}</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : historial.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No hay registros de cambios de estado para esta póliza.</p>
          ) : (
            <>
              {poliza && (
                <div className="flex items-center justify-between rounded-lg bg-muted/30 p-2.5 text-sm">
                  <span>
                    <strong>Cliente:</strong> {poliza.prospecto_nombre} {poliza.prospecto_apellido}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <strong>Estado actual:</strong>
                    <Badge variant={estadoBadgeInfo(poliza.estado).variant}>{estadoBadgeInfo(poliza.estado).text}</Badge>
                  </span>
                </div>
              )}

              {historial.map((item, index) => {
                const anterior = estadoBadgeInfo(item.estado_anterior)
                const nuevo = estadoBadgeInfo(item.estado_nuevo)
                return (
                  <Card key={item.id} className={index === 0 ? 'border-primary' : ''}>
                    <CardHeader className={`flex-row items-center justify-between py-2 ${index === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted/40'}`}>
                      <div className="flex items-center gap-1.5 text-sm">
                        <ArrowLeftRight className="size-3.5" />
                        <Badge variant={anterior.variant}>{anterior.text}</Badge>
                        <span>→</span>
                        <Badge variant={nuevo.variant}>{nuevo.text}</Badge>
                        {index === 0 && <Badge variant="warning">Último cambio</Badge>}
                      </div>
                      <span className="flex items-center gap-1 text-xs opacity-80">
                        <Calendar className="size-3" />
                        {new Date(item.fecha).toLocaleDateString('es-AR', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </CardHeader>
                    <CardContent className="space-y-2 py-2 text-sm">
                      <div className="flex items-center gap-1.5">
                        <User className="size-3.5 text-muted-foreground" />
                        <strong>Realizado por:</strong> {item.usuario?.nombre} {item.usuario?.apellido}
                        {item.usuario?.email && <span className="text-xs text-muted-foreground">({item.usuario.email})</span>}
                      </div>
                      <div className="rounded-lg bg-muted/30 p-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <MessageSquare className="size-3.5 text-sky-600" /> Comentario/Motivo
                        </div>
                        <p className="mt-1 text-sm">{item.motivo ?? <span className="italic text-muted-foreground">Sin comentario</span>}</p>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
              <p className="text-center text-xs text-muted-foreground">Se muestran {historial.length} cambios de estado registrados</p>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button onClick={onCambiarEstado}>
            <ArrowLeftRight /> Cambiar estado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
