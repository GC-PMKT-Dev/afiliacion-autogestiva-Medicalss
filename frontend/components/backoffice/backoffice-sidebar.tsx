'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import { BACKOFFICE_NAV, MAPA_CALIENTE_NAV, MAPA_VISUAL_NAV, isActivePath, type BackofficeNavItem } from '@/components/backoffice/nav'
import {
  UserAvatar,
  UserMenuContent,
  fullName,
  roleLabel,
} from '@/components/backoffice/user-menu'
import { useAuth } from '@/lib/auth-context'
import { useEsMaster } from '@/lib/master'

export function BackofficeSidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const esMaster = useEsMaster()

  const renderItem = (item: BackofficeNavItem) => {
    const active = isActivePath(pathname, item.href)
    return (
      <SidebarMenuItem key={item.href}>
        <SidebarMenuButton
          isActive={active}
          tooltip={item.title}
          className="h-10 gap-3 rounded-[9px] px-3 text-[13px] data-active:bg-primary/10 data-active:font-medium data-active:text-foreground dark:data-active:bg-primary/20 dark:data-active:text-foreground"
          render={<Link href={item.href} />}
        >
          <item.icon />
          <span className="truncate">{item.title}</span>
          {active && (
            <span className="ml-auto size-1.5 shrink-0 rounded-full bg-primary ring-3 ring-primary/25 group-data-[collapsible=icon]:hidden" />
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-4 pb-5 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:justify-center">
          <div className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
            <BarChart3 className="size-[19px]" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-[15px] font-semibold tracking-[-0.02em] leading-none">
              Nexo
            </span>
            <span className="mt-1 truncate text-[11px] text-muted-foreground">
              Panel back office
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="px-3 group-data-[collapsible=icon]:px-2">
          <SidebarGroupLabel className="h-auto px-3 pb-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">{BACKOFFICE_NAV.map(renderItem)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {esMaster && (
          <SidebarGroup className="px-3 group-data-[collapsible=icon]:px-2">
            <SidebarGroupLabel className="h-auto px-3 pb-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Analítica
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {renderItem(MAPA_CALIENTE_NAV)}
                {renderItem(MAPA_VISUAL_NAV)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="gap-3 px-3 pb-4 group-data-[collapsible=icon]:px-2">
        <SidebarSeparator className="mx-0" />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Menú de usuario"
                className="flex w-full items-center gap-2.5 rounded-[9px] px-1.5 py-1 text-left transition-colors hover:bg-sidebar-accent group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              />
            }
          >
            <UserAvatar user={user} />
            <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-xs font-semibold text-sidebar-foreground">
                {fullName(user)}
              </span>
              <span className="mt-0.5 truncate text-[10px] text-muted-foreground">
                {roleLabel(user)}
              </span>
            </div>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <UserMenuContent align="start" side="top" />
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
