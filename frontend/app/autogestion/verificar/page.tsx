'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, MessageCircle } from 'lucide-react'
import {
  GoogleReCaptchaProvider,
  useGoogleReCaptcha,
} from '@/lib/recaptcha'
import { motion } from 'motion/react'
import {
  AutogestionShell,
  SectionCard,
  FieldLabelSmall,
  PrimaryButton,
} from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS, RECAPTCHA_SITE_KEY } from '@/lib/config'
import {
  getCodigoTesting,
  getVerificacionPendiente,
  setCodigoTesting,
  setVerificacionPendiente,
  setClienteSesion,
  type VerificacionPendiente,
} from '@/lib/cliente-auth-storage'
import { formatearTelefonoAR } from '@/lib/validacion-cliente'
import { trackEvent } from '@/lib/analytics'

const REENVIO_COOLDOWN_SEGUNDOS = 60

/** Traduce la respuesta de error del backend a un mensaje para el usuario. */
function mensajeError(data: { code?: string; message?: string; lockUntil?: string | null } | undefined) {
  if (data?.code === 'CLIENTE_OTP_BLOQUEADO' && data.lockUntil) {
    const hora = new Date(data.lockUntil).toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
    })
    return `Demasiados intentos incorrectos. Vas a poder reintentar a partir de las ${hora}.`
  }
  return data?.message ?? 'No pudimos validar el código. Intentá nuevamente.'
}

function VerificarForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { executeRecaptcha } = useGoogleReCaptcha()

  // Resolución de la verificación pendiente, en orden:
  //  1. localStorage (retomar tras cerrar la pestaña / otra pestaña).
  //  2. ?c=<clienteId> (deep link del WhatsApp del OTP → seguir en el teléfono).
  const [pendiente] = useState<VerificacionPendiente | null>(() => {
    const guardado = getVerificacionPendiente()
    if (guardado) return guardado
    const c = searchParams.get('c')
    return c ? { clienteId: c, telefono: null, next: null, canal: 'whatsapp' } : null
  })

  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const ultimoIntento = useRef('')
  // 🧪 Sólo testing: código que devolvió el backend (no se mandó por WhatsApp).
  const [codigoTesting, setCodigoTestingEstado] = useState<string | null>(() => getCodigoTesting())

  // Testing: se completa solo (con una pausa para que la pantalla se vea y quede
  // registrada en la analítica); el auto-submit del 6º dígito hace el resto.
  useEffect(() => {
    if (!codigoTesting) return
    const t = setTimeout(() => setCodigo(codigoTesting), 900)
    return () => clearTimeout(t)
  }, [codigoTesting])

  useEffect(() => {
    if (!pendiente) {
      router.replace('/autogestion/iniciar')
      return
    }
    // Persiste (o refresca el TTL de) la verificación pendiente: si se llegó por
    // ?c=, esto la deja en localStorage para sobrevivir a un reload.
    setVerificacionPendiente(pendiente.clienteId, pendiente.telefono, pendiente.next)
  }, [pendiente, router])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const validar = useCallback(
    async (codigoAValidar: string) => {
      if (!pendiente) return
      setError(null)
      setLoading(true)
      try {
        const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/validar-codigo`, {
          clienteId: pendiente.clienteId,
          codigo: codigoAValidar,
        })

        setClienteSesion(
          {
            id: String(data.cliente.id),
            nombre: data.cliente.nombre,
            apellido: data.cliente.apellido,
            tieneProspecto: data.cliente.tieneProspecto,
          },
          data.token,
        )

        setCodigoTesting(null)
        trackEvent('otp_verificado')
        toast.success('¡Listo!', { description: 'Tu teléfono quedó verificado.' })
        // Deep-link del hand-off del Cober Flow (?next=), si vino; si no, a /continuar,
        // que le pregunta al backend en qué paso quedó (cotizador si no llegó a generar
        // la póliza, o directo al panel de estado si ya la había generado antes).
        const destino =
          pendiente.next && pendiente.next.startsWith('/') && !pendiente.next.startsWith('//')
            ? pendiente.next
            : '/autogestion/continuar'
        router.push(destino)
      } catch (err: any) {
        trackEvent('otp_error', { motivo: err.response?.data?.code || err.response?.status || 'red' })
        setError(mensajeError(err.response?.data))
      } finally {
        setLoading(false)
      }
    },
    [pendiente, router],
  )

  // Auto-submit al 6º dígito (una sola vez por valor: el ref evita el loop).
  useEffect(() => {
    if (codigo.length === 6 && !loading && codigo !== ultimoIntento.current) {
      ultimoIntento.current = codigo
      validar(codigo)
    }
  }, [codigo, loading, validar])

  if (!pendiente) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (codigo.length === 6 && !loading) validar(codigo)
  }

  const reenviar = async (canal: 'whatsapp' | 'email') => {
    if (!executeRecaptcha || cooldown > 0 || !pendiente.telefono) return
    setReenviando(true)
    try {
      const recaptchaToken = await executeRecaptcha('cliente_reenvio')
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/reenviar-codigo`, {
        clienteId: pendiente.clienteId,
        telefono: pendiente.telefono,
        canal_otp: canal,
        recaptchaToken,
      })
      if (data?.codigo_testing) {
        setCodigoTesting(data.codigo_testing)
        setCodigoTestingEstado(data.codigo_testing)
        setCodigo(data.codigo_testing)
      }
      toast.success('Código reenviado', {
        description: data?.codigo_testing
          ? 'Testing: no se envía; se completa solo.'
          : canal === 'email'
            ? 'Revisá tu casilla de email.'
            : 'Revisá tu WhatsApp.',
      })
      setCooldown(REENVIO_COOLDOWN_SEGUNDOS)
    } catch (err: any) {
      toast.error('Error', {
        description: err.response?.data?.message ?? 'No pudimos reenviar el código.',
      })
    } finally {
      setReenviando(false)
    }
  }

  const handleReenviar = () => reenviar(pendiente.canal)

  return (
    <AutogestionShell step={2}>
      <div className="mx-auto max-w-md space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <SectionCard>
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-brand text-white">
                <MessageCircle className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">
                Verificá tu identidad
              </h2>
              <p className="text-sm text-body">
                {pendiente.canal === 'email' ? (
                  <>Te enviamos un código de 6 dígitos por email.</>
                ) : pendiente.telefono ? (
                  <>
                    Te enviamos un código de 6 dígitos por WhatsApp al{' '}
                    <strong data-clarity-mask="true" className="whitespace-nowrap font-semibold text-heading">
                      {formatearTelefonoAR(pendiente.telefono)}
                    </strong>
                    .
                  </>
                ) : (
                  <>Ingresá el código de 6 dígitos que te enviamos por WhatsApp.</>
                )}
              </p>
            </div>

            {codigoTesting && (
              <p className="rounded-brand border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-900">
                Entorno de testing: el código no se envía por WhatsApp. Lo completamos automáticamente.
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <FieldLabelSmall>Código de verificación</FieldLabelSmall>
                <input
                  id="codigo"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => {
                    setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))
                    setError(null)
                  }}
                  placeholder="000000"
                  required
                  className="w-full rounded-brand border border-line bg-surface-1 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] text-ink transition-all focus:border-brand/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
                {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
              </div>

              <PrimaryButton type="submit" disabled={loading || codigo.length !== 6}>
                {loading && <Loader2 className="size-4 animate-spin" />}
                {loading ? 'Verificando...' : 'Verificar'}
              </PrimaryButton>
            </form>

            <div className="border-t border-line pt-4 text-center text-xs text-brand-muted">
              <p>¿No te llegó? Puede tardar unos minutos.</p>
              {pendiente.telefono ? (
                <>
                  <button
                    type="button"
                    onClick={handleReenviar}
                    disabled={reenviando || cooldown > 0}
                    className="mt-2 text-xs font-bold uppercase tracking-widest text-brand-text transition-colors hover:text-brand disabled:cursor-not-allowed disabled:text-brand-muted/50"
                  >
                    {cooldown > 0 ? `Reenviar código (${cooldown}s)` : 'Reenviar código'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push('/autogestion/iniciar')}
                  className="mt-2 text-xs font-bold uppercase tracking-widest text-brand-text transition-colors hover:text-brand"
                >
                  Pedí un código nuevo
                </button>
              )}

              <p className="mt-4 border-t border-line-soft pt-4">
                ¿Número equivocado?{' '}
                <button
                  type="button"
                  onClick={() => router.push('/autogestion/iniciar')}
                  className="font-bold uppercase tracking-widest text-brand-text transition-colors hover:text-brand"
                >
                  Cambiar número
                </button>
              </p>
            </div>
          </SectionCard>
        </motion.div>
      </div>
    </AutogestionShell>
  )
}

export default function VerificarPage() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY}>
      <Suspense fallback={null}>
        <VerificarForm />
      </Suspense>
    </GoogleReCaptchaProvider>
  )
}
