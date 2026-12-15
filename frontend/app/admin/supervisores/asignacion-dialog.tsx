'use client'

import { Plus, UserPlus } from 'lucide-react'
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
import type { Supervisor, VendedorSinSupervisor } from './types'

export function AsignacionDialog({
  open,
  onOpenChange,
  supervisor,
  vendedores,
  onAsignar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supervisor: Supervisor | null
  vendedores: VendedorSinSupervisor[]
  onAsignar: (vendedorId: number) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <UserPlus className="size-4" /> Asignar vendedor a {supervisor?.first_name} {supervisor?.last_name}
          </DialogTitle>
        </DialogHeader>

        {vendedores.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No hay vendedores sin supervisor asignado.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendedor</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-center">Asignar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendedores.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">
                    {v.first_name} {v.last_name}
                  </TableCell>
                  <TableCell>{v.email}</TableCell>
                  <TableCell>
                    <Badge variant={v.is_enabled ? 'success' : 'secondary'}>{v.is_enabled ? 'Activo' : 'Inactivo'}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button size="icon-sm" onClick={() => onAsignar(v.id)}>
                      <Plus />
                    </Button>
                  </TableCell>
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
