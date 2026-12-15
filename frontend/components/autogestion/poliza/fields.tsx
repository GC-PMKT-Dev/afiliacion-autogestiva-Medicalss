'use client'

import { ReactNode, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, FileCheck, Upload, Camera, Eye, RefreshCw, Trash2, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react'
import { type DocValor, urlDocumentoBorrador, useEstadoSubida } from '@/lib/poliza-borrador'
import { FieldLabelSmall, FilledInput, FilledSelect } from '@/components/autogestion/chrome'
import { DocumentoScanner } from './DocumentoScanner'

export function PField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
  disabled,
  error,
  invalid,
  id,
  className = '',
  max,
  min,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  /** Obligatorio sin completar (se marca al intentar avanzar). */
  invalid?: boolean
  id?: string
  className?: string
  max?: string
  min?: string
}) {
  const mensaje = error ?? (invalid ? 'Completá este campo.' : undefined)
  return (
    <div className={className}>
      <FieldLabelSmall>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </FieldLabelSmall>
      <FilledInput
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        max={max}
        min={min}
        invalid={invalid || !!error}
      />
      {mensaje && <p className="mt-1 text-xs text-red-500">{mensaje}</p>}
    </div>
  )
}

export function PSelect({
  label,
  value,
  onChange,
  options = [],
  grupos,
  required,
  disabled,
  invalid,
  id,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options?: { value: string; label: string }[]
  /** Opciones agrupadas (<optgroup>), a continuación de `options`. */
  grupos?: { label: string; options: { value: string; label: string }[] }[]
  required?: boolean
  disabled?: boolean
  /** Obligatorio sin completar (se marca al intentar avanzar). */
  invalid?: boolean
  id?: string
  className?: string
}) {
  return (
    <div className={className}>
      <FieldLabelSmall>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </FieldLabelSmall>
      <FilledSelect
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        required={required}
        invalid={invalid}
      >
        <option value="">Seleccioná...</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {grupos?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </FilledSelect>
      {invalid && <p className="mt-1 text-xs text-red-500">Elegí una opción.</p>}
    </div>
  )
}

export function PTextarea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  className?: string
}) {
  return (
    <div className={className}>
      <FieldLabelSmall>{label}</FieldLabelSmall>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-brand border border-line bg-surface-1 px-4 py-3 text-sm font-medium text-ink transition-all focus:border-brand/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
      />
    </div>
  )
}

export function PSection({
  title,
  icon,
  children,
  defaultOpen = true,
  badge,
  open: openProp,
  onToggle,
  ocultarTitulo = false,
}: {
  title: string
  /** El título es un dato personal (nombre de un integrante): no se graba en Clarity. */
  ocultarTitulo?: boolean
  icon?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  badge?: ReactNode
  /** Modo controlado (acordeón): si viene `open`, el estado lo maneja el padre. */
  open?: boolean
  onToggle?: () => void
}) {
  const [openState, setOpenState] = useState(defaultOpen)
  const controlado = openProp !== undefined
  // El script de capturas del mapa visual (testing-setup/capturas) abre todas las
  // secciones, así cada campo tiene su lugar en la captura.
  const capturaMapa = typeof window !== 'undefined' && (window as { __mapaVisualCaptura?: boolean }).__mapaVisualCaptura === true
  const open = capturaMapa || (controlado ? (openProp as boolean) : openState)
  const toggle = () => (controlado ? onToggle?.() : setOpenState((o) => !o))
  return (
    <div className="overflow-hidden rounded-brand-lg border border-line bg-white shadow-sm">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-white">
              {icon}
            </div>
          )}
          <span data-clarity-mask={ocultarTitulo || undefined} className="truncate text-sm font-semibold tracking-tight text-heading">{title}</span>
          {badge}
        </div>
        <ChevronDown className={`h-4 w-4 shrink-0 text-brand-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-line"
          >
            <div className="space-y-5 px-5 py-6 sm:px-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** URL de vista previa: object URL del File local o del documento del borrador. */
function useUrlDocumento(value: DocValor) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!value) {
      setUrl(null)
      return
    }
    if (value instanceof File) {
      const u = URL.createObjectURL(value)
      setUrl(u)
      return () => URL.revokeObjectURL(u)
    }
    let vigente = true
    setUrl(null)
    urlDocumentoBorrador(value.id)
      .then((u) => vigente && setUrl(u))
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [value])
  return url
}

/**
 * Campo de documento (DNI, recibo, constancia). El archivo se guarda en el
 * borrador apenas se elige (lo hace la página); acá se muestra la miniatura, el
 * estado de guardado y las acciones ver / reemplazar / eliminar.
 */
export function FileField({ label, value, onChange }: { label: string; value: DocValor; onChange: (f: File | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [verOpen, setVerOpen] = useState(false)
  const url = useUrlDocumento(value)
  const archivoLocal = value instanceof File ? value : null
  const estadoSubida = useEstadoSubida(archivoLocal)

  const nombre = value ? (value instanceof File ? value.name : value.nombre) : ''
  const mime = value ? (value instanceof File ? value.type : value.mime) : ''
  const esPdf = mime === 'application/pdf'
  // HEIC/HEIF no se renderiza fuera de Safari: se muestra como archivo genérico.
  const esImagen = mime.startsWith('image/') && !/hei[cf]/i.test(mime)

  const elegirArchivo = () => inputRef.current?.click()

  return (
    <div>
      <FieldLabelSmall>{label}</FieldLabelSmall>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          e.target.value = '' // permite volver a elegir el mismo archivo
          if (f) onChange(f)
        }}
      />

      {value ? (
        <div className="overflow-hidden rounded-brand border border-brand-border bg-white">
          <button
            type="button"
            onClick={() => setVerOpen(true)}
            className="relative flex h-28 w-full items-center justify-center overflow-hidden bg-surface-1"
            aria-label={`Ver ${label}`}
          >
            {esImagen && url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={label} data-clarity-mask="true" className="h-full w-full object-cover" />
            ) : esImagen && !url ? (
              <Loader2 className="h-5 w-5 animate-spin text-brand/40" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-brand-muted">
                <FileCheck className="h-7 w-7 text-brand" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{esPdf ? 'PDF' : 'Archivo'}</span>
              </span>
            )}
          </button>
          <div className="space-y-1.5 px-2.5 py-2">
            <p className="line-clamp-1 text-xs font-medium text-ink" title={nombre}>
              {nombre}
            </p>
            <p className="flex items-center gap-1 text-[10px] font-semibold">
              {!archivoLocal ? (
                <span className="flex items-center gap-1 text-brand-text">
                  <CheckCircle2 className="h-3 w-3" /> Guardado
                </span>
              ) : estadoSubida === 'error' ? (
                <span className="flex items-center gap-1 text-amber-700">
                  <AlertCircle className="h-3 w-3" /> No se pudo guardar; se sube al enviar
                </span>
              ) : (
                <span className="flex items-center gap-1 text-brand-muted">
                  <Loader2 className="h-3 w-3 animate-spin" /> Guardando…
                </span>
              )}
            </p>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setVerOpen(true)}
                className="flex items-center justify-center gap-1 rounded-[6px] border border-line py-1.5 text-[10px] font-bold text-brand-text transition-colors hover:bg-surface-1"
              >
                <Eye className="h-3 w-3" /> Ver
              </button>
              <button
                type="button"
                onClick={elegirArchivo}
                className="flex items-center justify-center gap-1 rounded-[6px] border border-line py-1.5 text-[10px] font-bold text-brand-text transition-colors hover:bg-surface-1"
              >
                <RefreshCw className="h-3 w-3" /> Cambiar
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="flex items-center justify-center gap-1 rounded-[6px] border border-line py-1.5 text-[10px] font-bold text-red-600/80 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3 w-3" /> Quitar
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onClick={elegirArchivo}
          className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-brand border-2 border-dashed border-line p-3 text-center transition-colors hover:bg-surface-1"
        >
          <Upload className="mb-1 h-5 w-5 text-brand-muted" />
          <p className="text-xs font-medium text-body">Subir foto o PDF</p>
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setScannerOpen(true)
        }}
        className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-brand border border-line py-1.5 text-[11px] font-semibold text-brand-text transition-colors hover:bg-surface-1"
      >
        <Camera className="h-3.5 w-3.5" /> {value ? 'Volver a escanear' : 'Escanear con la cámara'}
      </button>
      <DocumentoScanner open={scannerOpen} onClose={() => setScannerOpen(false)} onCapture={onChange} />

      <AnimatePresence>
        {verOpen && value && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
            onClick={() => setVerOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={label}
          >
            <div className="relative flex max-h-full w-full max-w-3xl flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center justify-between gap-3 text-white">
                <p className="truncate text-sm font-semibold">
                  {label} · <span className="font-normal opacity-80">{nombre}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setVerOpen(false)}
                  className="rounded-full bg-white/15 p-1.5 transition-colors hover:bg-white/25"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {!url ? (
                <div className="flex h-64 items-center justify-center rounded-brand bg-white/10">
                  <Loader2 className="h-6 w-6 animate-spin text-white/70" />
                </div>
              ) : esPdf ? (
                <iframe src={url} title={label} data-clarity-mask="true" className="h-[80vh] w-full rounded-brand bg-white" />
              ) : esImagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={label} data-clarity-mask="true" className="max-h-[80vh] w-full rounded-brand object-contain" />
              ) : (
                <div className="rounded-brand bg-white p-6 text-center text-sm text-body">
                  Este formato no se puede previsualizar en el navegador.{' '}
                  <a href={url} download={nombre} className="font-semibold text-brand-text underline">
                    Descargar
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function YesNoQuestion({
  texto,
  respuesta,
  detalle,
  onRespuesta,
  onDetalle,
  placeholder,
  id,
  detalleId,
  invalid = false,
}: {
  texto: string
  respuesta: boolean | null
  detalle: string
  onRespuesta: (v: boolean) => void
  onDetalle: (v: string) => void
  placeholder?: string
  /** id del botón SÍ (recibe el foco si la pregunta está sin responder). */
  id?: string
  /** id del detalle (recibe el foco si respondió SÍ sin detallar). */
  detalleId?: string
  /** Pendiente (sin responder, o SÍ sin detalle) al intentar avanzar. */
  invalid?: boolean
}) {
  const sinResponder = invalid && respuesta === null
  const sinDetalle = invalid && respuesta === true && !detalle.trim()
  const botonNeutro = sinResponder
    ? 'border-red-300 bg-white text-red-600 hover:border-brand/40 hover:text-brand-text'
    : 'border-line text-brand-muted hover:border-brand/40 hover:text-brand-text'

  // Fila liviana (sin card por pregunta): punto de estado + texto + SÍ/NO.
  return (
    <div className={`space-y-3 ${sinResponder ? '-mx-2 rounded-brand bg-red-50/70 px-2 py-2 ring-1 ring-red-200' : ''}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex max-w-xl items-start gap-2.5">
          <span
            className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
              sinResponder ? 'bg-red-500' : respuesta === null ? 'bg-line' : 'bg-brand'
            }`}
          />
          <span className="text-sm font-medium leading-snug text-ink">
            {texto}
            {sinResponder && <span className="mt-0.5 block text-xs font-medium text-red-600">Elegí SÍ o NO.</span>}
          </span>
        </div>
        <div className="ml-4 flex shrink-0 gap-2 sm:ml-0">
          <button
            id={id}
            type="button"
            onClick={() => onRespuesta(true)}
            aria-pressed={respuesta === true}
            aria-invalid={sinResponder || undefined}
            className={`rounded-brand border px-4 py-1.5 text-[11px] font-bold tracking-wider transition-all ${
              respuesta === true ? 'border-brand bg-brand text-white shadow-sm shadow-brand/20' : botonNeutro
            }`}
          >
            SÍ
          </button>
          <button
            type="button"
            onClick={() => onRespuesta(false)}
            aria-pressed={respuesta === false}
            className={`rounded-brand border px-4 py-1.5 text-[11px] font-bold tracking-wider transition-all ${
              respuesta === false ? 'border-brand bg-brand text-white shadow-sm shadow-brand/20' : botonNeutro
            }`}
          >
            NO
          </button>
        </div>
      </div>
      {respuesta === true && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="ml-4 space-y-1.5"
        >
          <label className="ml-1 block text-[10px] font-bold uppercase tracking-widest text-brand-muted">
            Detalle del caso puntual <span className="text-red-500">*</span>
          </label>
          <textarea
            id={detalleId}
            value={detalle}
            onChange={(e) => onDetalle(e.target.value)}
            placeholder={placeholder || 'Especifique diagnóstico, tratamiento, fechas o medicación...'}
            rows={3}
            required
            aria-invalid={sinDetalle || undefined}
            className={`w-full rounded-brand border px-4 py-3 text-sm transition-all focus:outline-none focus:ring-2 ${
              sinDetalle
                ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-200'
                : 'border-line bg-white focus:border-brand/40 focus:ring-brand/15'
            }`}
          />
          {sinDetalle && <p className="ml-1 text-xs text-red-600">Contanos el detalle para poder continuar.</p>}
        </motion.div>
      )}
    </div>
  )
}

export function PillToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex gap-1 rounded-brand bg-surface-1 p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 rounded-[6px] py-2.5 text-xs font-bold transition-all sm:text-sm ${
            value === opt.value
              ? 'bg-white text-brand shadow-sm'
              : 'text-brand-muted hover:text-ink'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
