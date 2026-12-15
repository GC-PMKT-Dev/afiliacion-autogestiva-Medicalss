export type EstadoConversacionRecontacto = 'esperando_respuesta' | 'abierta' | 'cerrada'

export interface ConversacionRecontactoBO {
  id: number
  prospecto_id: number
  telefono: string
  estado: EstadoConversacionRecontacto
  ultima_actividad: string
  created_at: string
  prospecto_nombre: string | null
  prospecto_apellido: string | null
  usuario_nombre: string | null
  usuario_apellido: string | null
  ultimo_mensaje: string | null
  ultimo_mensaje_direccion: 'saliente' | 'entrante' | null
  total_mensajes: number
}

export interface MensajeRecontactoBO {
  id: number
  conversacion_id: number
  mensaje: string
  direccion: 'saliente' | 'entrante'
  origen: 'recontacto' | 'backoffice' | 'prospecto'
  usuario_id: number | null
  usuario_nombre: string | null
  usuario_apellido: string | null
  twilio_message_sid: string | null
  estado_entrega: 'pendiente' | 'enviado' | 'entregado' | 'leido' | 'fallido'
  error_detalle: string | null
  /** Adjunto entrante ya descargado (audio, imagen…). */
  archivo_url?: string | null
  archivo_tipo?: string | null
  created_at: string
}
