'use client'

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { HistorialItem } from './types'

function estadoVariant(estado: string) {
  if (estado === 'Venta') return 'success' as const
  if (estado === 'No contesta') return 'destructive' as const
  return 'warning' as const
}

export function HistorialProspectoDialog({
  open,
  onOpenChange,
  titulo,
  historial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  titulo: string
  historial: HistorialItem[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        {historial.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Sin historial disponible.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Vendedor</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Comentario</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historial.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(item.fecha_asignacion).toLocaleDateString('es-AR', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </TableCell>
                  <TableCell>{item.vendedor ?? 'N/A'}</TableCell>
                  <TableCell>
                    <Badge variant={estadoVariant(item.estado)}>{item.estado}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{item.comentario ?? '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
