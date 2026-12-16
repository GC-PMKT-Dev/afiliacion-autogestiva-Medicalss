'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, UserRound, AlertCircle, MessageCircle, Check, Sparkles, Smartphone, Lock } from 'lucide-react'
import {
  GoogleReCaptchaProvider,
  useGoogleReCaptcha,
} from '@/lib/recaptcha'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AutogestionShell, SectionCard, PrimaryButton } from '@/components/autogestion/chrome'
import { LocalidadSelect } from '@/components/autogestion/LocalidadSelect'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS, RECAPTCHA_SITE_KEY } from '@/lib/config'
import {
  setVerificacionPendiente,
  setBorradorIniciar,
  getBorradorIniciar,
  setCodigoTesting,
} from '@/lib/cliente-auth-storage'
import { sanitizarTelefono, validarTelefono, formatearTelefonoAR } from '@/lib/validacion-cliente'
import { trackEvent } from '@/lib/analytics'
import { BENEFICIO_OFF } from '@/components/autogestion/landing/content'

function FieldError({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1 flex items-start gap-1.5 text-xs font-medium text-red-600">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {children}
    </p>
  )
}

/** Inputs del inicio: fondo blanco y borde rosado (como el diseño), rojo si hay error. */
function clasesInputIniciar(invalid = false) {
  return `w-full rounded-[10px] border bg-white px-4 py-3.5 text-[15px] font-medium text-ink transition-all placeholder:text-brand-muted/60 focus:outline-none focus:ring-2 ${
    invalid
      ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-200'
      : 'border-brand-border focus:border-brand focus:ring-brand/15'
  }`
}

/** Etiqueta de campo con el check de "listo" a la derecha (en celular dice LISTO). */
function EtiquetaCampo({ htmlFor, listo, children }: { htmlFor: string; listo: boolean; children: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <label htmlFor={htmlFor} className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-muted">
        {children}
      </label>
      {listo && (
        <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.1em] text-brand-cta">
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
          <span className="lg:hidden">Listo</span>
          <span className="sr-only hidden lg:inline">Listo</span>
        </span>
      )}
    </div>
  )
}

/** Círculo rosa con check, usado en los beneficios. */
function CheckMarca({ chico = false }: { chico?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand text-white ${chico ? 'h-5 w-5' : 'h-6 w-6'}`}
      aria-hidden="true"
    >
      <Check className={chico ? 'h-3 w-3' : 'h-3.5 w-3.5'} strokeWidth={3} />
    </span>
  )
}

function EncabezadoSeccion({ icono, children }: { icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 lg:hidden">
      <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-soft text-brand" aria-hidden="true">
        {icono}
      </span>
      <h3 className="text-[16px] font-semibold tracking-tight text-ink">{children}</h3>
    </div>
  )
}

const PASOS_AFILIACION = [
  { titulo: 'Completás tus datos', texto: 'Nombre, celular y localidad. Te toma menos de 2 minutos.' },
  { titulo: 'Verificás tu número', texto: 'Te enviamos un código por WhatsApp. Sin esperas.' },
  { titulo: 'Elegís tu plan y recibís tu póliza', texto: 'Ves tu precio con descuento y la póliza llega a tu mail.' },
]

function ComoSigue({ className = '' }: { className?: string }) {
  return (
    <section data-mapa="como-sigue-pasos" className={`rounded-[20px] border border-line bg-white p-6 sm:p-7 ${className}`} aria-labelledby="como-sigue">
      <h2 id="como-sigue" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-brand-muted">
        Cómo sigue tu afiliación
      </h2>
      <ol className="mt-5 space-y-5">
        {PASOS_AFILIACION.map((paso, i) => (
          <li key={paso.titulo} className="flex items-start gap-4">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                i === 0 ? 'bg-brand text-white ring-4 ring-brand-soft' : 'border-2 border-brand-border bg-white text-brand-muted'
              }`}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div>
              <p className="text-[16px] font-semibold text-ink">{paso.titulo}</p>
              <p className="mt-0.5 text-[13.5px] leading-snug text-body">{paso.texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

// `type` (no `interface`) a propósito: así es asignable a Record<string, unknown>
// para pasarlo a setBorradorIniciar sin castear.
// Sin DNI ni email: la cuenta se identifica por el teléfono que se valida con el
// código; DNI y email se piden en el paso «Datos» de la solicitud.
type FormState = {
  nombre: string
  apellido: string
  telefono: string
  localidad: string
  /** Partido canónico y provincia de la localidad elegida (para validar zona en el backend). */
  localidad_partido: string
  localidad_provincia: string
}

const emptyForm: FormState = {
  nombre: '',
  apellido: '',
  telefono: '',
  localidad: '',
  localidad_partido: '',
  localidad_provincia: '',
}

function AutogestionForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errores, setErrores] = useState<string[]>([])
  const [touched, setTouched] = useState<{ telefono?: boolean }>({})
  const [loading, setLoading] = useState(false)
  // 'form'      → cargando datos
  // 'confirmar' → mostramos el teléfono normalizado y pedimos OK antes de gastar
  //               el WhatsApp del OTP (un typo acá es un callejón sin salida).
  const [fase, setFase] = useState<'form' | 'confirmar'>('form')

  // Rehidrata el borrador si el usuario volvió desde /verificar a corregir el
  // número: evita recargar nombre/apellido/localidad. (En efecto, no en el
  // initializer del useState, para no romper la hidratación con el server.)
  // Sólo los campos actuales: un borrador viejo puede traer dni/email.
  useEffect(() => {
    const borrador = getBorradorIniciar() as Partial<Record<keyof FormState, unknown>> | null
    if (!borrador) return
    setForm((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(emptyForm) as (keyof FormState)[]) {
        if (typeof borrador[k] === 'string') next[k] = borrador[k] as string
      }
      return next
    })
  }, [])

  // Validación de formato en el cliente: espeja las reglas del backend para que
  // el usuario no haga round-trip para ver que el teléfono no es válido.
  const fieldErrors = useMemo(() => ({ telefono: validarTelefono(form.telefono) }), [form.telefono])
  const reducirMovimiento = useReducedMotion()

  // "Tu avance": los 4 datos del inicio (sin DNI ni email).
  const listos = {
    nombre: form.nombre.trim().length > 0,
    apellido: form.apellido.trim().length > 0,
    telefono: !fieldErrors.telefono,
    localidad: form.localidad.trim().length > 0,
  }
  const completos = Object.values(listos).filter(Boolean).length
  const faltante = !listos.nombre
    ? 'tu nombre'
    : !listos.apellido
      ? 'tu apellido'
      : !listos.telefono
        ? 'tu WhatsApp'
        : 'tu localidad'
  const mensajeAvance =
    completos === 4
      ? '¡Listo! Ya podés continuar.'
      : completos === 3
        ? `¡Casi listo! Solo falta ${faltante}.`
        : completos === 0
          ? 'Completá 4 datos y ya tenés tu cotización.'
          : `¡Vas muy bien! Con ${4 - completos} datos más ya tenés tu cotización.`

  const handleChange =
    (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
    }

  // El teléfono se sanitiza al tipear (charset + largo máximo del backend).
  const handleTelefono = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, telefono: sanitizarTelefono(e.target.value) }))
  const marcarTocado = (field: 'telefono') => () => setTouched((prev) => ({ ...prev, [field]: true }))

  // Paso 1: valida formato y pasa a la pantalla de confirmación. No toca la red
  // todavía — el WhatsApp recién se dispara cuando el usuario confirma el número.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrores([])

    if (fieldErrors.telefono) {
      setTouched({ telefono: true })
      document.getElementById('telefono')?.focus()
      return
    }

    // Persistimos el borrador para que "Corregir número" desde /verificar no
    // obligue a recargar todo el form.
    setBorradorIniciar(form)
    setFase('confirmar')
    window.scrollTo({ top: 0, behavior: reducirMovimiento ? 'auto' : 'smooth' })
  }

  const volverAlForm = () => {
    setFase('form')
    setErrores([])
    setTimeout(() => document.getElementById('telefono')?.focus(), 0)
  }

  // Paso 2: el usuario confirmó el número. Recién acá gastamos reCAPTCHA + el
  // WhatsApp del OTP.
  const enviarCodigo = async () => {
    setErrores([])

    if (!executeRecaptcha) {
      toast.warning('Verificación requerida', {
        description: 'reCAPTCHA no está listo. Por favor, recargá la página.',
      })
      return
    }

    setLoading(true)
    try {
      const recaptchaToken = await executeRecaptcha('cliente_iniciar')
      // El código va siempre por WhatsApp (ya no se pide email en este paso).
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/iniciar`, {
        nombre: form.nombre,
        apellido: form.apellido,
        telefono: form.telefono,
        localidad: form.localidad,
        localidad_partido: form.localidad_partido,
        localidad_provincia: form.localidad_provincia,
        canal_otp: 'whatsapp',
        recaptchaToken,
      })

      const canalUsado = 'whatsapp'
      // ?next= (deep-link del hand-off del Cober Flow): se lleva a /verificar y
      // se respeta después del OTP. Sólo rutas internas (validado en el storage).
      setVerificacionPendiente(String(data.clienteId), form.telefono, searchParams.get('next'), canalUsado)
      setCodigoTesting(data.codigo_testing)
      trackEvent('iniciar_submit', { canal: canalUsado })

      toast.success(data.codigo_testing ? 'Testing: código no enviado' : 'Código enviado', {
        description: data.codigo_testing
          ? 'En testing no se manda el WhatsApp: el código se completa solo en el próximo paso.'
          : 'Te enviamos un código de verificación por WhatsApp.',
      })
      router.push('/autogestion/verificar')
    } catch (error: any) {
      const data = error.response?.data
      trackEvent('iniciar_error', {
        motivo: Array.isArray(data?.errores) && data.errores.length > 0 ? 'validacion' : data?.code || error.response?.status || 'red',
      })
      // Cualquier rechazo del backend (zona, DNI, rate limit, envío fallido)
      // vuelve al form para que el usuario pueda corregir antes de reintentar.
      setFase('form')
      if (Array.isArray(data?.errores) && data.errores.length > 0) {
        setErrores(data.errores)
      } else {
        toast.error('Error', {
          description: data?.message ?? 'No pudimos procesar tu solicitud. Intentá nuevamente.',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  const desplazamiento = reducirMovimiento ? 0 : 24

  return (
    <AutogestionShell step={1}>
      <div className="-mt-4 grid items-start gap-8 lg:mt-0 lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-16">
        {/* Presentación: arriba en celular (se oculta al confirmar el número), a la izquierda en desktop */}
        <section data-mapa="presentacion" className={`space-y-5 lg:space-y-7 lg:pt-6 ${fase === 'confirmar' ? 'hidden lg:block' : ''}`}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-brand-soft px-3 py-1.5 text-[13px] font-semibold text-brand-text">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Oferta exclusiva
          </span>
          <h1 data-mapa="titulo" className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[44px] lg:text-[48px] xl:text-[54px]">
            Afiliate online y obtené <span className="block text-brand-cta">hasta {BENEFICIO_OFF}*</span>
          </h1>
          <p data-mapa="bajada" className="max-w-[560px] text-[15px] leading-relaxed text-body lg:text-[18px]">
            Completá tus datos, elegí tu plan y afiliate 100% online sin trámites presenciales ni esperas. Tu
            póliza llega a tu mail apenas terminás.
          </p>

          {/* Beneficios: tarjetitas en celular, pastillas en desktop */}
          <ul data-mapa="beneficios" className="grid grid-cols-2 gap-2.5 lg:hidden">
            {['Proceso simple', 'Desde donde estés', 'Sin intermediarios y con precio exclusivo por este canal'].map((b, i) => (
              <li
                key={b}
                className={`flex items-center gap-2.5 rounded-[14px] border border-line bg-white px-3.5 py-3 text-[13px] font-semibold leading-snug text-ink ${
                  i === 2 ? 'col-span-2' : ''
                }`}
              >
                <CheckMarca />
                {b}
              </li>
            ))}
          </ul>
          <ul data-mapa="beneficios" className="hidden flex-wrap gap-2.5 lg:flex">
            {['Proceso simple', 'Desde donde estés', 'Sin intermediarios'].map((b) => (
              <li key={b} className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-[14px] font-medium text-ink">
                <CheckMarca chico />
                {b}
              </li>
            ))}
          </ul>

          <ComoSigue className="hidden lg:block" />
        </section>

        {/* Formulario / confirmación del número */}
        <div className="space-y-4">
          <AnimatePresence mode="wait" initial={false}>
            {fase === 'confirmar' ? (
              <motion.div
                key="confirmar"
                initial={{ opacity: 0, x: desplazamiento }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -desplazamiento }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <SectionCard>
                  <div className="space-y-2 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-brand text-white">
                      <MessageCircle className="h-6 w-6" />
                    </div>
                    <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">Confirmá tu WhatsApp</h2>
                    <p className="text-sm text-body">Vamos a enviarte el código de verificación por WhatsApp a este número:</p>
                  </div>

                  <div className="rounded-brand border border-line bg-surface-1 px-4 py-4 text-center">
                    <span className="text-xl font-extrabold tracking-tight text-heading">
                      {formatearTelefonoAR(form.telefono)}
                    </span>
                  </div>

                  <p className="text-center text-xs text-brand-muted">
                    Si el número no es correcto, el código va a llegar a otro lado y no vas a poder continuar.
                  </p>

                  <div className="space-y-3">
                    <PrimaryButton type="button" onClick={enviarCodigo} disabled={loading}>
                      {loading && <Loader2 className="size-4 animate-spin" />}
                      {loading ? 'Enviando...' : 'Sí, enviar código'}
                    </PrimaryButton>
                    <button
                      type="button"
                      onClick={volverAlForm}
                      disabled={loading}
                      className="w-full rounded-brand px-4 py-3 text-sm font-bold uppercase tracking-widest text-brand-muted transition-colors hover:text-heading disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Corregir datos
                    </button>
                  </div>
                </SectionCard>
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, x: -desplazamiento }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: desplazamiento }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <SectionCard>
                  <div className="space-y-2">
                    <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">Cotizá tu cobertura</h2>
                    <p className="text-sm text-body">
                      Completá tus datos y conocé tu cotización con descuento exclusivo.
                    </p>
                  </div>

                  {/* Tu avance */}
                  <div className="rounded-[14px] border border-dashed border-brand-border bg-surface-2 p-4" aria-live="polite">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">Tu avance</span>
                      <span className="font-semibold text-brand-cta">
                        {completos} de 4 datos
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line-soft">
                      <motion.div
                        className="h-full rounded-full bg-brand"
                        initial={false}
                        animate={{ width: `${(completos / 4) * 100}%` }}
                        transition={{ duration: reducirMovimiento ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                    <p className="mt-2.5 text-[12.5px] text-body">{mensajeAvance}</p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    <EncabezadoSeccion icono={<UserRound className="h-[18px] w-[18px]" />}>Sobre vos</EncabezadoSeccion>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div>
                        <EtiquetaCampo htmlFor="nombre" listo={listos.nombre}>Nombre</EtiquetaCampo>
                        <input
                          id="nombre"
                          value={form.nombre}
                          onChange={handleChange('nombre')}
                          placeholder="Ej: María"
                          autoComplete="given-name"
                          required
                          className={clasesInputIniciar()}
                        />
                      </div>
                      <div>
                        <EtiquetaCampo htmlFor="apellido" listo={listos.apellido}>Apellido</EtiquetaCampo>
                        <input
                          id="apellido"
                          value={form.apellido}
                          onChange={handleChange('apellido')}
                          placeholder="Ej: González"
                          autoComplete="family-name"
                          required
                          className={clasesInputIniciar()}
                        />
                        <p className="mt-1 text-[11.5px] text-brand-muted lg:hidden">Tal como figura en tu documento.</p>
                      </div>
                    </div>

                    <EncabezadoSeccion icono={<Smartphone className="h-[18px] w-[18px]" />}>Tu contacto</EncabezadoSeccion>

                    <div>
                      <EtiquetaCampo htmlFor="telefono" listo={listos.telefono}>Teléfono (WhatsApp)</EtiquetaCampo>
                      <div className="flex gap-2">
                        <span
                          className="flex shrink-0 items-center rounded-[10px] border border-brand-border bg-brand-soft px-3.5 text-[15px] font-medium text-ink"
                          aria-hidden="true"
                        >
                          +54 9
                        </span>
                        <input
                          id="telefono"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          maxLength={20}
                          value={form.telefono}
                          onChange={handleTelefono}
                          onBlur={marcarTocado('telefono')}
                          placeholder="11 5555 1234"
                          required
                          aria-invalid={Boolean(touched.telefono && fieldErrors.telefono)}
                          aria-describedby={touched.telefono && fieldErrors.telefono ? 'telefono-error' : undefined}
                          className={clasesInputIniciar(Boolean(touched.telefono && fieldErrors.telefono))}
                        />
                      </div>
                      {touched.telefono && fieldErrors.telefono && (
                        <FieldError id="telefono-error">{fieldErrors.telefono}</FieldError>
                      )}
                    </div>

                    <LocalidadSelect
                      defaultValue={form.localidad}
                      required
                      clasesInput={clasesInputIniciar}
                      onResolved={(localidad, meta) =>
                        setForm((prev) => ({
                          ...prev,
                          localidad,
                          localidad_partido: meta?.partido ?? '',
                          localidad_provincia: meta?.provincia ?? '',
                        }))
                      }
                    />

                    <div className="flex items-start gap-2.5 rounded-[12px] bg-brand-soft px-4 py-3 text-[12.5px] leading-snug text-body">
                      <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                      Te vamos a enviar un código de verificación por WhatsApp al número que ingreses.
                    </div>

                    {errores.length > 0 && (
                      <div className="space-y-2 rounded-brand border border-red-200 bg-red-50 p-4">
                        {errores.map((err) => (
                          <div key={err} className="flex items-start gap-2 text-xs font-medium text-red-600">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {err}
                          </div>
                        ))}
                      </div>
                    )}

                    <PrimaryButton type="submit" disabled={!form.localidad.trim()}>
                      Continuar
                    </PrimaryButton>
                  </form>
                </SectionCard>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="flex items-start justify-center gap-2 px-2 text-[12.5px] font-medium text-body lg:justify-start">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            Tus datos están protegidos y solo se usan para tu cotización y tu póliza.
          </p>
        </div>

        {fase === 'form' && <ComoSigue className="lg:hidden" />}
      </div>

      <footer data-mapa="pie" className="mt-14 flex flex-col gap-2 text-[12px] text-brand-muted lg:flex-row lg:items-center lg:justify-between">
        <p>*Ahorro sujeto a condiciones del plan elegido y al canal de afiliación online.</p>
        <p>© Cober · Medicina Privada</p>
      </footer>
    </AutogestionShell>
  )
}

export default function AutogestionIniciarPage() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY}>
      <Suspense fallback={null}>
        <AutogestionForm />
      </Suspense>
    </GoogleReCaptchaProvider>
  )
}
