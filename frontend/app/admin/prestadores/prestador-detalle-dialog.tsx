'use client'

import { SquarePen } from 'lucide-react'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getTipoPrestadorInfo, type Prestador } from './types'

function formatearFecha(fecha?: string) {
  if (!fecha) return 'No disponible'
  return new Date(fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })
}

export function PrestadorDetalleDialog({
  open,
  onOpenChange,
  prestador,
  onEdit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prestador: Prestador | null
  onEdit: (prestador: Prestador) => void
}) {
  const tipoInfo = prestador ? getTipoPrestadorInfo(prestador.tipo_prestador) : null
  const TipoIcon = tipoInfo?.icon
  const planes = Array.isArray(prestador?.planes_asignados) ? prestador.planes_asignados : []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Detalles del prestador</DialogTitle>
        </DialogHeader>
        {prestador && (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold">{prestador.nombre}</h3>
                {prestador.especialidad && (
                  <p className="text-sm text-muted-foreground">Especialidad: {prestador.especialidad}</p>
                )}
                {prestador.matricula && <p className="text-sm text-muted-foreground">Matrícula: {prestador.matricula}</p>}
              </div>
              <div className="flex flex-col items-end gap-1.5">
                {tipoInfo && TipoIcon && (
                  <Badge variant={tipoInfo.variant}>
                    <TipoIcon className="size-3" /> {tipoInfo.label}
                  </Badge>
                )}
                <Badge variant={prestador.estado ? 'success' : 'secondary'}>{prestador.estado ? 'Activo' : 'Inactivo'}</Badge>
              </div>
            </div>

            <Card>
              <CardHeader className="pb-2 text-sm font-semibold">Información de contacto</CardHeader>
              <CardContent className="grid gap-1.5 text-sm sm:grid-cols-2">
                {prestador.telefono && <div><span className="text-muted-foreground">Teléfono:</span> {prestador.telefono}</div>}
                {prestador.email && <div><span className="text-muted-foreground">Email:</span> {prestador.email}</div>}
                {prestador.direccion && <div><span className="text-muted-foreground">Dirección:</span> {prestador.direccion}</div>}
                {prestador.localidad && <div><span className="text-muted-foreground">Localidad:</span> {prestador.localidad}</div>}
                {prestador.provincia && <div><span className="text-muted-foreground">Provincia:</span> {prestador.provincia}</div>}
                {prestador.codigo_postal && <div><span className="text-muted-foreground">CP:</span> {prestador.codigo_postal}</div>}
              </CardContent>
            </Card>

            {planes.length > 0 && (
              <Card className="gap-0 py-0">
                <CardHeader className="border-b py-2.5 text-sm font-semibold">Planes asignados</CardHeader>
                <CardContent className="px-0 py-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plan</TableHead>
                        <TableHead>Tipo cobertura</TableHead>
                        <TableHead>% Cobertura</TableHead>
                        <TableHead>Copago</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {planes.map((plan) => (
                        <TableRow key={plan.id}>
                          <TableCell>{plan.plan_nombre}</TableCell>
                          <TableCell>
                            <Badge variant="info">{plan.tipo_cobertura}</Badge>
                          </TableCell>
                          <TableCell>{plan.porcentaje_cobertura}%</TableCell>
                          <TableCell>${plan.copago}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {prestador.observaciones && (
              <Card>
                <CardHeader className="pb-2 text-sm font-semibold">Observaciones</CardHeader>
                <CardContent className="text-sm">{prestador.observaciones}</CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="pb-2 text-sm font-semibold">Información del sistema</CardHeader>
              <CardContent className="grid gap-1.5 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Creado:</span> {formatearFecha(prestador.created_at)}
                </div>
                <div>
                  <span className="text-muted-foreground">Actualizado:</span> {formatearFecha(prestador.updated_at)}
                </div>
                {prestador.created_by_name && (
                  <div>
                    <span className="text-muted-foreground">Creado por:</span> {prestador.created_by_name}
                  </div>
                )}
                {prestador.updated_by_name && (
                  <div>
                    <span className="text-muted-foreground">Actualizado por:</span> {prestador.updated_by_name}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {prestador && (
            <Button
              onClick={() => {
                onOpenChange(false)
                onEdit(prestador)
              }}
            >
              <SquarePen /> Editar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
