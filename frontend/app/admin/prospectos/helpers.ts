export const estadosDisponibles = [
  'Lead',
  '1º Contacto',
  'WhatsApp enviado',
  'Llamada telefónica',
  'Conversación iniciada por WhatsApp',
  'Promoción aplicada',
  'Calificado Cotización',
  'Calificado Póliza',
  'Calificado Pago',
  'Póliza iniciada',
  'Póliza generada',
  'Póliza enviada a supervisor',
  'Póliza pendiente a firma',
  'Póliza firmada',
  'Venta',
  'Fuera de zona',
  'Fuera de edad',
  'Dato repetido',
  'Preexistencia',
  'Reafiliación',
  'No contesta',
  'prueba interna',
  'Ya es socio',
  'Busca otra Cobertura',
  'Teléfono erróneo',
  'No le interesa (económico)',
  'No le interesa cartilla',
  'No busca cobertura médica',
]

const estadoPorcentaje: Record<string, number> = {
  Lead: 10,
  '1º Contacto': 25,
  'WhatsApp enviado': 25,
  'Llamada telefónica': 25,
  'Conversación iniciada por WhatsApp': 35,
  'Promoción aplicada': 40,
  'Calificado Cotización': 50,
  'Calificado Póliza': 75,
  'Calificado Pago': 90,
  'Póliza iniciada': 91,
  'Póliza generada': 92,
  'Póliza enviada a supervisor': 94,
  'Póliza pendiente a firma': 96,
  'Póliza firmada': 98,
  Venta: 100,
}

export type EstadoBadgeVariant = 'success' | 'info' | 'warning' | 'default' | 'destructive'

export function getEstadoVariant(estado: string): EstadoBadgeVariant {
  const porcentaje = estadoPorcentaje[estado] ?? 0
  if (porcentaje === 100) return 'success'
  if (porcentaje >= 75) return 'info'
  if (porcentaje >= 50) return 'warning'
  if (porcentaje >= 25) return 'default'
  return 'destructive'
}

export function formatCurrency(amount: number | string) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(Number(amount) || 0)
}

export function getInfoPromocion(valor: number | string | null | undefined) {
  const num = parseFloat(String(valor ?? 0))
  const esIncremento = num < 0
  return {
    esIncremento,
    monto: esIncremento ? `+ ${formatCurrency(Math.abs(num))}` : formatCurrency(num),
    label: esIncremento ? 'Incremento' : 'Promoción',
    textClass: esIncremento ? 'text-destructive' : 'text-amber-600',
    badgeVariant: (esIncremento ? 'destructive' : 'warning') as EstadoBadgeVariant,
  }
}

export function getPlanColorClass(planNombre: string) {
  const colors: Record<string, string> = {
    Básico: 'bg-emerald-600',
    Intermedio: 'bg-amber-500',
    Premium: 'bg-destructive',
    'Súper Premium': 'bg-primary',
  }
  return colors[planNombre] ?? 'bg-secondary'
}

export function formatearFecha(fecha?: string | null): string {
  if (!fecha) return 'Sin fecha'
  try {
    if (typeof fecha === 'string' && /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.test(fecha)) {
      return fecha
    }
    if (typeof fecha === 'string') {
      const mIsoZ = fecha.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?Z$/)
      if (mIsoZ) {
        const [, y, m, d, hh, mm, ss] = mIsoZ
        return `${y}-${m}-${d} ${hh}:${mm}:${ss || '00'}`
      }
      const mDateOnly = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/)
      if (mDateOnly) {
        const [, y, m, d] = mDateOnly
        const dt = new Date(Number(y), Number(m) - 1, Number(d))
        return dt.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
      }
      const mDateTime = fecha.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/)
      if (mDateTime) {
        const [, y, m, d, hh, mm, ss] = mDateTime
        return `${y}-${m}-${d} ${hh}:${mm}:${ss}`
      }
    }
    const dt = new Date(fecha)
    if (isNaN(dt.getTime())) return 'Fecha inválida'
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`
  } catch {
    return 'Fecha inválida'
  }
}

export function getFechaPrincipal(p: {
  fecha_asignacion?: string | null
  fecha_estado?: string | null
  asignacion_fecha?: string | null
  fecha_registro?: string | null
}) {
  return p.fecha_asignacion || p.fecha_estado || p.asignacion_fecha || p.fecha_registro
}

export function getEstadoTexto(estado: string) {
  const estados: Record<string, string> = {
    entregado: 'Entregado',
    leido: 'Leído',
    enviado: 'Enviado',
    pendiente: 'Pendiente',
    fallido: 'Fallido',
  }
  return estados[estado] ?? estado
}

export function getTipoOrigen(tipo: string) {
  const tipos: Record<string, string> = { enviado: 'Enviado', recibido: 'Recibido', sistema: 'Sistema' }
  return tipos[tipo] ?? tipo
}
