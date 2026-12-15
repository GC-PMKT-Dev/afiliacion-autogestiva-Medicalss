'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2, ArrowRight } from 'lucide-react'
import { AutogestionShell, SectionCard, PrimaryButton } from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { getClienteSesion } from '@/lib/cliente-auth-storage'
import type { BorradorResumen } from '@/lib/poliza-borrador'

// "2026-09-14 12:34:56" (DATETIME local de MySQL) → "hoy a las 12:34" / "12/09 a las 12:34".
function formatearUltimoCambio(valor: string): string {
  const fecha = new Date(valor.replace(' ', 'T'))
  if (Number.isNaN(fecha.getTime())) return ''
  const hora = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  const hoy = new Date()
  const esHoy = fecha.toDateString() === hoy.toDateString()
  const dia = fecha.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })
  return `${esHoy ? 'hoy' : dia} a las ${hora}`
}

// Corte A: punto de entrada para retomar una afiliación empezada. Si hay sesión
// de cliente válida, pregunta al backend en qué paso está: solicitud enviada →
// su estado; solicitud a medio completar → cuánto le falta y seguir; si no, al
// cotizador. Sin sesión, pide volver a verificar la identidad desde /iniciar.
function ContinuarContent() {
  const router = useRouter()
  const [necesitaLogin, setNecesitaLogin] = useState(false)
  const [borrador, setBorrador] = useState<BorradorResumen | null>(null)

  useEffect(() => {
    if (!getClienteSesion()) {
      setNecesitaLogin(true)
      return
    }
    apiCliente
      .get(`${ENDPOINTS.CLIENTES}/continuar`)
      .then(({ data }) => {
        if (data.paso === 'estado' && data.estado_url) {
          window.location.href = data.estado_url
        } else if (data.paso === 'borrador' && data.borrador) {
          setBorrador(data.borrador)
        } else {
          router.replace('/autogestion/cotizador')
        }
      })
      .catch(() => setNecesitaLogin(true))
  }, [router])

  if (borrador) {
    const progreso = Math.max(0, Math.min(100, borrador.progreso))
    const ultimoCambio = formatearUltimoCambio(borrador.updated_at)
    const destino = borrador.cotizacion_id
      ? `/autogestion/poliza?cotizacion_id=${borrador.cotizacion_id}`
      : '/autogestion/cotizador'
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md">
          <SectionCard>
            <div className="space-y-2 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-text">Solicitud en curso</p>
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-heading">¡Qué bueno verte de nuevo!</h2>
              <p className="text-sm text-body">
                Guardamos todo lo que cargaste
                {borrador.plan_nombre ? (
                  <>
                    {' '}
                    para el plan <strong className="text-heading">{borrador.plan_nombre}</strong>
                  </>
                ) : null}
                , fotos incluidas. Seguí desde donde lo dejaste.
              </p>
            </div>

            <div className="rounded-brand-lg bg-surface-1 p-4">
              <div className="flex items-end justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-brand-muted">Completado</span>
                <span className="text-3xl font-extrabold tracking-[-0.02em] text-heading">{progreso}%</span>
              </div>
              <div
                className="mt-2 h-2.5 overflow-hidden rounded-full bg-white"
                role="progressbar"
                aria-valuenow={progreso}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progreso}%` }} />
              </div>
              {ultimoCambio && <p className="mt-2 text-[11px] text-brand-muted">Último cambio: {ultimoCambio}</p>}
            </div>

            <Link href={destino}>
              <PrimaryButton type="button">
                Continuar mi solicitud
                <ArrowRight className="size-4" />
              </PrimaryButton>
            </Link>
            {!borrador.cotizacion_id && (
              <p className="text-center text-xs text-brand-muted">
                Como volviste a cotizar, elegí tu plan y seguimos con los datos que ya cargaste.
              </p>
            )}
            <Link
              href="/autogestion/cotizador"
              className="block text-center text-sm font-semibold text-brand-text underline-offset-2 hover:underline"
            >
              Ver planes y cotización
            </Link>
          </SectionCard>
        </div>
      </AutogestionShell>
    )
  }

  if (!necesitaLogin) {
    return (
      <AutogestionShell>
        <div className="flex h-[50vh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-brand/40" />
        </div>
      </AutogestionShell>
    )
  }

  return (
    <AutogestionShell>
      <div className="mx-auto max-w-md">
        <SectionCard>
          <div className="space-y-2 text-center">
            <h2 className="text-xl font-extrabold tracking-[-0.02em] text-heading">
              Retomá tu afiliación
            </h2>
            <p className="text-sm text-body">
              Por seguridad necesitamos verificar tu identidad de nuevo. Ingresá tus
              datos y te enviamos un código por WhatsApp; después te llevamos al punto
              donde quedaste.
            </p>
          </div>
          <Link href="/autogestion/iniciar">
            <PrimaryButton type="button">
              Verificar mi identidad
              <ArrowRight className="size-4" />
            </PrimaryButton>
          </Link>
        </SectionCard>
      </div>
    </AutogestionShell>
  )
}

export default function ContinuarPage() {
  return <ContinuarContent />
}
