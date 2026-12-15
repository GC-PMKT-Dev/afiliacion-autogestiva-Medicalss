type Variant = 'info' | 'warning' | 'default' | 'success' | 'destructive' | 'secondary'

const ESTADOS: Record<string, { variant: Variant; text: string }> = {
  asesor: { variant: 'info', text: 'Asesor' },
  supervisor: { variant: 'warning', text: 'Supervisor' },
  back_office: { variant: 'default', text: 'Back Office' },
  venta_cerrada: { variant: 'success', text: 'Venta Cerrada' },
  venta_rechazada: { variant: 'destructive', text: 'Venta Rechazada' },
  pendiente_revision: { variant: 'info', text: 'Asesor' },
  cerrada: { variant: 'success', text: 'Venta Cerrada' },
}

export function estadoBadgeInfo(estado: string) {
  return ESTADOS[estado] ?? { variant: 'secondary' as Variant, text: estado }
}
