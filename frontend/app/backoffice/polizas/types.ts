export interface Poliza {
  id: number
  numero_poliza: string
  numero_poliza_oficial: string | null
  estado: string
  estado_firma: string | null
  fecha_envio_firma: string | null
  fecha_firma: string | null
  /** doc_uuid del último documento firmado en VaFirma. */
  referencia_vafirma?: string | null
  requiere_auditoria_medica: number
  prospecto_id: number
  prospecto_nombre: string
  prospecto_apellido: string
  prospecto_telefono: string
  prospecto_email: string | null
  plan_nombre: string
  anio_plan: number | null
  total_final: number
  pdf_hash: string | null
  created_at: string
  urls?: { pdf?: string }
  /** true = solicitud de afiliación online (sin vendedor + prospecto self-service). */
  es_autogestion?: boolean
  origen?: string | null
}

export interface FiltrosPolizas {
  estado: string
  plan: string
  estado_firma: string
  origen: string
  desde: string
  hasta: string
  buscar: string
  orden: string
}

export interface OpcionesFiltro {
  planes: string[]
  estados: string[]
}

export interface Documento {
  id: number
  nombre_original: string
  tipo_mime: string
  tamaño_bytes: number
  fecha_subida: string
  observaciones?: string
}

export interface Conversacion {
  id: number
  numero_conversacion: string
  estado: string
  telefono_cliente: string
  total_mensajes: number
  mensajes_no_leidos: number
  created_at: string
  ultimo_mensaje?: { contenido: string }
}

export interface HistorialEstado {
  id: number
  estado_anterior: string
  estado_nuevo: string
  fecha: string
  motivo: string | null
  usuario?: { nombre: string; apellido: string; email: string }
}
