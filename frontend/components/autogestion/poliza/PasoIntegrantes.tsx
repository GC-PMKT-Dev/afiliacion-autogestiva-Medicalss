'use client'

import { useState, type ReactNode } from 'react'
import { Plus, Trash2, Users, FileText, CheckCircle2, Lock } from 'lucide-react'
import { BadgeFaltan, useFocoCampo, type CampoFaltante, type SolicitudFoco } from './faltantes'
import { SectionCard, SectionHeaderIcon, FieldLabelSmall } from '@/components/autogestion/chrome'
import { PField, PSelect, FileField, PSection } from './fields'
import { FechaNacimientoField, fechaNacCoincideEdad } from './fecha-nacimiento'
import { CuilEditable, cuilValido, sincronizarCuilConDni } from './cuil'
import type { IntegranteForm } from './types'
import type { DocValor } from '@/lib/poliza-borrador'

import { NACIONALIDADES_GRUPOS, NACIONALIDAD_DEFAULT } from '@/lib/nacionalidades'

const SEXO_OPTS = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'femenino', label: 'Femenino' },
  { value: 'otro', label: 'Otro' },
]

export const VINCULO_OPTS = [
  { value: 'pareja/conyuge', label: 'Cónyuge' },
  { value: 'hijo/a', label: 'Hijo/a' },
  { value: 'familiar a cargo', label: 'Familiar a cargo' },
]

function calcularEdad(fechaNacimiento: string): string {
  if (!fechaNacimiento) return ''
  const hoy = new Date()
  const nacimiento = new Date(fechaNacimiento)
  let edad = hoy.getFullYear() - nacimiento.getFullYear()
  const mes = hoy.getMonth() - nacimiento.getMonth()
  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) edad--
  return edad >= 0 ? String(edad) : ''
}

/** Documento extra del titular según el tipo de afiliación (recibo o constancia AFIP). */
export interface DocExtraTitular {
  tipo: 'recibo_sueldo' | 'constancia_afip'
  label: string
}

/** Ranura de documento del paso (titular: integranteId/integranteIndex en null). */
export interface SlotDocumento {
  label: string
  tipo: 'dni_frente' | 'dni_dorso' | 'recibo_sueldo' | 'constancia_afip'
  integranteId: string | null
  integranteIndex: number | null
}

export function PasoIntegrantes({
  docExtraTitular,
  dniFrenteTitular,
  dniDorsoTitular,
  reciboSueldoTitular,
  onChangeTitularDoc,
  integrantes,
  onChangeIntegrantes,
  cotizoIndividual,
  mostrarErrores = false,
  foco,
  renderDocumento,
  fechaNacLibre = false,
}: {
  docExtraTitular: DocExtraTitular | null
  dniFrenteTitular: DocValor
  dniDorsoTitular: DocValor
  reciboSueldoTitular: DocValor
  onChangeTitularDoc: (campo: 'dniFrenteTitular' | 'dniDorsoTitular' | 'reciboSueldoTitular', file: File | null) => void
  integrantes: IntegranteForm[]
  onChangeIntegrantes: (integrantes: IntegranteForm[]) => void
  /** La cotización fue para un plan individual: no se puede agregar grupo familiar. */
  cotizoIndividual?: boolean
  /** Se intentó avanzar con datos pendientes: se marcan los que faltan. */
  mostrarErrores?: boolean
  /** Campo al que llevar el foco (lo pide la página). */
  foco?: SolicitudFoco | null
  /**
   * Reemplaza el FileField del borrador por otro control (el backoffice muestra
   * los documentos ya guardados en la póliza). Sin esto se usa FileField.
   */
  renderDocumento?: (slot: SlotDocumento) => ReactNode
  /** Backoffice: la fecha de nacimiento no se valida contra la edad cotizada. */
  fechaNacLibre?: boolean
}) {
  // Integrantes colapsados a mano; al pedir foco sobre uno, se vuelve a abrir.
  const [cerrados, setCerrados] = useState<string[]>([])
  const faltantes = faltantesIntegrantes(integrantes, fechaNacLibre)
  const marca = (integranteId: string, campo: string) => {
    const id = idCampoIntegrante(integranteId, campo)
    return { id, invalid: mostrarErrores && faltantes.some((f) => f.id === id) }
  }
  const nFaltanDe = (integranteId: string) =>
    mostrarErrores ? faltantes.filter((f) => f.meta?.integranteId === integranteId).length : 0
  const toggleIntegrante = (integranteId: string) =>
    setCerrados((prev) => (prev.includes(integranteId) ? prev.filter((x) => x !== integranteId) : [...prev, integranteId]))
  useFocoCampo(foco, (id) => {
    const integranteId = faltantesIntegrantes(integrantes, fechaNacLibre).find((f) => f.id === id)?.meta?.integranteId
    if (integranteId) setCerrados((prev) => prev.filter((x) => x !== integranteId))
  })

  const updateIntegrante = (id: string, patch: Partial<IntegranteForm>) => {
    onChangeIntegrantes(
      integrantes.map((i) => {
        if (i.id !== id) return i
        const next = { ...i, ...patch }
        // Igual que el titular: el medio del CUIL sigue al DNI; prefijo y
        // verificador los carga la persona.
        if (patch.dni !== undefined) next.cuil = sincronizarCuilConDni(next.cuil, next.dni)
        // La edad cotizada no se pisa: la fecha tiene que coincidir con ella.
        // Sólo un integrante agregado a mano toma la edad de la fecha.
        if (patch.fecha_nacimiento !== undefined && !next.edadCotizada) next.edad = calcularEdad(next.fecha_nacimiento)
        return next
      }),
    )
  }

  const addIntegrante = () => {
    onChangeIntegrantes([
      ...integrantes,
      {
        id: `nuevo-${Date.now()}`,
        nombre: '',
        apellido: '',
        vinculo: 'familiar a cargo',
        dni: '',
        cuil: '',
        fecha_nacimiento: '',
        edad: '',
        sexo: '',
        nacionalidad: NACIONALIDAD_DEFAULT,
        email: '',
        peso: '',
        altura: '',
        dniFrente: null,
        dniDorso: null,
        reciboSueldo: null,
      },
    ])
  }

  const removeIntegrante = (id: string) => onChangeIntegrantes(integrantes.filter((i) => i.id !== id))


  return (
    <div className="space-y-5">
      <SectionCard>
        <SectionHeaderIcon
          icon={<FileText className="h-4 w-4" />}
          title="Documentación del titular (opcional)"
          subtitle="Podés subirla ahora o más tarde desde la página de estado de tu solicitud."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {renderDocumento ? (
            <>
              {renderDocumento({ label: 'DNI frente', tipo: 'dni_frente', integranteId: null, integranteIndex: null })}
              {renderDocumento({ label: 'DNI dorso', tipo: 'dni_dorso', integranteId: null, integranteIndex: null })}
              {docExtraTitular &&
                renderDocumento({ label: docExtraTitular.label, tipo: docExtraTitular.tipo, integranteId: null, integranteIndex: null })}
            </>
          ) : (
            <>
              <FileField label="DNI frente" value={dniFrenteTitular} onChange={(f) => onChangeTitularDoc('dniFrenteTitular', f)} />
              <FileField label="DNI dorso" value={dniDorsoTitular} onChange={(f) => onChangeTitularDoc('dniDorsoTitular', f)} />
              {docExtraTitular && (
                <FileField
                  label={docExtraTitular.label}
                  value={reciboSueldoTitular}
                  onChange={(f) => onChangeTitularDoc('reciboSueldoTitular', f)}
                />
              )}
            </>
          )}
        </div>
      </SectionCard>

      <div className="flex items-center justify-between">
        <SectionHeaderIcon icon={<Users className="h-4 w-4" />} title="Grupo familiar" />
        {!cotizoIndividual && (
          <button
            type="button"
            onClick={addIntegrante}
            className="flex items-center gap-1.5 text-sm font-medium text-brand-text transition-colors hover:text-brand"
          >
            <Plus className="h-4 w-4" />
            Agregar integrante
          </button>
        )}
      </div>

      {cotizoIndividual ? (
        <div className="flex items-start gap-3 rounded-brand-lg border border-dashed border-line bg-surface-1 p-5 text-brand-muted opacity-80">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">No podés agregar integrantes</p>
            <p>
              Cotizaste para un <strong>plan individual</strong>. Para incluir a tu grupo familiar
              necesitás generar una cotización nueva para grupo familiar.
            </p>
          </div>
        </div>
      ) : (
        integrantes.length === 0 && (
          <p className="text-sm text-brand-muted">Cobertura individual, sin integrantes.</p>
        )
      )}

      {!cotizoIndividual && integrantes.map((integrante, index) => (
        <PSection
          key={integrante.id}
          title={`${integrante.nombre || `Integrante ${index + 1}`} ${integrante.apellido || ''}`.trim()}
          ocultarTitulo
          icon={integranteCompleto(integrante) ? <CheckCircle2 className="h-4 w-4" /> : <span>{index + 1}</span>}
          badge={nFaltanDe(integrante.id) > 0 ? <BadgeFaltan n={nFaltanDe(integrante.id)} /> : undefined}
          open={!cerrados.includes(integrante.id)}
          onToggle={() => toggleIntegrante(integrante.id)}
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => removeIntegrante(integrante.id)}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-500/70 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Quitar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <PField {...marca(integrante.id, 'nombre')} label="Nombre" value={integrante.nombre} onChange={(v) => updateIntegrante(integrante.id, { nombre: v })} required />
            <PField {...marca(integrante.id, 'apellido')} label="Apellido" value={integrante.apellido} onChange={(v) => updateIntegrante(integrante.id, { apellido: v })} required />
            <PSelect label="Vínculo" value={integrante.vinculo} onChange={(v) => updateIntegrante(integrante.id, { vinculo: v })} options={VINCULO_OPTS} required />
            <PField
              {...marca(integrante.id, 'dni')}
              label="DNI"
              value={integrante.dni}
              onChange={(v) => updateIntegrante(integrante.id, { dni: v.replace(/\D/g, '') })}
              placeholder="Sin puntos"
              required
            />
            <CuilEditable
              {...marca(integrante.id, 'cuil')}
              dni={integrante.dni}
              cuil={integrante.cuil}
              onChange={(v) => updateIntegrante(integrante.id, { cuil: v })}
            />
            <PSelect {...marca(integrante.id, 'sexo')} label="Sexo" value={integrante.sexo} onChange={(v) => updateIntegrante(integrante.id, { sexo: v })} options={SEXO_OPTS} required />
            <FechaNacimientoField
              {...marca(integrante.id, 'fecha_nacimiento')}
              value={integrante.fecha_nacimiento}
              edad={fechaNacLibre ? '' : integrante.edadCotizada ?? ''}
              onChange={(v) => updateIntegrante(integrante.id, { fecha_nacimiento: v })}
            />
            <PField label="Edad" value={integrante.edad} onChange={() => {}} disabled />
            <PSelect
              {...marca(integrante.id, 'nacionalidad')}
              label="Nacionalidad"
              value={integrante.nacionalidad}
              onChange={(v) => updateIntegrante(integrante.id, { nacionalidad: v })}
              grupos={NACIONALIDADES_GRUPOS}
              required
            />
            <PField label="Email" type="email" value={integrante.email} onChange={(v) => updateIntegrante(integrante.id, { email: v })} />
            <PField {...marca(integrante.id, 'peso')} label="Peso (kg)" type="number" value={integrante.peso} onChange={(v) => updateIntegrante(integrante.id, { peso: v })} required />
            <PField {...marca(integrante.id, 'altura')} label="Altura (cm)" type="number" value={integrante.altura} onChange={(v) => updateIntegrante(integrante.id, { altura: v })} required />
          </div>

          <div className="border-t border-line pt-5">
            <FieldLabelSmall>Documentación (opcional)</FieldLabelSmall>
            <p className="text-[11px] text-brand-muted">Podés subirla ahora o más tarde desde la página de estado.</p>
            <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {renderDocumento ? (
                <>
                  {renderDocumento({ label: 'DNI frente', tipo: 'dni_frente', integranteId: integrante.id, integranteIndex: index })}
                  {renderDocumento({ label: 'DNI dorso', tipo: 'dni_dorso', integranteId: integrante.id, integranteIndex: index })}
                  {integrante.vinculo === 'pareja/conyuge' &&
                    renderDocumento({ label: 'Recibo de sueldo', tipo: 'recibo_sueldo', integranteId: integrante.id, integranteIndex: index })}
                </>
              ) : (
                <>
                  <FileField label="DNI frente" value={integrante.dniFrente} onChange={(f) => updateIntegrante(integrante.id, { dniFrente: f })} />
                  <FileField label="DNI dorso" value={integrante.dniDorso} onChange={(f) => updateIntegrante(integrante.id, { dniDorso: f })} />
                  {integrante.vinculo === 'pareja/conyuge' && (
                    <FileField label="Recibo de sueldo" value={integrante.reciboSueldo} onChange={(f) => updateIntegrante(integrante.id, { reciboSueldo: f })} />
                  )}
                </>
              )}
            </div>
          </div>
        </PSection>
      ))}
    </div>
  )
}

export function pasoIntegrantesCompleto(
  docExtraTitular: DocExtraTitular | null,
  dniFrenteTitular: DocValor,
  dniDorsoTitular: DocValor,
  reciboSueldoTitular: DocValor,
  integrantes: IntegranteForm[],
): boolean {
  // La documentación es opcional (se puede completar después desde la página de
  // estado): el paso sólo exige los datos de los integrantes. Los parámetros de
  // documentos se mantienen para no cambiar la firma que usa la página.
  void docExtraTitular
  void dniFrenteTitular
  void dniDorsoTitular
  void reciboSueldoTitular
  return integrantes.every(integranteCompleto)
}

const idCampoIntegrante = (integranteId: string, campo: string) => `int-${integranteId}-${campo}`

// Obligatorios de cada integrante, en orden de pantalla. Los documentos son
// opcionales: no figuran.
function chequeosIntegrante(i: IntegranteForm, fechaNacLibre = false): [campo: string, label: string, ok: boolean][] {
  return [
    ['nombre', 'Nombre', !!i.nombre],
    ['apellido', 'Apellido', !!i.apellido],
    ['dni', 'DNI', !!i.dni],
    ['cuil', 'CUIL', cuilValido(i.cuil)],
    ['sexo', 'Sexo', !!i.sexo],
    ['fecha_nacimiento', 'Fecha de nacimiento', fechaNacCoincideEdad(i.fecha_nacimiento, fechaNacLibre ? '' : i.edadCotizada ?? '')],
    ['nacionalidad', 'Nacionalidad', !!i.nacionalidad],
    ['peso', 'Peso', !!i.peso],
    ['altura', 'Altura', !!i.altura],
  ]
}

/** Obligatorios pendientes de los integrantes, en orden de pantalla. */
export function faltantesIntegrantes(integrantes: IntegranteForm[], fechaNacLibre = false): CampoFaltante[] {
  return integrantes.flatMap((i, index) => {
    const grupo = `${i.nombre} ${i.apellido}`.trim() || `Integrante ${index + 1}`
    return chequeosIntegrante(i, fechaNacLibre)
      .filter(([, , ok]) => !ok)
      .map(([campo, label]) => ({ id: idCampoIntegrante(i.id, campo), label, grupo, meta: { integranteId: i.id } }))
  })
}

/** Datos obligatorios completos del paso (para el % del borrador). */
export function progresoIntegrantes(integrantes: IntegranteForm[]): { hechos: number; total: number } {
  const checks = integrantes.flatMap((i) => chequeosIntegrante(i))
  return { hechos: checks.filter(([, , ok]) => ok).length, total: checks.length }
}

function integranteCompleto(i: IntegranteForm): boolean {
  return chequeosIntegrante(i).every(([, , ok]) => ok)
}
