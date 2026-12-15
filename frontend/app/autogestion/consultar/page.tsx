'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Search, MessageCircle, AlertCircle, UserPlus } from 'lucide-react'
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from '@/lib/recaptcha'
import { motion } from 'motion/react'
import {
  AutogestionShell,
  SectionCard,
  FieldLabelSmall,
  FilledInput,
  PrimaryButton,
} from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { setClienteSesion } from '@/lib/cliente-auth-storage'
import { ENDPOINTS, RECAPTCHA_SITE_KEY } from '@/lib/config'

const REENVIO_COOLDOWN = 60

function ConsultarForm() {
  const router = useRouter()
  const { executeRecaptcha } = useGoogleReCaptcha()

  const [paso, setPaso] = useState<'datos' | 'codigo'>('datos')
  // Sólo teléfono: la cuenta ya no tiene DNI hasta que genera la solicitud, y el
  // código va a ese WhatsApp.
  const [telefono, setTelefono] = useState('')
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [sinSolicitud, setSinSolicitud] = useState(false)

  const esNoEncontrada = (err: any) =>
    err?.response?.data?.code === 'SOLICITUD_NO_ENCONTRADA' || err?.response?.status === 404

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const pedirCodigo = async () => {
    if (!executeRecaptcha) {
      toast.warning('Verificación requerida', { description: 'reCAPTCHA no está listo. Recargá la página.' })
      return
    }
    setError(null)
    setLoading(true)
    try {
      const recaptchaToken = await executeRecaptcha('cliente_consultar')
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/consultar-solicitud`, {
        telefono,
        recaptchaToken,
      })
      setClienteId(String(data.clienteId))
      setPaso('codigo')
      setCooldown(REENVIO_COOLDOWN)
      toast.success('Código enviado', { description: 'Te lo mandamos por WhatsApp.' })
    } catch (err: any) {
      if (esNoEncontrada(err)) {
        setSinSolicitud(true)
        return
      }
      setError(err.response?.data?.message ?? 'No pudimos procesar la consulta. Intentá de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const validar = async () => {
    setError(null)
    setLoading(true)
    try {
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/validar-consulta`, {
        clienteId,
        codigo,
      })
      if (data.sesion) {
        // Todavía no envió la solicitud: se abre la sesión y se retoma donde quedó.
        setClienteSesion(
          {
            id: String(data.sesion.cliente.id),
            nombre: data.sesion.cliente.nombre,
            apellido: data.sesion.cliente.apellido,
            tieneProspecto: data.sesion.cliente.tieneProspecto,
          },
          data.sesion.token,
        )
        router.replace('/autogestion/continuar')
        return
      }
      // En el fragmento (#), no en la query: no viaja al servidor ni queda en logs.
      router.replace(`/autogestion/estado#token=${encodeURIComponent(data.token)}`)
    } catch (err: any) {
      if (esNoEncontrada(err)) {
        setSinSolicitud(true)
        return
      }
      setError(err.response?.data?.message ?? 'No pudimos validar el código. Intentá de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  if (sinSolicitud) {
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <SectionCard>
              <div className="space-y-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-amber-50 text-amber-600">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-extrabold tracking-[-0.02em] text-heading">
                  No encontramos una solicitud a tu nombre
                </h2>
                <p className="text-sm text-body">
                  Con ese teléfono todavía no hay una afiliación cargada. Para empezar,
                  ingresá tus datos y hacé tu afiliación online.
                </p>
              </div>
              <Link href="/autogestion/iniciar" className="mt-5 block">
                <PrimaryButton type="button">
                  <UserPlus className="size-4" /> Cargar mis datos
                </PrimaryButton>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSinSolicitud(false)
                  setPaso('datos')
                  setCodigo('')
                  setError(null)
                }}
                className="mt-3 w-full text-center text-xs font-bold uppercase tracking-widest text-brand-muted transition-colors hover:text-brand-text"
              >
                Probar con otros datos
              </button>
            </SectionCard>
          </motion.div>
        </div>
      </AutogestionShell>
    )
  }

  return (
    <AutogestionShell step={paso === 'datos' ? 1 : 2}>
      <div className="mx-auto max-w-md space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <SectionCard>
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-brand text-white">
                {paso === 'datos' ? <Search className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
              </div>
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">
                {paso === 'datos' ? 'Ver mi solicitud' : 'Verificá tu identidad'}
              </h2>
              <p className="text-sm text-body">
                {paso === 'datos'
                  ? 'Ingresá el teléfono con el que hiciste la afiliación. Te enviamos un código por WhatsApp.'
                  : 'Te enviamos un código de 6 dígitos por WhatsApp.'}
              </p>
            </div>

            {paso === 'datos' ? (
              <form
                className="space-y-5"
                onSubmit={(e) => {
                  e.preventDefault()
                  pedirCodigo()
                }}
              >
                <div>
                  <FieldLabelSmall>Teléfono (WhatsApp)</FieldLabelSmall>
                  <FilledInput
                    type="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="11 1234 5678"
                    required
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-brand border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-600">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {error}
                  </div>
                )}

                <PrimaryButton type="submit" disabled={loading || !telefono}>
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  {loading ? 'Enviando...' : 'Enviar código'}
                </PrimaryButton>
              </form>
            ) : (
              <form
                className="space-y-5"
                onSubmit={(e) => {
                  e.preventDefault()
                  validar()
                }}
              >
                <div>
                  <FieldLabelSmall>Código de verificación</FieldLabelSmall>
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    required
                    className="w-full rounded-brand border border-line bg-surface-1 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] text-ink transition-all focus:border-brand/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                  {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
                </div>

                <PrimaryButton type="submit" disabled={loading || codigo.length !== 6}>
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  {loading ? 'Verificando...' : 'Ver mi solicitud'}
                </PrimaryButton>

                <div className="border-t border-line pt-4 text-center text-xs text-brand-muted">
                  <button
                    type="button"
                    onClick={pedirCodigo}
                    disabled={loading || cooldown > 0}
                    className="font-bold uppercase tracking-widest text-brand-text transition-colors hover:text-brand disabled:cursor-not-allowed disabled:text-brand-muted/50"
                  >
                    {cooldown > 0 ? `Reenviar código (${cooldown}s)` : 'Reenviar código'}
                  </button>
                </div>
              </form>
            )}
          </SectionCard>
        </motion.div>
      </div>
    </AutogestionShell>
  )
}

export default function ConsultarPage() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY}>
      <ConsultarForm />
    </GoogleReCaptchaProvider>
  )
}
