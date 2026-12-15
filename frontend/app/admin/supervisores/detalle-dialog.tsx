'use client'

import { Loader2, UserCog } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SupervisorStatusBadge, formatDate } from './status-badge'
import type { Supervisor, SupervisorDetalles } from './types'

export function SupervisorDetalleDialog({
  open,
  onOpenChange,
  supervisor,
  loading,
  detalles,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supervisor: Supervisor | null
  loading: boolean
  detalles: SupervisorDetalles | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <UserCog className="size-4" /> Detalles de {supervisor?.first_name} {supervisor?.last_name}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : detalles ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Card>
                  <CardContent className="space-y-1 text-sm">
                    <h4 className="mb-2 font-semibold">Información del supervisor</h4>
                    <div>
                      <strong>Nombre:</strong> {detalles.supervisor.first_name} {detalles.supervisor.last_name}
                    </div>
                    <div>
                      <strong>Email:</strong> {detalles.supervisor.email}
                    </div>
                    {detalles.supervisor.phone_number && (
                      <div>
                        <strong>Teléfono:</strong> {detalles.supervisor.phone_number}
                      </div>
                    )}
                    <div>
                      <strong>Estado:</strong>{' '}
                      <SupervisorStatusBadge isEnabled={detalles.supervisor.is_enabled} lastLogin={detalles.supervisor.last_login} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Último acceso: {formatDate(detalles.supervisor.last_login)}
                      <br />
                      Alta: {formatDate(detalles.supervisor.created_at ?? null)}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="text-sm">
                    <h4 className="mb-2 font-semibold">Resumen del equipo</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="text-center">
                        <div className="text-lg font-bold">{detalles.vendedores?.length ?? 0}</div>
                        <div className="text-xs text-muted-foreground">Vendedores</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold">{detalles.vendedores?.filter((v) => v.is_enabled).length ?? 0}</div>
                        <div className="text-xs text-muted-foreground">Activos</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <h4 className="text-sm font-semibold">Vendedores del equipo</h4>
              {(detalles.vendedores?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">Este supervisor no tiene vendedores asignados.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vendedor</TableHead>
                      <TableHead className="text-center">Estado</TableHead>
                      <TableHead className="text-center">Prospectos</TableHead>
                      <TableHead className="text-center">Ventas</TableHead>
                      <TableHead className="text-center">Activos</TableHead>
                      <TableHead className="text-center">Categoría</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detalles.vendedores.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell>
                          <div className="font-medium">
                            {v.first_name} {v.last_name}
                          </div>
                          <div className="text-xs text-muted-foreground">{v.email}</div>
                        </TableCell>
                        <TableCell className="text-center">
                          <SupervisorStatusBadge isEnabled={v.is_enabled} lastLogin={v.last_login} />
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge>{v.total_prospectos}</Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="success">{v.ventas_realizadas}</Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="info">{v.prospectos_activos}</Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary">{v.categoria_nombre ?? 'Sin categoría'}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No se encontraron detalles para este supervisor.</p>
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
