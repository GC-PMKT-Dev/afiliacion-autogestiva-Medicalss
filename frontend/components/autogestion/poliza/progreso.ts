import { progresoDatos } from './PasoDatos'
import { progresoIntegrantes, type DocExtraTitular } from './PasoIntegrantes'
import { progresoSalud } from './PasoSalud'
import type { DocValor } from '@/lib/poliza-borrador'
import type { DatosPersonales, IntegranteForm, SaludPersona } from './types'

// Porcentaje completado de la solicitud, para el borrador ("vas por el 65%").
// Cada paso pesa según su esfuerzo; adentro, la fracción de lo obligatorio que
// ya está completo. 100% sólo si todo está listo para generar la solicitud.
const PESOS = { datos: 30, integrantes: 25, salud: 35, confirmacion: 10 }

export interface ProgresoInput {
  datosPersonales: DatosPersonales
  docExtraTitular: DocExtraTitular | null
  dniFrenteTitular: DocValor
  dniDorsoTitular: DocValor
  reciboSueldoTitular: DocValor
  integrantes: IntegranteForm[]
  salud: SaludPersona[]
  terminosAceptados: boolean
}

// Sin nada obligatorio en el paso (p.ej. titular solo; los documentos son
// opcionales) el paso cuenta como completo.
const fraccion = ({ hechos, total }: { hechos: number; total: number }) => (total > 0 ? hechos / total : 1)

export function calcularProgresoPoliza(input: ProgresoInput): number {
  const fDatos = fraccion(progresoDatos(input.datosPersonales))
  // Los documentos son opcionales: el paso de integrantes sólo mide sus datos.
  const fIntegrantes = fraccion(progresoIntegrantes(input.integrantes))
  // Sin personas todavía = no llegó al paso de salud.
  const fSalud = input.salud.length > 0 ? fraccion(progresoSalud(input.salud)) : 0
  const fConfirmacion = input.terminosAceptados ? 1 : 0

  const completo = fDatos === 1 && fIntegrantes === 1 && fSalud === 1 && fConfirmacion === 1
  if (completo) return 100
  const total =
    PESOS.datos * fDatos + PESOS.integrantes * fIntegrantes + PESOS.salud * fSalud + PESOS.confirmacion * fConfirmacion
  return Math.min(99, Math.floor(total))
}

export interface SeccionProgreso {
  hechos: number
  total: number
  porcentaje: number
}

export type ProgresoDetalle = Record<'datos' | 'integrantes' | 'salud' | 'confirmacion' | 'documentos', SeccionProgreso>

const seccion = ({ hechos, total }: { hechos: number; total: number }): SeccionProgreso => ({
  hechos,
  total,
  porcentaje: total > 0 ? Math.floor((hechos / total) * 100) : 100,
})

/**
 * Avance por sección, con las mismas reglas que calcularProgresoPoliza. Se
 * guarda con el borrador para el backoffice. Documentos: cargados sobre los
 * esperables (son opcionales y no suman al porcentaje general).
 */
export function detalleProgresoPoliza(input: ProgresoInput): ProgresoDetalle {
  const docs: DocValor[] = [input.dniFrenteTitular, input.dniDorsoTitular]
  if (input.docExtraTitular) docs.push(input.reciboSueldoTitular)
  for (const i of input.integrantes) {
    docs.push(i.dniFrente, i.dniDorso)
    if (i.vinculo === 'pareja/conyuge') docs.push(i.reciboSueldo)
  }
  return {
    datos: seccion(progresoDatos(input.datosPersonales)),
    integrantes: seccion(progresoIntegrantes(input.integrantes)),
    salud: input.salud.length > 0 ? seccion(progresoSalud(input.salud)) : { hechos: 0, total: 0, porcentaje: 0 },
    confirmacion: { hechos: input.terminosAceptados ? 1 : 0, total: 1, porcentaje: input.terminosAceptados ? 100 : 0 },
    documentos: seccion({ hechos: docs.filter(Boolean).length, total: docs.length }),
  }
}
