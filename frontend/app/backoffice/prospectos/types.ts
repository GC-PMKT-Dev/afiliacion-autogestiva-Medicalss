export interface ProspectoBO {
  id: number
  nombre: string
  apellido: string
  edad: number | null
  localidad: string | null
  correo: string | null
  numero_contacto: string | null
  /** Validó su WhatsApp con el código (cuenta de autogestión vinculada). */
  whatsapp_verificado?: number | null
  whatsapp_opt_in?: boolean
  origen: string | null
  estado: string
  asignacion_comentario?: string | null
  fecha_hora_registro: string | null
  fecha_registro: string | null
  cotizaciones_count: number
  polizas_count: number
  acciones_count: number
  ultima_accion: string | null
}

export interface EstadoFiltroOpcion {
  estado: string
  count: number
}

export interface OpcionesFiltrosBO {
  estados: EstadoFiltroOpcion[]
}

export interface EstadisticasBO {
  total_prospectos: number
  prospectos_hoy: number
  con_cotizaciones: number
  con_polizas: number
  ventas: number
  whatsapp_activo: number
}

export interface HistorialItemBO {
  accion: string
  descripcion?: string
  fecha: string
  usuario?: string
}

export interface MensajeWhatsAppBO {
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
