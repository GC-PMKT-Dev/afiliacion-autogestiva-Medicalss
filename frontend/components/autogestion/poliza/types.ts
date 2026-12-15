import type { CuestionarioMap } from './preguntasSalud'
import type { DocValor } from '@/lib/poliza-borrador'
import { NACIONALIDAD_DEFAULT } from '@/lib/nacionalidades'

// Claves snake_case a propósito: es el mismo contrato que ya usa
// polizaVendedorController.actualizarPoliza (camposPermitidos) y que lee el
// template del PDF — no el camelCase que usa el modelo de referencia del bot.
export interface DatosPersonales {
  nombre: string
  apellido: string
  dni: string
  cuil: string
  fecha_nacimiento: string
  edad: string
  sexo: string
  email: string
  telefono: string
  estado_civil: string
  nacionalidad: string
  obra_social: string
  obra_social_otra: string
  tipo_afiliacion: string
  empresa_razon_social: string
  empresa_cuit: string
  empresa_direccion: string
  empresa_codigo_postal: string
  empresa_localidad: string
  empresa_telefono: string
  direccion: string
  numero: string
  piso: string
  dpto: string
  cod_postal: string
  localidad: string
  forma_pago: string
  peso: string
  altura: string
  /** Campos de info fiscal que el titular marcó como "No lo sé" (lista separada por comas). */
  fiscal_desconoce: string
}

export const emptyDatosPersonales: DatosPersonales = {
  nombre: '',
  apellido: '',
  dni: '',
  cuil: '',
  fecha_nacimiento: '',
  edad: '',
  sexo: '',
  email: '',
  telefono: '',
  estado_civil: '',
  nacionalidad: NACIONALIDAD_DEFAULT,
  obra_social: '',
  obra_social_otra: '',
  tipo_afiliacion: '1',
  empresa_razon_social: '',
  empresa_cuit: '',
  empresa_direccion: '',
  empresa_codigo_postal: '',
  empresa_localidad: '',
  empresa_telefono: '',
  direccion: '',
  numero: '',
  piso: '',
  dpto: '',
  cod_postal: '',
  localidad: '',
  forma_pago: '',
  peso: '',
  altura: '',
  fiscal_desconoce: '',
}

export interface IntegranteForm {
  id: string
  nombre: string
  apellido: string
  vinculo: string
  dni: string
  cuil: string
  fecha_nacimiento: string
  edad: string
  /**
   * Edad con la que se cotizó (integrantes que vienen de la cotización). Si
   * está, la edad queda fija y la fecha de nacimiento debe coincidir con ella;
   * si no (integrante agregado a mano), la edad se calcula de la fecha.
   */
  edadCotizada?: string
  sexo: string
  nacionalidad: string
  email: string
  peso: string
  altura: string
  /** Archivo local sin guardar, documento ya guardado en el borrador, o vacío. */
  dniFrente: DocValor
  dniDorso: DocValor
  reciboSueldo: DocValor
}

export interface SaludPersona {
  id: string
  nombre: string
  esMujer: boolean
  cuestionario: CuestionarioMap
  /**
   * Respuesta a nivel sección ("¿Antecedentes?") por id de grupo: true = SÍ,
   * false = NO, ausente = sin responder. Opcional por borradores viejos (ahí se
   * deriva de las respuestas). No viaja al backend: sólo maneja la UI.
   */
  grupos?: Record<string, boolean>
  cobertura: string
  coberturaFechaDesde: string
  coberturaFechaHasta: string
  coberturaMotivoBaja: string
  medicacion: string
  datosAdicionales: string
  medicoTratante: string
  institucionesAnteriores: string
  menstruacion: {
    corresponde: 'si' | 'no'
    fecha: string
    detalle: string
  }
}

export interface PolizaFormState {
  datosPersonales: DatosPersonales
  dniFrenteTitular: File | null
  dniDorsoTitular: File | null
  reciboSueldoTitular: File | null
  integrantes: IntegranteForm[]
  salud: SaludPersona[]
  referenciaNombre: string
  referenciaRelacion: string
  referenciaTelefono: string
  terminosAceptados: boolean
}
