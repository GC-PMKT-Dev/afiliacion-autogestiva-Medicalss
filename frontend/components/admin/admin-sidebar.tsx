'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ArrowLeftRight,
  BadgePercent,
  BookUser,
  Building2,
  ClipboardList,
  DollarSign,
  FileSignature,
  Flame,
  MousePointerClick,
  LineChart,
  Presentation,
  Receipt,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { useEsMaster } from '@/lib/master'

const gestionNav = [
  { title: 'Dashboard métricas', href: '/admin', icon: LineChart },
  { title: 'Usuarios', href: '/admin/usuarios', icon: Users },
  { title: 'Vendedores', href: '/admin/vendedores', icon: UserCog },
  { title: 'Administrativos', href: '/admin/administrativos', icon: UsersRound },
  { title: 'Supervisores', href: '/admin/supervisores', icon: Presentation },
]

const comercialNav = [
  { title: 'Prospectos', href: '/admin/prospectos', icon: BookUser },
  { title: 'Pólizas', href: '/admin/polizas', icon: FileSignature },
  { title: 'Promociones', href: '/admin/promociones', icon: BadgePercent },
  { title: 'Refritos', href: '/admin/refritos', icon: ClipboardList },
  { title: 'Reasignación automática', href: '/admin/reasignaciones', icon: ArrowLeftRight },
]

const analiticaNav = [
  { title: 'Mapa de calor', href: '/admin/mapa-caliente', icon: Flame },
  { title: 'Mapa visual', href: '/admin/mapa-visual', icon: MousePointerClick },
]

const configNav = [
  { title: 'Prestadores', href: '/admin/prestadores', icon: Building2 },
  { title: 'Lista de precios', href: '/admin/precios', icon: DollarSign },
  { title: 'Monotributo', href: '/admin/monotributo', icon: Receipt },
]

function isActivePath(pathname: string, href: string) {
  if (href === '/admin') return pathname === '/admin'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AdminSidebar() {
  const pathname = usePathname()
  // «Mapa de calor» (métricas del funnel de autogestión): sólo usuarios master.
  const esMaster = useEsMaster()

  const renderGroup = (
    label: string,
    items: { title: string; href: string; icon: typeof Users }[],
  ) => (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const active = isActivePath(pathname, item.href)
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.title}
                  render={<Link href={item.href} />}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-1 py-1.5 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold leading-none">Nexo</span>
            <span className="text-xs text-muted-foreground">Panel administrador</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {renderGroup('Gestión', gestionNav)}
        {renderGroup('Comercial', comercialNav)}
        {renderGroup('Configuración', configNav)}
        {esMaster && renderGroup('Analítica', analiticaNav)}
      </SidebarContent>
    </Sidebar>
  )
}
