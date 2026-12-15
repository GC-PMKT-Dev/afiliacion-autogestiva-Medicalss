import { BadgeCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

/**
 * Etiqueta «WhatsApp verificado»: el prospecto validó su número con el código
 * que se manda por WhatsApp (cuenta de autogestión vinculada). El dato viene
 * de las listas de prospectos como `whatsapp_verificado` (0/1/null).
 */
export function WhatsappVerificadoBadge({ verificado }: { verificado?: number | boolean | null }) {
  if (!verificado) return null
  return (
    <Badge variant="success" className="gap-1" title="Validó su número con el código de WhatsApp">
      <BadgeCheck className="size-3" /> WhatsApp verificado
    </Badge>
  )
}
