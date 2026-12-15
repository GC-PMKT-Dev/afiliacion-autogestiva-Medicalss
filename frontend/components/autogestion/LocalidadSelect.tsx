'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { MapPin, ChevronDown, Loader2, AlertCircle } from 'lucide-react'
import { FieldLabelSmall, inputClass, inputClasses } from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { useGoogleMaps } from '@/hooks/use-google-maps'

export interface LocalidadMeta {
  /** Partido canónico ('CABA', 'La Matanza', ...) — lo que se guarda en la DB. */
  partido: string
  /** Provincia del partido ('Buenos Aires' o 'Ciudad Autónoma de Buenos Aires'). */
  provincia: string
}

type Zona = { partido: string; provincia: string }

type LocalidadFieldProps = {
  label?: string
  defaultValue?: string
  /** localidad = '' cuando no hay selección válida; meta = null en ese caso. */
  onResolved: (localidad: string, meta: LocalidadMeta | null) => void
  required?: boolean
  id?: string
  className?: string
  /** Obligatorio sin completar (se marca al intentar avanzar). */
  invalid?: boolean
  /** Clases del input (por defecto, las del funnel: inputClasses). */
  clasesInput?: (invalid?: boolean) => string
}

const ZONA_ERROR =
  'Por ahora la afiliación online está disponible solo en CABA y el Gran Buenos Aires.'

// Espejo de PARTIDOS_AMBA de backend/config/partidosBuenosAires.js. Se usa SOLO
// como fallback si GET /clientes/localidades no responde: la afiliación no puede
// quedar bloqueada por una request fallida (el backend revalida la zona igual).
// Si cambia la cobertura, la fuente de verdad es el config del backend.
const FALLBACK_ZONAS: Zona[] = [
  { partido: 'CABA', provincia: 'Ciudad Autónoma de Buenos Aires' },
  ...[
    'Almirante Brown', 'Avellaneda', 'Berazategui', 'Cañuelas', 'Escobar',
    'Esteban Echeverría', 'Ezeiza', 'Florencio Varela', 'Gral. Rodríguez',
    'Gral. San Martín', 'Hurlingham', 'Ituzaingó', 'José C. Paz', 'La Matanza',
    'Lanús', 'Lomas de Zamora', 'Malvinas Argentinas', 'Marcos Paz', 'Merlo',
    'Moreno', 'Morón', 'Pilar', 'Presidente Perón', 'Quilmes', 'San Fernando',
    'San Isidro', 'San Miguel', 'San Vicente', 'Tigre', 'Tres de Febrero',
    'Vicente López',
  ].map((partido) => ({ partido, provincia: 'Buenos Aires' })),
]

// Cache a nivel módulo: las dos instancias (landing + paso póliza) comparten una
// sola request y su resultado durante la vida de la página.
let zonasCache: Zona[] | null = null
let zonasPromise: Promise<Zona[]> | null = null

function fetchZonas(): Promise<Zona[]> {
  if (zonasCache) return Promise.resolve(zonasCache)
  if (zonasPromise) return zonasPromise
  zonasPromise = apiCliente
    .get<{ localidades: Zona[] }>(`${ENDPOINTS.CLIENTES}/localidades`)
    .then((res) => {
      const list = Array.isArray(res.data?.localidades) ? res.data.localidades : []
      zonasCache = list.length > 0 ? list : FALLBACK_ZONAS
      return zonasCache
    })
    .catch(() => {
      zonasCache = FALLBACK_ZONAS
      return zonasCache
    })
    .finally(() => {
      zonasPromise = null
    })
  return zonasPromise
}

// ── Resolución de partido cubierto ─────────────────────────────────────────────
// El catálogo de /clientes/localidades es la fuente de verdad de cobertura: un
// domicilio de Google solo se acepta si su partido cae en ese catálogo.
const CABA_RE = /ciudad\s*aut[oó]noma|capital\s*federal|\bc\.?\s*a\.?\s*b\.?\s*a\.?\b/i

// Nombre de Google (o texto legado) → partido canónico del catálogo.
const PARTIDO_ALIAS: Record<string, string> = {
  'general san martin': 'gral. san martin',
  'san martin': 'gral. san martin',
  'general rodriguez': 'gral. rodriguez',
}

// Minúsculas + sin acentos: el catálogo trae 'Vicente López' y Google
// 'Vicente Lopez' según el caso.
function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function limpiarPartido(raw: string): string {
  return norm(raw)
    .replace(/^partido de[l]?\s+/, '')
    .replace(/\s+partido$/, '')
    .trim()
}

/**
 * Devuelve la Zona canónica del catálogo para un domicilio, o null si queda
 * fuera de cobertura. `provinciaHint` = administrative_area_level_1 de Google.
 */
function resolverZonaCubierta(
  zonas: Zona[],
  { provinciaHint = '', partidoHint = '', localidadHint = '' }: {
    provinciaHint?: string
    partidoHint?: string
    localidadHint?: string
  },
): Zona | null {
  if (zonas.length === 0) return null
  const byKey = new Map(zonas.map((z) => [norm(z.partido), z]))

  if (
    CABA_RE.test(provinciaHint) ||
    CABA_RE.test(partidoHint) ||
    CABA_RE.test(localidadHint)
  ) {
    return byKey.get('caba') ?? null
  }

  for (const raw of [partidoHint, localidadHint]) {
    if (!raw) continue
    const key = limpiarPartido(raw)
    const canonico = PARTIDO_ALIAS[key] ?? key
    const hit = byKey.get(canonico)
    if (hit) return hit
    // "San Miguel de ..." u otras variantes: match por contención.
    const contenido = zonas.find(
      (z) => z.partido !== 'CABA' && key.includes(norm(z.partido)),
    )
    if (contenido) return contenido
  }

  return null
}

// ── <select> del catálogo (fallback cuando Google Maps no está disponible) ─────
function CatalogoSelect({
  label = 'Localidad',
  defaultValue = '',
  onResolved,
  required,
  id: idProp,
  className = '',
  invalid,
  clasesInput = inputClasses,
}: LocalidadFieldProps) {
  const autoId = useId()
  const id = idProp ?? autoId
  const [zonas, setZonas] = useState<Zona[]>(zonasCache ?? [])
  const [value, setValue] = useState(defaultValue)

  // `onResolved` llega como arrow inline del padre (identidad nueva por render):
  // se guarda en un ref para no re-disparar el efecto que re-emite la meta.
  const onResolvedRef = useRef(onResolved)
  useEffect(() => {
    onResolvedRef.current = onResolved
  })

  useEffect(() => {
    let alive = true
    fetchZonas().then((list) => {
      if (alive) setZonas(list)
    })
    return () => {
      alive = false
    }
  }, [])

  // Reset del form desde el padre.
  useEffect(() => {
    setValue(defaultValue)
  }, [defaultValue])

  // Cuando llega el catálogo y hay un value preseleccionado: si coincide con una
  // zona, re-emitir su meta (partido + provincia) para que el padre la tenga sin
  // re-tocar el select; si NO coincide (dato legado sin canonizar), limpiarlo
  // para forzar una elección válida.
  useEffect(() => {
    if (!value || zonas.length === 0) return
    const z = zonas.find((x) => x.partido === value)
    if (z) onResolvedRef.current(z.partido, { partido: z.partido, provincia: z.provincia })
    else {
      setValue('')
      onResolvedRef.current('', null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zonas])

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value
    setValue(next)
    const z = zonas.find((x) => x.partido === next)
    if (z) onResolvedRef.current(z.partido, { partido: z.partido, provincia: z.provincia })
    else onResolvedRef.current('', null)
  }

  const loading = zonas.length === 0

  return (
    <div className={className}>
      <FieldLabelSmall>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </FieldLabelSmall>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
        <select
          id={id}
          value={value}
          onChange={handleChange}
          required={required}
          disabled={loading}
          aria-invalid={invalid || undefined}
          className={`${clasesInput(invalid)} appearance-none pl-10 pr-9 disabled:opacity-60`}
        >
          <option value="" disabled>
            {loading ? 'Cargando localidades…' : 'Elegí tu localidad'}
          </option>
          {zonas.map((z) => (
            <option key={z.partido} value={z.partido}>
              {z.partido}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
      </div>
      {invalid ? (
        <p className="mt-1 text-xs text-red-500">Elegí tu localidad.</p>
      ) : (
        <p className="mt-1 text-[11px] text-brand-muted">
          Solo CABA y Gran Buenos Aires.
        </p>
      )}
    </div>
  )
}

// ── Autocomplete de Google Places (entrada primaria) ──────────────────────────
type AddressComponent = { long_name: string; short_name: string; types: string[] }
type GPlace = {
  address_components?: AddressComponent[]
  name?: string
  place_id?: string
}

function PlacesAutocomplete({
  label = 'Localidad',
  defaultValue = '',
  onResolved,
  required,
  id: idProp,
  className = '',
  invalid,
  clasesInput = inputClasses,
}: LocalidadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const acRef = useRef<unknown>(null)
  const zonasRef = useRef<Zona[]>(zonasCache ?? [])
  const [zonaError, setZonaError] = useState<string | null>(null)
  const autoId = useId()
  const id = idProp ?? autoId

  // `onResolved` viene como arrow inline del padre (identidad nueva por render):
  // se guarda en un ref para que el efecto que engancha el listener NO dependa
  // de él y se ejecute una sola vez.
  const onResolvedRef = useRef(onResolved)
  useEffect(() => {
    onResolvedRef.current = onResolved
  })

  // Catálogo de cobertura: se usa como gate al elegir un lugar de Google.
  useEffect(() => {
    let alive = true
    fetchZonas().then((list) => {
      if (!alive) return
      zonasRef.current = list
      // Revalidar un value preseleccionado contra el catálogo (paridad con el
      // <select>): si el texto guardado matchea un partido cubierto, re-emitir
      // su meta; si no, dejar el texto pero sin meta válida.
      const dv = inputRef.current?.value?.trim() || defaultValue.trim()
      if (!dv) return
      const z = resolverZonaCubierta(list, { partidoHint: dv, localidadHint: dv })
      if (z) {
        onResolvedRef.current(dv, { partido: z.partido, provincia: z.provincia })
      }
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reset del form desde el padre.
  useEffect(() => {
    const el = inputRef.current
    if (el && document.activeElement !== el && el.value !== defaultValue) {
      el.value = defaultValue
    }
  }, [defaultValue])

  useEffect(() => {
    if (!inputRef.current || acRef.current) return
    const g = (window as unknown as { google: any }).google
    const ac = new g.maps.places.Autocomplete(inputRef.current, {
      componentRestrictions: { country: 'ar' },
      fields: ['address_components', 'name', 'place_id'],
      types: ['geocode'],
    })
    // Sesgo de sugerencias hacia AMBA (bounding box aproximado).
    ac.setBounds(
      new g.maps.LatLngBounds(
        { lat: -35.1, lng: -59.1 },
        { lat: -34.15, lng: -58.1 },
      ),
    )
    acRef.current = ac

    const listener = ac.addListener('place_changed', async () => {
      const emit = onResolvedRef.current
      const place = ac.getPlace() as GPlace
      if (!place.place_id) {
        // El usuario tipeó y no eligió una sugerencia real.
        setZonaError(null)
        emit('', null)
        return
      }
      // Cache fría: asegurar el catálogo antes de decidir cobertura.
      const zonas = zonasRef.current.length > 0 ? zonasRef.current : await fetchZonas()
      zonasRef.current = zonas
      const comps = place.address_components ?? []
      const pick = (...types: string[]) =>
        comps.find((c) => types.some((t) => c.types.includes(t)))
      const provincia = pick('administrative_area_level_1')?.long_name ?? ''
      const partidoRaw = pick('administrative_area_level_2')?.long_name ?? ''
      const localidadFina =
        pick('sublocality_level_1', 'sublocality')?.long_name ??
        pick('locality')?.long_name ??
        pick('administrative_area_level_3')?.long_name ??
        place.name ??
        ''

      const z = resolverZonaCubierta(zonas, {
        provinciaHint: provincia,
        partidoHint: partidoRaw,
        localidadHint: localidadFina,
      })

      if (!z) {
        setZonaError(ZONA_ERROR)
        emit('', null)
        if (inputRef.current) inputRef.current.value = ''
        return
      }

      setZonaError(null)
      // Para CABA mostramos el barrio si Google lo dio; para GBA, el partido.
      const display = z.partido === 'CABA' ? localidadFina || 'CABA' : z.partido
      emit(display, { partido: z.partido, provincia: z.provincia })
      if (inputRef.current) inputRef.current.value = display
    })

    return () => listener.remove()
  }, [])

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const pac = Array.from(document.querySelectorAll<HTMLElement>('.pac-container'))
      if (pac.some((el) => el.offsetParent !== null)) e.preventDefault()
    }
  }

  return (
    <div className={className}>
      <FieldLabelSmall>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </FieldLabelSmall>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          autoComplete="off"
          defaultValue={defaultValue}
          placeholder="Empezá a escribir tu localidad…"
          required={required}
          onKeyDown={onKeyDown}
          onChange={() => {
            if (zonaError) setZonaError(null)
          }}
          aria-invalid={invalid || undefined}
          className={`${clasesInput(invalid)} pl-10 pr-9`}
        />
      </div>
      {zonaError ? (
        <p className="mt-1 flex items-start gap-1.5 text-xs font-medium text-red-600">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {zonaError}
        </p>
      ) : invalid ? (
        <p className="mt-1 text-xs text-red-500">Elegí tu localidad de la lista.</p>
      ) : (
        <p className="mt-1 text-[11px] text-brand-muted">
          Elegí tu localidad de la lista. Solo CABA y Gran Buenos Aires.
        </p>
      )}
    </div>
  )
}

// ── Wrapper: Google Places primero, <select> del catálogo si Maps no carga ─────
function LoadingField({ label = 'Localidad', required, className = '', clasesInput }: {
  label?: string
  required?: boolean
  className?: string
  clasesInput?: (invalid?: boolean) => string
}) {
  return (
    <div className={className}>
      <FieldLabelSmall>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </FieldLabelSmall>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
        <input
          type="text"
          disabled
          placeholder="Cargando…"
          className={`${clasesInput ? clasesInput(false) : inputClass} pl-10 pr-9 disabled:opacity-60`}
        />
        <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-muted" />
      </div>
      <p className="mt-1 text-[11px] text-brand-muted">
        Solo CABA y Gran Buenos Aires.
      </p>
    </div>
  )
}

/**
 * Selector de localidad del funnel de autogestión.
 *
 * Entrada primaria: autocomplete de Google Places (Maps JS API). Si el script no
 * está disponible (falta la API key, error de red, quota, timeout) degrada solo
 * al <select> del catálogo de /clientes/localidades. En ambos caminos la
 * cobertura se valida contra ese catálogo (CABA + AMBA) y el backend revalida.
 */
export function LocalidadSelect(props: LocalidadFieldProps) {
  const { ready, error } = useGoogleMaps()

  if (error) return <CatalogoSelect {...props} />
  if (!ready) {
    return (
      <LoadingField
        label={props.label}
        required={props.required}
        className={props.className}
        clasesInput={props.clasesInput}
      />
    )
  }
  return <PlacesAutocomplete {...props} />
}
