'use client'

// Shell visual del funnel de autogestión (verificar / cotizador / póliza y el
// form de inicio). Identidad de marca Cober (design system): violeta #660E80 +
// grises, CTA negro, tipografía Montserrat (heredada de .autogestion-root),
// radios de 8/16px, solo modo claro.
// Tokens definidos en app/globals.css (@theme: --color-brand*, --radius-brand*).
// El landing de marketing (app/autogestion/page.tsx) NO usa este shell: tiene su
// propio header/footer en components/autogestion/landing/.

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { publicAsset, WHATSAPP_AYUDA_URL } from '@/lib/config'

const STEP_LABELS = ['Datos', 'Verificación', 'Cotización']

/** Curva de las transiciones del funnel (salida suave, sin rebote). */
const EASE_FLUIDO = [0.22, 1, 0.36, 1] as const

// Último paso que mostró la barra. Vive en el módulo, así sobrevive a la navegación
// del lado del cliente: el paso siguiente arranca la barra desde donde quedó (y no
// se re-anima si el mismo paso se vuelve a montar, por ejemplo tras validar la sesión).
let pasoMostrado: number | null = null

export function AutogestionShell({
  children,
  step,
  animarEntrada = true,
}: {
  children: React.ReactNode
  step?: number
  /** false = el contenido aparece sin deslizarse (pantallas de carga intermedias). */
  animarEntrada?: boolean
}) {
  const reducirMovimiento = useReducedMotion()
  return (
    // overflow-x-clip: el desplazamiento de entrada no genera scroll horizontal en celular.
    <div className="min-h-screen overflow-x-clip bg-surface-1 text-body selection:bg-brand-soft">
      <header data-mapa="encabezado" className="sticky top-0 z-50 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1152px] items-center justify-between px-6">
          <Link href="/autogestion" aria-label="Cober — volver al inicio">
            <Image
              src={publicAsset('/logo-cober-horizontal.png')}
              alt="Cober — Medicina Privada"
              width={673}
              height={305}
              className="h-[34px] w-auto"
              priority
            />
          </Link>
          <div className="flex items-center gap-7">
            {WHATSAPP_AYUDA_URL && (
              <p className="hidden text-[13px] text-body md:block">
                ¿Necesitás ayuda?{' '}
                <a
                  href={WHATSAPP_AYUDA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand-cta hover:underline"
                >
                  Hablanos por WhatsApp
                </a>
              </p>
            )}
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-muted">
              Autogestión
            </span>
          </div>
        </div>
        {step != null && <StepProgress step={step} labels={STEP_LABELS} />}
      </header>
      {/* Cada paso monta su propio shell: el contenido entra deslizándose al llegar
          (Datos → Verificación → Cotización). Con "reducir movimiento", solo fundido. */}
      <motion.main
        initial={animarEntrada ? { opacity: 0, x: reducirMovimiento ? 0 : 28 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: reducirMovimiento ? 0.2 : 0.45, ease: EASE_FLUIDO }}
        className="mx-auto max-w-[1152px] px-6 pb-20 pt-12"
      >
        {children}
      </motion.main>
    </div>
  )
}

/**
 * Pasos del funnel. Celular: barra de progreso arriba y los círculos con la
 * etiqueta abajo. Desktop: línea entre círculos con la etiqueta al lado.
 * El relleno arranca donde estaba el paso anterior y avanza hasta el actual, así
 * al pasar de un paso al siguiente se ve la barra correr.
 */
function StepProgress({ step, labels }: { step: number; labels: string[] }) {
  const reducirMovimiento = useReducedMotion()
  const total = labels.length
  // Desde el último paso mostrado (avanza o retrocede); en una carga directa, desde el anterior.
  const [desdePaso] = useState(() => pasoMostrado ?? Math.max(0, step - 1))
  useEffect(() => {
    pasoMostrado = step
  }, [step])
  const desde = `${(Math.min(desdePaso, total) / total) * 100}%`
  const hasta = `${(Math.min(step, total) / total) * 100}%`
  const avance = {
    initial: { width: desde },
    animate: { width: hasta },
    transition: { duration: reducirMovimiento ? 0 : 0.8, delay: reducirMovimiento ? 0 : 0.15, ease: EASE_FLUIDO },
  }

  return (
    <div className="border-t border-line-soft bg-white">
      <div className="mx-auto max-w-[1152px] px-6 pb-3 pt-3.5 lg:py-3.5">
        <div
          className="h-1.5 overflow-hidden rounded-full bg-line-soft lg:hidden"
          role="progressbar"
          aria-label="Avance de la afiliación"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={step}
        >
          <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-cta to-brand" {...avance} />
        </div>

        <ol className="relative mt-3 grid grid-cols-3 lg:mx-auto lg:mt-0 lg:flex lg:max-w-[780px] lg:items-center lg:justify-between">
          <li aria-hidden="true" className="absolute left-4 right-4 top-1/2 hidden h-[3px] -translate-y-1/2 rounded-full bg-line-soft lg:block">
            <motion.div className="h-full rounded-full bg-brand" {...avance} />
          </li>
          {labels.map((label, index) => {
            const stepNum = index + 1
            const isPast = stepNum < step
            const isActive = stepNum === step
            const alineacion = index === 0 ? 'justify-self-start' : index === total - 1 ? 'justify-self-end' : 'justify-self-center'
            return (
              <li
                key={label}
                aria-current={isActive ? 'step' : undefined}
                className={`relative z-10 flex flex-col items-center gap-1.5 lg:flex-row lg:gap-3 lg:bg-white lg:px-3 ${alineacion}`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-bold transition-colors ${
                    isActive
                      ? 'bg-brand text-white ring-4 ring-brand-soft'
                      : isPast
                        ? 'bg-brand text-white'
                        : 'border-2 border-brand-border bg-white text-brand-muted'
                  }`}
                >
                  {isPast ? (
                    <Check className="h-4 w-4" strokeWidth={3} />
                  ) : isActive ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
                  ) : (
                    stepNum
                  )}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.12em] lg:text-[13px] ${
                    isActive ? 'text-brand-cta' : isPast ? 'text-brand-muted' : 'text-brand-muted/70'
                  }`}
                >
                  {label}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

export function SectionHeaderIcon({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode
  title: string
  subtitle?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-white">
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-heading">{title}</h3>
        {subtitle && <p className="text-xs text-brand-muted">{subtitle}</p>}
      </div>
    </div>
  )
}

export function SectionCard({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={`space-y-6 rounded-brand-lg border border-line bg-white p-6 shadow-sm sm:p-8 ${className}`}
    >
      {children}
    </div>
  )
}

export function FieldLabelSmall({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-brand-muted">
      {children}
    </label>
  )
}

/**
 * Clases de los inputs del funnel. `invalid` = campo obligatorio sin completar,
 * marcado al intentar avanzar: borde y fondo rojizos EN LUGAR de los normales
 * (no superpuestos, así no depende del orden de las utilidades en el CSS).
 */
export function inputClasses(invalid = false) {
  return invalid
    ? 'w-full rounded-brand border border-red-400 bg-red-50 px-4 py-3 font-medium text-ink transition-all focus:border-red-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200'
    : 'w-full rounded-brand border border-line bg-surface-1 px-4 py-3 font-medium text-ink transition-all focus:border-brand/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15'
}

export const inputClass = inputClasses(false)

type ConInvalid = { invalid?: boolean }

export function FilledInput(props: React.InputHTMLAttributes<HTMLInputElement> & ConInvalid) {
  const { className = '', invalid, ...rest } = props
  return <input className={`${inputClasses(invalid)} ${className}`} aria-invalid={invalid || undefined} {...rest} />
}

export function FilledSelect(props: React.SelectHTMLAttributes<HTMLSelectElement> & ConInvalid) {
  const { className = '', invalid, ...rest } = props
  return (
    <select className={`${inputClasses(invalid)} appearance-none ${className}`} aria-invalid={invalid || undefined} {...rest} />
  )
}

export function PrimaryButton({
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`flex w-full items-center justify-center gap-1.5 rounded-brand bg-brand-cta py-4 text-sm font-bold uppercase tracking-[0.04em] text-white shadow-[0_4px_14px_rgba(18,18,18,0.22)] transition-all hover:-translate-y-px hover:bg-brand hover:shadow-[0_8px_22px_rgba(18,18,18,0.3)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-brand-cta disabled:hover:shadow-[0_4px_14px_rgba(18,18,18,0.22)] ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
