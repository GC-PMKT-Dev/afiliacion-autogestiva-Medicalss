export interface Precio {
  id: number
  plan: string
  plan_id: number
  categoria_edad: string
  categoria_id: number
  tipo_familia: string
  tipo_familia_id: number
  precio: string | number
  anio: number
}

export interface Opcion {
  id: number
  nombre: string
}
