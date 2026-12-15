import { Badge } from '@/components/ui/badge'

export function SupervisorStatusBadge({ isEnabled, lastLogin }: { isEnabled: boolean; lastLogin: string | null }) {
  if (!isEnabled) return <Badge variant="destructive">Inactivo</Badge>

  const daysSinceLogin = lastLogin ? Math.floor((Date.now() - new Date(lastLogin).getTime()) / (1000 * 60 * 60 * 24)) : 999

  if (daysSinceLogin > 7) return <Badge variant="warning">Inactivo 7+ días</Badge>
  if (daysSinceLogin > 3) return <Badge variant="info">Activo</Badge>
  return <Badge variant="success">Muy activo</Badge>
}

export function formatDate(dateString: string | null) {
  if (!dateString) return 'Nunca'
  return new Date(dateString).toLocaleDateString('es-AR')
}
