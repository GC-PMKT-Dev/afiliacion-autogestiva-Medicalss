'use client'

import { useEffect, useState } from 'react'
import { User, MapPin, Briefcase, HeartPulse } from 'lucide-react'
import { FieldLabelSmall } from '@/components/autogestion/chrome'
import { LocalidadSelect } from '@/components/autogestion/LocalidadSelect'
import { MEDIOS_PAGO, labelConDescuento } from '@/lib/medios-pago'
import { PField, PSelect, PSection } from './fields'
import { BadgeFaltan, useFocoCampo, type CampoFaltante, type SolicitudFoco } from './faltantes'
import { FechaNacimientoField, fechaNacCoincideEdad } from './fecha-nacimiento'
import { CuilEditable, cuilValido, sincronizarCuilConDni } from './cuil'
import { NACIONALIDADES_GRUPOS } from '@/lib/nacionalidades'
import type { DatosPersonales } from './types'

export const SEXO_OPTS = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'femenino', label: 'Femenino' },
  { value: 'otro', label: 'Otro' },
]

export const ESTADO_CIVIL_OPTS = [
  { value: 'soltero', label: 'Soltero/a' },
  { value: 'casado', label: 'Casado/a' },
  { value: 'divorciado', label: 'Divorciado/a' },
  { value: 'viudo', label: 'Viudo/a' },
  { value: 'union_libre', label: 'Unión libre' },
]

const OBRA_SOCIAL_OPTS = [
  { value: 'OSDEPYM', label: 'OSDEPYM' },
  { value: 'OSTVLA', label: 'OSTVLA' },
  { value: 'OSFE', label: 'OSFE' },
  { value: 'Otra', label: 'Otra (completar manual)' },
]

const PESO_MAX = 120
const ALTURA_MAX = 220

export const TIPO_AFILIACION_LABELS: Record<string, string> = {
  '1': 'Particular',
  '2': 'Relación de dependencia',
  '3': 'Monotributo',
}

export function PasoDatos({
  value,
  onChange,
  descuentoFormaPago,
  mostrarErrores = false,
  foco,
  fechaNacLibre = false,
}: {
  value: DatosPersonales
  onChange: (d: DatosPersonales) => void
  /** Descuento (fracción) que la cotización aplicó por la forma de pago elegida. */
  descuentoFormaPago?: number | null
  /** Se intentó avanzar con datos pendientes: se marcan los que faltan. */
  mostrarErrores?: boolean
  /** Campo al que llevar el foco (lo pide la página). */
  foco?: SolicitudFoco | null
  /** Backoffice: la fecha de nacimiento no se valida contra la edad cotizada. */
  fechaNacLibre?: boolean
}) {
  const set = <K extends keyof DatosPersonales>(field: K, v: DatosPersonales[K]) =>
    onChange({ ...value, [field]: v })

  // #4 — acordeón: al abrir una sección, se cierra la anterior.
  const [seccionAbierta, setSeccionAbierta] = useState('Datos personales del titular')
  const seccionProps = (titulo: string) => ({
    open: seccionAbierta === titulo,
    onToggle: () => setSeccionAbierta((s) => (s === titulo ? '' : titulo)),
  })

  // #7 — campos de info fiscal marcados como "No lo sé".
  const desconocidos = (value.fiscal_desconoce || '').split(',').filter(Boolean)
  const desconoce = (k: string) => desconocidos.includes(k)
  const toggleDesconoce = (k: string) => {
    const s = new Set(desconocidos)
    const marca = !s.has(k)
    marca ? s.add(k) : s.delete(k)
    onChange({ ...value, fiscal_desconoce: [...s].join(','), ...(marca ? { [k]: '' } : {}) })
  }

  // #2 — forma de pago: viene del cotizador/flow y define el descuento; no se edita.
  const formaPagoBloqueada = !!value.forma_pago
  // El % mostrado es el que quedó aplicado en la cotización (no el vigente hoy).
  const formaPagoOpts = MEDIOS_PAGO.map((m) => ({
    value: m.value,
    label:
      m.value === value.forma_pago && descuentoFormaPago
        ? labelConDescuento({ ...m, descuento: descuentoFormaPago })
        : m.label,
  }))

  // El medio del CUIL sigue al DNI: si cambia el DNI se reescribe, conservando
  // el prefijo y el verificador que haya cargado la persona (no se autocompletan).
  useEffect(() => {
    const actualizado = sincronizarCuilConDni(value.cuil, value.dni)
    if (actualizado !== value.cuil) set('cuil', actualizado)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.dni])

  const esParticular = value.tipo_afiliacion === '1'
  const esRelacionDependencia = value.tipo_afiliacion === '2'

  // Obligatorios pendientes: se marcan en rojo recién después de intentar avanzar.
  const faltantes = faltantesDatos(value, fechaNacLibre)
  const falta = (campo: keyof DatosPersonales) => mostrarErrores && faltantes.some((f) => f.id === idCampo(campo))
  const marca = (campo: keyof DatosPersonales) => ({ id: idCampo(campo), invalid: falta(campo) })
  const badgeSeccion = (seccion: string) => {
    const n = mostrarErrores ? faltantes.filter((f) => f.meta?.seccion === seccion).length : 0
    return n > 0 ? <BadgeFaltan n={n} /> : undefined
  }
  // Al pedir foco se abre la sección (acordeón) que contiene el campo.
  useFocoCampo(foco, (id) => {
    const seccion = faltantesDatos(value, fechaNacLibre).find((f) => f.id === id)?.meta?.seccion
    if (seccion) setSeccionAbierta(seccion)
  })

  return (
    <div className="space-y-4">
      <p className="text-sm text-brand-muted">
        Completá cada sección; podés abrirlas y cerrarlas. Si falta algún dato obligatorio, al tocar «Siguiente» te
        marcamos cuál es y te llevamos a completarlo.
      </p>

      <PSection
        title="Datos personales del titular"
        icon={<User className="h-4 w-4" />}
        badge={badgeSeccion('Datos personales del titular')}
        {...seccionProps('Datos personales del titular')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PField {...marca('nombre')} label="Nombre" value={value.nombre} onChange={(v) => set('nombre', v)} required />
          <PField {...marca('apellido')} label="Apellido" value={value.apellido} onChange={(v) => set('apellido', v)} required />
          <PField
            {...marca('dni')}
            label="DNI"
            value={value.dni}
            onChange={(v) => set('dni', v.replace(/\D/g, ''))}
            placeholder="Sin puntos"
            required
          />
          <CuilEditable {...marca('cuil')} dni={value.dni} cuil={value.cuil} onChange={(v) => set('cuil', v)} />
          {/* La edad viene del cotizador: la fecha sólo se acepta si es coherente con ella (salvo fechaNacLibre). */}
          <FechaNacimientoField
            {...marca('fecha_nacimiento')}
            value={value.fecha_nacimiento}
            edad={fechaNacLibre ? '' : value.edad}
            onChange={(v) => set('fecha_nacimiento', v)}
          />
          <PField label="Edad" value={value.edad} onChange={() => {}} disabled />
          <PField {...marca('email')} label="Email" type="email" value={value.email} onChange={(v) => set('email', v)} required />
          <PField label="Teléfono" type="tel" value={value.telefono} onChange={() => {}} disabled />
          <PSelect
            {...marca('estado_civil')}
            label="Estado civil"
            value={value.estado_civil}
            onChange={(v) => set('estado_civil', v)}
            options={ESTADO_CIVIL_OPTS}
            required
          />
          <PSelect
            {...marca('nacionalidad')}
            label="Nacionalidad"
            value={value.nacionalidad}
            onChange={(v) => set('nacionalidad', v)}
            grupos={NACIONALIDADES_GRUPOS}
            required
          />
        </div>
      </PSection>

      <PSection
        title="Datos físicos"
        icon={<HeartPulse className="h-4 w-4" />}
        badge={badgeSeccion('Datos físicos')}
        {...seccionProps('Datos físicos')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PSelect {...marca('sexo')} label="Sexo" value={value.sexo} onChange={(v) => set('sexo', v)} options={SEXO_OPTS} required />
          <PField
            {...marca('peso')}
            label={`Peso (kg) — máx. ${PESO_MAX}`}
            type="number"
            max={String(PESO_MAX)}
            value={value.peso}
            onChange={(v) => set('peso', v)}
            error={falta('peso') && value.peso ? `Ingresá un peso entre 1 y ${PESO_MAX} kg.` : undefined}
            required
          />
          <PField
            {...marca('altura')}
            label={`Altura (cm) — máx. ${ALTURA_MAX}`}
            type="number"
            max={String(ALTURA_MAX)}
            value={value.altura}
            onChange={(v) => set('altura', v)}
            error={falta('altura') && value.altura ? `Ingresá una altura entre 1 y ${ALTURA_MAX} cm.` : undefined}
            required
          />
        </div>
      </PSection>

      <PSection title="Domicilio" icon={<MapPin className="h-4 w-4" />} badge={badgeSeccion('Domicilio')} {...seccionProps('Domicilio')}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <PField {...marca('direccion')} label="Calle" value={value.direccion} onChange={(v) => set('direccion', v)} required className="sm:col-span-2" />
          <PField {...marca('numero')} label="Número" value={value.numero} onChange={(v) => set('numero', v.replace(/\D/g, ''))} required />
          <PField label="Piso" value={value.piso} onChange={(v) => set('piso', v)} />
          <PField label="Depto" value={value.dpto} onChange={(v) => set('dpto', v)} />
          <PField {...marca('cod_postal')} label="Código postal" value={value.cod_postal} onChange={(v) => set('cod_postal', v)} required />
          <LocalidadSelect
            {...marca('localidad')}
            label="Localidad"
            defaultValue={value.localidad}
            required
            onResolved={(loc) => set('localidad', loc)}
          />
        </div>
      </PSection>

      <PSection
        title="Información fiscal y de pago"
        icon={<Briefcase className="h-4 w-4" />}
        badge={badgeSeccion('Información fiscal y de pago')}
        {...seccionProps('Información fiscal y de pago')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <FieldLabelSmall>Tipo de afiliación</FieldLabelSmall>
            <div className="rounded-brand bg-surface-1 px-4 py-3 text-sm font-medium text-ink">
              {TIPO_AFILIACION_LABELS[value.tipo_afiliacion] ?? '—'}
            </div>
          </div>
          <div>
            <PSelect
              {...marca('forma_pago')}
              label="Forma de pago"
              value={value.forma_pago}
              onChange={(v) => set('forma_pago', v)}
              options={formaPagoOpts}
              disabled={formaPagoBloqueada}
              required
            />
            {formaPagoBloqueada && (
              <p className="mt-1 text-[11px] text-brand-muted">Elegida al cotizar; define el descuento de tu cuota.</p>
            )}
          </div>

          {!esParticular && (
            <>
              <div>
                <PSelect
                  {...marca('obra_social')}
                  label="Obra social anterior"
                  value={value.obra_social}
                  onChange={(v) => set('obra_social', v)}
                  options={OBRA_SOCIAL_OPTS}
                  disabled={desconoce('obra_social')}
                  required
                />
                <NoLoSe marcado={desconoce('obra_social')} onToggle={() => toggleDesconoce('obra_social')} />
              </div>
              {value.obra_social === 'Otra' && !desconoce('obra_social') && (
                <div>
                  <PField
                    label="Especificá la obra social"
                    value={value.obra_social_otra}
                    onChange={(v) => set('obra_social_otra', v)}
                    disabled={desconoce('obra_social_otra')}
                    required
                  />
                  <NoLoSe marcado={desconoce('obra_social_otra')} onToggle={() => toggleDesconoce('obra_social_otra')} />
                </div>
              )}
            </>
          )}
        </div>

        {esRelacionDependencia && (
          <div className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['empresa_razon_social', 'Razón social del empleador', true, false],
                ['empresa_cuit', 'CUIT del empleador', true, true],
                ['empresa_direccion', 'Dirección del empleador', false, false],
                ['empresa_codigo_postal', 'Código postal del empleador', false, false],
                ['empresa_localidad', 'Localidad del empleador', false, false],
                ['empresa_telefono', 'Teléfono del empleador', false, true],
              ] as [keyof DatosPersonales, string, boolean, boolean][]
            ).map(([campo, label, req, soloDigitos]) => (
              <div key={campo}>
                <PField
                  {...marca(campo)}
                  label={label}
                  value={value[campo]}
                  onChange={(v) => set(campo, soloDigitos ? v.replace(/\D/g, '') : v)}
                  disabled={desconoce(campo)}
                  required={req}
                />
                <NoLoSe marcado={desconoce(campo)} onToggle={() => toggleDesconoce(campo)} />
              </div>
            ))}
          </div>
        )}
      </PSection>

    </div>
  )
}

function NoLoSe({ marcado, onToggle }: { marcado: boolean; onToggle: () => void }) {
  return (
    <label className="mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-brand-muted">
      <input type="checkbox" checked={marcado} onChange={onToggle} className="h-3.5 w-3.5 accent-brand-cta" />
      No lo sé
    </label>
  )
}

// Campos obligatorios por sección, en orden de pantalla.
function seccionesRequeridas(value: DatosPersonales): { seccion: string; campos: (keyof DatosPersonales)[] }[] {
  const desc = (value.fiscal_desconoce || '').split(',').filter(Boolean)
  const fiscal: (keyof DatosPersonales)[] = ['forma_pago']
  if (value.tipo_afiliacion !== '1') fiscal.push('obra_social')
  if (value.tipo_afiliacion === '2') fiscal.push('empresa_razon_social', 'empresa_cuit')
  // Los campos marcados "No lo sé" dejan de ser obligatorios.
  const fiscalFiltrado = fiscal.filter((f) => !desc.includes(f))
  return [
    {
      seccion: 'Datos personales del titular',
      campos: ['nombre', 'apellido', 'dni', 'cuil', 'fecha_nacimiento', 'email', 'estado_civil', 'nacionalidad'],
    },
    { seccion: 'Datos físicos', campos: ['sexo', 'peso', 'altura'] },
    { seccion: 'Domicilio', campos: ['direccion', 'numero', 'cod_postal', 'localidad'] },
    { seccion: 'Información fiscal y de pago', campos: fiscalFiltrado },
  ]
}

const idCampo = (campo: keyof DatosPersonales) => `dp-${campo}`

const LABEL_CAMPO: Partial<Record<keyof DatosPersonales, string>> = {
  nombre: 'Nombre',
  apellido: 'Apellido',
  dni: 'DNI',
  cuil: 'CUIL',
  fecha_nacimiento: 'Fecha de nacimiento',
  email: 'Email',
  estado_civil: 'Estado civil',
  nacionalidad: 'Nacionalidad',
  sexo: 'Sexo',
  peso: 'Peso',
  altura: 'Altura',
  direccion: 'Calle',
  numero: 'Número',
  cod_postal: 'Código postal',
  localidad: 'Localidad',
  forma_pago: 'Forma de pago',
  obra_social: 'Obra social anterior',
  empresa_razon_social: 'Razón social del empleador',
  empresa_cuit: 'CUIT del empleador',
}

/** ¿El campo obligatorio está completo y es válido? */
function campoDatosOk(value: DatosPersonales, campo: keyof DatosPersonales, fechaNacLibre = false): boolean {
  const v = value[campo]
  if (campo === 'cuil') return cuilValido(value.cuil)
  if (campo === 'fecha_nacimiento') return fechaNacCoincideEdad(value.fecha_nacimiento, fechaNacLibre ? '' : value.edad)
  if (campo === 'peso') return Number(v) > 0 && Number(v) <= PESO_MAX
  if (campo === 'altura') return Number(v) > 0 && Number(v) <= ALTURA_MAX
  return Boolean(v && v.length > 0)
}

/** Obligatorios pendientes del paso, en orden de pantalla. */
export function faltantesDatos(value: DatosPersonales, fechaNacLibre = false): CampoFaltante[] {
  return seccionesRequeridas(value).flatMap(({ seccion, campos }) =>
    campos
      .filter((campo) => !campoDatosOk(value, campo, fechaNacLibre))
      .map((campo) => ({ id: idCampo(campo), label: LABEL_CAMPO[campo] ?? String(campo), grupo: seccion, meta: { seccion } })),
  )
}

export function pasoDatosCompleto(value: DatosPersonales): boolean {
  return faltantesDatos(value).length === 0
}

/** Campos obligatorios completos y válidos del paso (para el % del borrador). */
export function progresoDatos(value: DatosPersonales): { hechos: number; total: number } {
  let hechos = 0
  let total = 0
  for (const { campos } of seccionesRequeridas(value)) {
    for (const campo of campos) {
      total++
      if (campoDatosOk(value, campo)) hechos++
    }
  }
  return { hechos, total }
}
