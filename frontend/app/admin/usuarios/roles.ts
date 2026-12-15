export const ROLES = [
  { value: 1, label: 'Vendedor' },
  { value: 2, label: 'Supervisor' },
  { value: 3, label: 'Administrador' },
  { value: 4, label: 'Back Office' },
  { value: 5, label: 'Administrativo' },
] as const

export function roleLabel(role: number) {
  return ROLES.find((r) => r.value === role)?.label ?? 'Desconocido'
}

export interface Usuario {
  id: number
  first_name: string
  last_name: string
  email: string
  phone_number: string | null
  role: number
  is_enabled: boolean
  verified: boolean
  created_at: string
  updated_at?: string
  last_login?: string
}
