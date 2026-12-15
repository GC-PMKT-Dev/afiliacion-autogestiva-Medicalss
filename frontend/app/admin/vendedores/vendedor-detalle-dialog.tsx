'use client'

import { Users } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { Vendedor, Supervisor } from './types'

function categoriaBadgeVariant(prioridad: number | null) {
  if (prioridad === 1) return 'success' as const
  if (prioridad === 2) return 'warning' as const
  return 'info' as const
}

export function VendedorDetalleDialog({
  open,
  onOpenChange,
  vendedor,
  supervisores,
  onVerProspectos,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendedor: Vendedor | null
  supervisores: Supervisor[]
  onVerProspectos: (vendedor: Vendedor) => void
}) {
  const supervisor = supervisores.find((s) => s.id === vendedor?.supervisor_id)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <Users className="mr-1 inline size-4" /> Detalle del vendedor
          </DialogTitle>
        </DialogHeader>
        {vendedor && (
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="space-y-2">
              <div>
                <span className="text-muted-foreground">ID:</span> {vendedor.id}
              </div>
              <div>
                <span className="text-muted-foreground">Nombre completo:</span> {vendedor.first_name} {vendedor.last_name}
              </div>
              <div className="break-all">
                <span className="text-muted-foreground">Email:</span> {vendedor.email}
              </div>
              <div>
                <span className="text-muted-foreground">Teléfono:</span> {vendedor.phone_number ?? 'No disponible'}
              </div>
            </div>
            <div className="space-y-2">
              <div>
                <span className="text-muted-foreground">Estado:</span>{' '}
                <Badge variant={vendedor.is_enabled ? 'success' : 'secondary'}>
                  {vendedor.is_enabled ? 'Habilitado' : 'Deshabilitado'}
                </Badge>
              </div>
              <div>
                <span className="text-muted-foreground">Supervisor:</span>{' '}
                {supervisor ? `${supervisor.first_name} ${supervisor.last_name}` : 'Sin asignar'}
              </div>
              <div>
                <span className="text-muted-foreground">Categoría:</span>{' '}
                {vendedor.categoria_nombre ? (
                  <Badge variant={categoriaBadgeVariant(vendedor.categoria_prioridad)}>{vendedor.categoria_nombre}</Badge>
                ) : (
                  <Badge variant="secondary">Sin asignar</Badge>
                )}
              </div>
              <div>
                <span className="text-muted-foreground">Prospectos asignados:</span> {vendedor.total_prospectos ?? 0}
              </div>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {vendedor && (
            <Button onClick={() => onVerProspectos(vendedor)}>
              <Users /> Ver prospectos
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
