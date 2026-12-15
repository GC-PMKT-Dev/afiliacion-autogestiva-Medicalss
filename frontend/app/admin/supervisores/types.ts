export interface Supervisor {
  id: number
  first_name: string
  last_name: string
  email: string
  phone_number?: string | null
  is_enabled: boolean
  last_login: string | null
  created_at?: string
  total_vendedores: number
  vendedores_activos: number
}

export interface VendedorSinSupervisor {
  id: number
  first_name: string
  last_name: string
  email: string
  is_enabled: boolean
}

export interface VendedorEquipo {
  id: number
  first_name: string
  last_name: string
  email: string
  is_enabled: boolean
  last_login: string | null
  total_prospectos: number
  ventas_realizadas: number
  prospectos_activos: number
  categoria_nombre: string | null
}

export interface SupervisorDetalles {
  supervisor: Supervisor
  vendedores: VendedorEquipo[]
}
