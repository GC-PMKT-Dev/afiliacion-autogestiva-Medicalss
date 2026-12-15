export interface Prospecto {
  id: number
  nombre: string
  apellido: string
  edad: number | null
  fecha_nacimiento: string | null
  telefono: string | null
  /** Validó su WhatsApp con el código (cuenta de autogestión vinculada). */
  whatsapp_verificado?: number | null
  email: string
  provincia: string | null
  localidad: string | null
  estado: string
  notas: string | null
  vendedor_id: number | null
  vendedor_nombre: string | null
  vendedor_apellido: string | null
  vendedor?: string
  es_reciclado?: boolean
  fecha_asignacion: string | null
  fecha_estado: string | null
  asignacion_fecha: string | null
  fecha_registro: string | null
}

export interface HistorialEvento {
  accion: string
  descripcion: string
  fecha: string
  usuario?: string
}

export interface CotizacionDetalle {
  id: number
  persona: string
  vinculo: string
  edad: number
  tipo_afiliacion?: string
  tipo_afiliacion_completo?: string
  categoria_monotributo?: string
  categoria_monotributo_aporte?: number
  precio_base: number
  descuento_aporte: number
  descuento_promocion: number
  promocion_aplicada?: string
  precio_final: number
}

export interface Cotizacion {
  id: number
  plan_nombre: string
  tipo_afiliacion_nombre?: string
  total_bruto: number
  total_descuento_aporte: number
  total_descuento_promocion: number
  total_final: number
  anio: number
  fecha: string
  detalles: CotizacionDetalle[]
}

export interface VendedorSimple {
  id: number
  first_name: string
  last_name: string
  email: string
}

export interface MensajeWhatsApp {
  id: number
  tipo: 'enviado' | 'recibido' | 'sistema'
  origen?: string
  vendedor_nombre?: string
  vendedor_apellido?: string
  contenido: string
  archivo_url?: string
  archivo_tipo?: string
  archivo_nombre?: string
  archivo_tamaño?: number
  fecha_envio: string
  estado?: string
}

export interface ConversacionWhatsApp {
  id: number
  estado: string
}
