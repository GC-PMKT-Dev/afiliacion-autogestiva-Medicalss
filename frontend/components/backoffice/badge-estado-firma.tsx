import { CheckCircle2, Clock, TriangleAlert, XCircle, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

/** Píldora suave del template: fondo teñido, texto chico y semibold. */
const PILL = 'h-6 gap-1.5 px-2.5 text-[11px] font-semibold'

const CONFIG: Record<
  string,
  { variant: 'warning' | 'success' | 'destructive' | 'secondary'; icon: LucideIcon; texto: string; title: string }
> = {
  pending: {
    variant: 'warning',
    icon: Clock,
    texto: 'Pendiente de firma',
    title: 'La póliza fue enviada y está esperando la firma del prospecto',
  },
  signed: {
    variant: 'success',
    icon: CheckCircle2,
    texto: 'Póliza firmada',
    title: 'La póliza ha sido firmada exitosamente por el prospecto',
  },
  rejected: {
    variant: 'destructive',
    icon: XCircle,
    texto: 'Firma rechazada',
    title: 'El prospecto rechazó la firma de la póliza',
  },
  expired: {
    variant: 'secondary',
    icon: TriangleAlert,
    texto: 'Firma expirada',
    title: 'El plazo para firmar la póliza ha expirado',
  },
}

export function BadgeEstadoFirma({ estadoFirma }: { estadoFirma?: string | null }) {
  if (!estadoFirma) return null
  const config = CONFIG[estadoFirma]
  if (!config)
    return (
      <Badge variant="secondary" className={PILL}>
        Estado desconocido
      </Badge>
    )
  const Icon = config.icon
  return (
    <Badge variant={config.variant} title={config.title} className={PILL}>
      <Icon className="size-3" /> {config.texto}
    </Badge>
  )
}
