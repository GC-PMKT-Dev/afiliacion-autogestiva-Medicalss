import {
  FileText,
  Flame,
  Hourglass,
  LayoutDashboard,
  MessageCircle,
  MousePointerClick,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react'

export type BackofficeNavItem = {
  /** Etiqueta del sidebar. */
  title: string
  /** Título grande del topbar. */
  pageTitle: string
  /** Cola del breadcrumb (Workspace / …). */
  crumb: string
  href: string
  icon: LucideIcon
}

export const BACKOFFICE_NAV: BackofficeNavItem[] = [
  {
    title: 'Dashboard principal',
    pageTitle: 'Dashboard principal',
    crumb: 'Resumen',
    href: '/backoffice',
    icon: LayoutDashboard,
  },
  {
    title: 'Prospectos',
    pageTitle: 'Gestión de prospectos',
    crumb: 'Prospectos',
    href: '/backoffice/prospectos',
    icon: Target,
  },
  {
    title: 'Pólizas',
    pageTitle: 'Gestión de pólizas',
    crumb: 'Pólizas',
    href: '/backoffice/polizas',
    icon: FileText,
  },
  {
    title: 'Solicitudes en curso',
    pageTitle: 'Solicitudes en curso (autogestión)',
    crumb: 'Solicitudes en curso',
    href: '/backoffice/borradores',
    icon: Hourglass,
  },
  {
    title: 'Promociones',
    pageTitle: 'Gestión de promociones',
    crumb: 'Promociones',
    href: '/backoffice/promociones',
    icon: Sparkles,
  },
  {
    title: 'WhatsApp',
    pageTitle: 'WhatsApp',
    crumb: 'WhatsApp',
    href: '/backoffice/whatsapp',
    icon: MessageCircle,
  },
]

/** «Mapa de calor»: sólo para usuarios master (ver lib/master.ts). */
export const MAPA_CALIENTE_NAV: BackofficeNavItem = {
  title: 'Mapa de calor',
  pageTitle: 'Mapa de calor',
  crumb: 'Analítica',
  href: '/backoffice/mapa-caliente',
  icon: Flame,
}

/** «Mapa visual»: capturas de cada paso con las manchas de calor. Sólo master. */
export const MAPA_VISUAL_NAV: BackofficeNavItem = {
  title: 'Mapa visual',
  pageTitle: 'Mapa visual',
  crumb: 'Analítica',
  href: '/backoffice/mapa-visual',
  icon: MousePointerClick,
}

export function isActivePath(pathname: string, href: string) {
  if (href === '/backoffice') return pathname === '/backoffice'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Título y breadcrumb del topbar para la ruta actual. */
export function resolvePageMeta(pathname: string) {
  const item = [...BACKOFFICE_NAV, MAPA_CALIENTE_NAV, MAPA_VISUAL_NAV].find((nav) => isActivePath(pathname, nav.href))
  if (!item) return { title: 'Back office', crumb: 'Back office' }

  return { title: item.pageTitle, crumb: item.crumb }
}
