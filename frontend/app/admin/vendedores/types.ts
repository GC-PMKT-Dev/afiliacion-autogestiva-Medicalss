export interface Vendedor {
  id: number
  first_name: string
  last_name: string
  email: string
  phone_number: string | null
  is_enabled: boolean
  supervisor_id: number | null
  categoria_id: number | null
  categoria_nombre: string | null
  categoria_prioridad: number | null
  total_prospectos: number
}

export interface Supervisor {
  id: number
  first_name: string
  last_name: string
  is_enabled: boolean
  total_vendedores: number
}

export interface Categoria {
  id: number
  nombre: string
  prioridad: number
  activa: boolean
}

export interface Prospecto {
  id: number
  nombre: string
  apellido: string
  numero_contacto: string
  correo: string
  estado: string
  comentario?: string | null
  fecha_asignacion: string | null
  origen?: string | null
}

export interface Metricas {
  totalVendedores: number
  vendedoresActivos: number
  vendedoresSinSupervisor: number
  supervisioresActivos: number
}
