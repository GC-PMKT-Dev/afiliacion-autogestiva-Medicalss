export interface Poliza {
  id: number
  numero_poliza: string
  estado: string
  prospecto_nombre: string
  prospecto_apellido: string
  prospecto_email: string
  vendedor: { nombre: string; apellido: string }
  supervisor: { nombre: string; apellido: string } | null
  plan_nombre: string
  pdf_hash: string | null
  total_documentos: number
  total_final: number
  created_at: string
  deleted_at: string | null
  urls?: { pdf?: string }
}

export interface FiltrosPolizas {
  estado: string
  vendedor_id: string
  supervisor_id: string
  plan: string
  desde: string
  hasta: string
  buscar: string
  incluir_eliminadas: boolean
}

export interface OpcionesFiltro {
  vendedores: { id: number; first_name: string; last_name: string }[]
  supervisores: { id: number; first_name: string; last_name: string }[]
  planes: { id: number; nombre: string }[]
  estados: string[]
}

export interface Documento {
  id: number
  integrante_index: number | null
  tamaño_bytes: number
  nombre_original: string
  tipo_mime: string
  created_at: string
}

export interface DocumentosData {
  numero_poliza?: string
  poliza_eliminada?: boolean
  titular?: { nombre: string; apellido: string; email: string }
  vendedor?: { nombre: string; apellido: string; email: string }
  supervisor?: { nombre: string; apellido: string; email: string } | null
  total_documentos?: number
  estadisticas_documentos?: {
    tipos_documento: number
    documentos_por_tipo: { tamaño_total: number }[]
  }
  documentos?: Record<string, Documento[]>
}
