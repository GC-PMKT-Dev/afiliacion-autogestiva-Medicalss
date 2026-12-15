'use client'

import { Eye, ToggleRight, UserCheck, UserX } from 'lucide-react'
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
import type { Supervisor, Vendedor } from './types'

function categoriaBadgeVariant(prioridad: number | null) {
  if (prioridad === 1) return 'success' as const
  if (prioridad === 2) return 'warning' as const
  return 'info' as const
}

export function InactivosDialog({
  open,
  onOpenChange,
  vendedores,
  supervisores,
  onVerDetalle,
  onToggleStatus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendedores: Vendedor[]
  supervisores: Supervisor[]
  onVerDetalle: (vendedor: Vendedor) => void
  onToggleStatus: (vendedor: Vendedor) => void
}) {
  const getSupervisorName = (id: number | null) => {
    const s = supervisores.find((sup) => sup.id === id)
    return s ? `${s.first_name} ${s.last_name}` : null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            <UserX className="mr-1 inline size-4 text-destructive" /> Vendedores inactivos
          </DialogTitle>
        </DialogHeader>

        {vendedores.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <UserCheck className="size-10 text-emerald-600" />
            <p className="text-sm">Todos los vendedores están activos en el sistema.</p>
          </div>
        ) : (
          <>
            <Badge variant="destructive">Total: {vendedores.length} vendedores inactivos</Badge>
            <div className="max-h-96 overflow-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Vendedor</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Supervisor</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Prospectos</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendedores.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-medium text-primary">{v.id}</TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {v.first_name} {v.last_name}
                        </div>
                        <Badge variant="destructive">Inactivo</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{v.email}</TableCell>
                      <TableCell>
                        {getSupervisorName(v.supervisor_id) ? (
                          <Badge variant="info">{getSupervisorName(v.supervisor_id)}</Badge>
                        ) : (
                          <Badge variant="warning">Sin supervisor</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {v.categoria_nombre ? (
                          <Badge variant={categoriaBadgeVariant(v.categoria_prioridad)}>{v.categoria_nombre}</Badge>
                        ) : (
                          <Badge variant="secondary">Sin asignar</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="info">{v.total_prospectos ?? 0}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => onVerDetalle(v)}>
                            <Eye />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Activar vendedor" onClick={() => onToggleStatus(v)}>
                            <ToggleRight />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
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
