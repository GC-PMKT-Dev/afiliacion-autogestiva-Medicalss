'use client'

import { CalendarDays, IdCard, Pencil } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { roleLabel, type Usuario } from './roles'

function formatearFecha(fecha?: string | null) {
  if (!fecha) return 'No disponible'
  const date = new Date(fecha)
  if (isNaN(date.getTime())) return 'Fecha inválida'
  return date.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function UserDetailDialog({
  open,
  onOpenChange,
  user,
  onEdit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: Usuario | null
  onEdit: (user: Usuario) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Detalles del usuario</DialogTitle>
        </DialogHeader>
        {user && (
          <div className="space-y-5">
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary">
                <IdCard className="size-4" /> Información general
              </h4>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">ID:</span> {user.id}
                </div>
                <div>
                  <span className="text-muted-foreground">Rol:</span>{' '}
                  <Badge variant="outline">{roleLabel(user.role)}</Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Nombre completo:</span> {user.first_name} {user.last_name}
                </div>
                <div>
                  <span className="text-muted-foreground">Estado:</span>{' '}
                  <Badge variant={user.is_enabled ? 'success' : 'secondary'}>
                    {user.is_enabled ? 'Habilitado' : 'Deshabilitado'}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Email:</span> {user.email}
                </div>
                <div>
                  <span className="text-muted-foreground">Email verificado:</span>{' '}
                  <Badge variant={user.verified ? 'success' : 'warning'}>
                    {user.verified ? 'Verificado' : 'Pendiente'}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Teléfono:</span> {user.phone_number ?? 'No disponible'}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary">
                <CalendarDays className="size-4" /> Fechas importantes
              </h4>
              <div className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Creación:</span> {formatearFecha(user.created_at)}
                </div>
                {user.updated_at && (
                  <div>
                    <span className="text-muted-foreground">Última actualización:</span>{' '}
                    {formatearFecha(user.updated_at)}
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground">Último login:</span>{' '}
                  {user.last_login ? formatearFecha(user.last_login) : 'Nunca ha iniciado sesión'}
                </div>
              </div>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {user && (
            <Button
              onClick={() => {
                onOpenChange(false)
                onEdit(user)
              }}
            >
              <Pencil /> Editar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
