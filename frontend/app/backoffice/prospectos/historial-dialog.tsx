'use client'

import { FileText, Info } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { HistorialItemBO, ProspectoBO } from './types'

export function HistorialDialog({
  open,
  onOpenChange,
  prospecto,
  historial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: ProspectoBO | null
  historial: HistorialItemBO[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <FileText className="size-4" /> Historial del prospecto #{prospecto?.id}
          </DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          {historial.length > 0 ? (
            <div className="space-y-3 border-l-2 pl-4">
              {historial.map((evento, idx) => (
                <div key={idx}>
                  <div className="flex items-center gap-2 text-sm">
                    <Info className="size-3.5 text-primary" />
                    <strong>{evento.accion}</strong>
                    <span className="text-xs text-muted-foreground">{new Date(evento.fecha).toLocaleString('es-AR')}</span>
                  </div>
                  {evento.descripcion && <p className="ml-5 text-sm text-muted-foreground">{evento.descripcion}</p>}
                  {evento.usuario && <p className="ml-5 text-xs text-muted-foreground">Por: {evento.usuario}</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Sin historial</p>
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
