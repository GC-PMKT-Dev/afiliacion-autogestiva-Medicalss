'use client'

import { LogOut } from 'lucide-react'
import {
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/lib/auth-context'
import { ROLES } from '@/lib/config'
import type { AuthUser } from '@/lib/auth-storage'
import { cn } from '@/lib/utils'

const ROLE_LABELS: Record<number, string> = {
  [ROLES.VENDEDOR]: 'Vendedor',
  [ROLES.SUPERVISOR]: 'Supervisor',
  [ROLES.ADMIN]: 'Administrador',
  [ROLES.BACK_OFFICE]: 'Back office',
  [ROLES.ADMINISTRATIVO]: 'Administrativo',
}

export function initials(user: AuthUser | null) {
  if (!user) return 'U'
  return `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase() || 'U'
}

export function fullName(user: AuthUser | null) {
  return user ? `${user.firstName} ${user.lastName}`.trim() : 'Usuario'
}

export function roleLabel(user: AuthUser | null) {
  return (user && ROLE_LABELS[user.role]) || 'Back office'
}

/** Círculo con las iniciales — el `.avatar` del template. */
export function UserAvatar({
  className,
  user,
}: {
  className?: string
  user: AuthUser | null
}) {
  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground',
        className,
      )}
    >
      {initials(user)}
    </span>
  )
}

/** Contenido compartido por el menú del topbar y el del pie del sidebar. */
export function UserMenuContent({
  align = 'end',
  side = 'bottom',
}: {
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom'
}) {
  const { user, logout } = useAuth()

  return (
    <DropdownMenuContent align={align} side={side} className="w-56">
      <div className="flex items-center gap-2.5 p-2">
        <UserAvatar user={user} className="size-8 text-[11px]" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{fullName(user)}</span>
          <span className="truncate text-xs text-muted-foreground">{user?.email}</span>
        </div>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem variant="destructive" onClick={() => logout()}>
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  )
}
