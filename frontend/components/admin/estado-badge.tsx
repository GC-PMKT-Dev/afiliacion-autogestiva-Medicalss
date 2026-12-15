import { Badge } from '@/components/ui/badge'
import { getEstadoConfig } from '@/lib/estados-helper'

export function EstadoBadge({ estado, comentario }: { estado: string; comentario?: string | null }) {
  const cfg = getEstadoConfig(estado, comentario)
  if (cfg.color) {
    return (
      <Badge style={{ backgroundColor: cfg.color, color: cfg.textColor ?? '#fff', borderColor: 'transparent' }}>
        {cfg.text}
      </Badge>
    )
  }
  return <Badge variant={cfg.variant}>{cfg.text}</Badge>
}
