import { Building2, FlaskConical, Hospital, Pill, Settings } from 'lucide-react'

export const TIPOS_PRESTADOR = [
  { value: 'medico', label: 'Médico', icon: Building2, variant: 'default' as const },
  { value: 'clinica', label: 'Clínica', icon: Hospital, variant: 'success' as const },
  { value: 'laboratorio', label: 'Laboratorio', icon: FlaskConical, variant: 'info' as const },
  { value: 'farmacia', label: 'Farmacia', icon: Pill, variant: 'warning' as const },
  { value: 'otro', label: 'Otro', icon: Settings, variant: 'secondary' as const },
]

export function getTipoPrestadorInfo(tipo: string) {
  return TIPOS_PRESTADOR.find((t) => t.value === tipo) ?? TIPOS_PRESTADOR[4]
}

export interface PlanAsignado {
  id: number
  plan_nombre: string
  tipo_cobertura: string
  porcentaje_cobertura: number
  copago: number
}

export interface Prestador {
  id: number
  nombre: string
  especialidad: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  localidad: string | null
  provincia: string | null
  codigo_postal: string | null
  matricula: string | null
  tipo_prestador: string
  estado: boolean | number
  observaciones: string | null
  planes_asignados?: number | PlanAsignado[]
  created_at?: string
  updated_at?: string
  created_by_name?: string
  updated_by_name?: string
}

export interface PrestadorFormData {
  nombre: string
  especialidad: string
  telefono: string
  email: string
  direccion: string
  localidad: string
  provincia: string
  codigo_postal: string
  matricula: string
  tipo_prestador: string
  estado: boolean
  observaciones: string
}

export const emptyPrestadorForm: PrestadorFormData = {
  nombre: '',
  especialidad: '',
  telefono: '',
  email: '',
  direccion: '',
  localidad: '',
  provincia: '',
  codigo_postal: '',
  matricula: '',
  tipo_prestador: 'medico',
  estado: true,
  observaciones: '',
}
