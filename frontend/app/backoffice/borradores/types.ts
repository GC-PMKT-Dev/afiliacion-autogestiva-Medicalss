export interface BorradorCliente {
  nombre: string
  apellido: string
  dni: string
  telefono: string
  correo: string
  localidad: string | null
  ultimo_acceso_at: string | null
}

export interface SeccionProgreso {
  hechos: number
  total: number
  porcentaje: number
}

export type ProgresoDetalle = Record<'datos' | 'integrantes' | 'salud' | 'confirmacion' | 'documentos', SeccionProgreso>

export interface Borrador {
  id: number
  cliente_id: number
  prospecto_id: number | null
  cotizacion_id: number | null
  cliente: BorradorCliente
  plan_nombre: string | null
  total_final: number | null
  medio_pago: string | null
  progreso: number
  progreso_detalle: ProgresoDetalle | null
  paso: number | null
  integrantes: number
  documentos: number
  terminos_aceptados: boolean
  dias_inactivo: number
  created_at: string
  updated_at: string
}

export interface BorradorDocumento {
  id: number
  slot: string
  nombre_original: string
  tipo_mime: string
  tamano_bytes: number
  created_at: string
}

export interface CotizacionDetalle {
  persona: string
  vinculo: string
  edad: number
  precio_final: number
}

/** Detalle de una solicitud en curso: `documentos` acá es la lista completa, no el conteo. */
export interface BorradorDetalle extends Omit<Borrador, 'documentos'> {
  datos: Record<string, any>
  documentos: BorradorDocumento[]
  cotizacion_detalles: CotizacionDetalle[]
}

export interface FiltrosBorradores {
  buscar: string
  paso: string
  tramo: string
  actividad: string
  desde: string
  hasta: string
  orden: string
}

export interface BorradoresMetricas {
  activos: number
  progreso_promedio: number
  listos: number
  inactivos: number
  activos_24h: number
  dias_inactividad: number
  por_tramo: { tramo: string; cantidad: number }[]
  por_paso: { paso: number; cantidad: number }[]
  por_seccion: Record<string, number | null>
  enviadas: number
  tasa_finalizacion: number | null
}

export const PASO_LABEL: Record<number, string> = {
  1: 'Datos personales',
  2: 'Integrantes',
  3: 'Declaración de salud',
  4: 'Confirmación',
}

export const SECCION_LABEL: Record<string, string> = {
  datos: 'Datos personales',
  integrantes: 'Integrantes',
  salud: 'Declaración de salud',
  confirmacion: 'Confirmación',
  documentos: 'Documentos',
}
