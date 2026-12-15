export interface EstadisticasRefritos {
  total_refritos: number
  pendientes: number
  contactados: number
  ventas: number
  sin_contacto: number
  desglose_por_estado: { estado: string; total: number; visible_refrito: number }[]
}

export interface RefritoListado {
  id: number
  nombre: string
  apellido: string
  numero_contacto: string
  correo: string
  localidad: string
  estado: string
  id_vendedor: number
  vendedor: string
  fecha_asignacion: string
  comentario: string | null
  total_intentos: number
}

export interface VendedorConRefritos {
  id: number
  nombre?: string
  apellido?: string
  first_name: string
  last_name: string
  totalRefritos: number
  refritos: { estado: string }[]
}

export interface ReporteVendedor {
  first_name: string
  last_name: string
  total_asignaciones: number
  visible_actual: number
  en_cola: number
  no_contesta: number
  otros_estados: number
}

export interface HistorialItem {
  fecha_asignacion: string
  vendedor: string | null
  estado: string
  comentario: string | null
}
