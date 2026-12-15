'use client'

import { usePathname } from 'next/navigation'
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ThemeToggle } from '@/components/theme-toggle'
import { BackofficeSearch } from '@/components/backoffice/backoffice-search'
import { resolvePageMeta } from '@/components/backoffice/nav'
import { UserAvatar, UserMenuContent } from '@/components/backoffice/user-menu'
import { useAuth } from '@/lib/auth-context'

export function BackofficeHeader() {
  const { user } = useAuth()
  const pathname = usePathname()
  const { title, crumb } = resolvePageMeta(pathname)

  return (
    <header className="sticky top-0 z-30 flex h-[70px] shrink-0 items-center gap-3 border-b bg-background/80 px-3 backdrop-blur-md md:px-6">
      <SidebarTrigger className="text-muted-foreground" />
      <Separator orientation="vertical" className="mr-1 hidden h-5 sm:block" />

      <div className="min-w-0">
        <span className="block truncate text-[10px] text-muted-foreground">
          Workspace / {crumb}
        </span>
        <h1 className="mt-0.5 truncate text-base font-semibold tracking-[-0.02em]">
          {title}
        </h1>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <BackofficeSearch />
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
            <UserAvatar user={user} />
          </DropdownMenuTrigger>
          <UserMenuContent align="end" />
        </DropdownMenu>
      </div>
    </header>
  )
}
