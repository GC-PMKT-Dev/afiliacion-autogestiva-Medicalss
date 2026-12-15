'use client'

import { usePathname } from 'next/navigation'
import { LogOut } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'

function initials(firstName: string, lastName: string) {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase() || 'U'
}

const TITLES: Record<string, string> = {
  '/admin': 'Dashboard métricas',
  '/admin/usuarios': 'Usuarios',
  '/admin/vendedores': 'Vendedores',
  '/admin/administrativos': 'Administrativos',
  '/admin/supervisores': 'Supervisores',
  '/admin/prospectos': 'Prospectos',
  '/admin/polizas': 'Pólizas',
  '/admin/promociones': 'Promociones',
  '/admin/refritos': 'Refritos',
  '/admin/reasignaciones': 'Reasignación automática',
  '/admin/prestadores': 'Prestadores',
  '/admin/precios': 'Lista de precios',
  '/admin/monotributo': 'Monotributo',
}

export function AdminHeader() {
  const { user, logout } = useAuth()
  const pathname = usePathname()
  const title = TITLES[pathname] ?? 'Panel administrador'

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md md:px-4">
      <SidebarTrigger className="text-muted-foreground" />
      <Separator orientation="vertical" className="mr-1 hidden h-5 sm:block" />
      <h1 className="text-sm font-medium">{title}</h1>

      <div className="ml-auto flex items-center gap-1.5">
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Menú de usuario"
                className="ml-0.5"
              />
            }
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {user ? initials(user.firstName, user.lastName) : 'U'}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="flex items-center gap-2.5 p-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {user ? initials(user.firstName, user.lastName) : 'U'}
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {user ? `${user.firstName} ${user.lastName}` : 'Usuario'}
                </span>
                <span className="text-xs text-muted-foreground">{user?.email}</span>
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
        </DropdownMenu>
      </div>
    </header>
  )
}
