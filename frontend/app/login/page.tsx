'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import {
  GoogleReCaptchaProvider,
  useGoogleReCaptcha,
} from '@/lib/recaptcha'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { AuthCard } from '@/components/auth/auth-card'
import { PasswordInput } from '@/components/auth/password-input'
import { GuestOnly } from '@/components/auth/guest-only'
import { useAuth } from '@/lib/auth-context'
import api from '@/lib/api'
import sessionExpiredManager from '@/lib/session-expired-manager'
import { ENDPOINTS, MENSAJE_SIN_ACCESO, RECAPTCHA_SITE_KEY, ROLE_HOME, tieneAccesoAlPanel } from '@/lib/config'

function LoginForm() {
  const { login: authLogin } = useAuth()
  const { executeRecaptcha } = useGoogleReCaptcha()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!executeRecaptcha) {
      toast.warning('Verificación requerida', {
        description: 'reCAPTCHA no está listo. Por favor, recargá la página.',
      })
      return
    }

    setLoading(true)
    try {
      const recaptchaToken = await executeRecaptcha('login')
      const { data } = await api.post(`${ENDPOINTS.AUTH}/login`, {
        email,
        password,
        recaptchaToken,
      })
      const { token, role, user } = data

      // Roles sin panel: no se guarda el token ni se abre sesión.
      if (!tieneAccesoAlPanel(role)) {
        toast.error('Acceso denegado', { description: MENSAJE_SIN_ACCESO })
        return
      }

      const loginTime = new Date().toISOString()

      let sessionId: string | null = null
      try {
        const sessionRes = await api.post(
          `${ENDPOINTS.SESSIONS}/start`,
          { login_time: loginTime, user_agent: navigator.userAgent },
          { headers: { Authorization: `Bearer ${token}` } },
        )
        sessionId = sessionRes.data.sessionId
      } catch (sessionError) {
        console.error('Error registrando sesión:', sessionError)
      }

      sessionExpiredManager.reset()

      const ok = authLogin(
        {
          id: user.id,
          firstName: user.first_name,
          lastName: user.last_name,
          email: user.email,
          role: user.role,
          sessionId,
          loginTime,
        },
        token,
      )

      if (!ok) throw new Error('Error en el proceso de autenticación')

      toast.success('¡Bienvenido!', {
        description: 'Has iniciado sesión correctamente',
      })

      router.replace(ROLE_HOME[role])
    } catch (error: any) {
      toast.error('Error', {
        description: error.response?.data?.message ?? 'Error en el inicio de sesión',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Iniciar sesión">
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Correo electrónico</FieldLabel>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ejemplo@correo.com"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Contraseña</FieldLabel>
            <PasswordInput
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresá tu contraseña"
              required
            />
          </Field>
          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? 'Verificando...' : 'Iniciar sesión'}
          </Button>
        </FieldGroup>
      </form>
      <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
        <p>
          ¿No tenés una cuenta?{' '}
          <Link href="/register" className="text-primary hover:underline">
            Registrate
          </Link>
        </p>
        <p>
          ¿Olvidaste tu contraseña?{' '}
          <Link href="/reset" className="text-primary hover:underline">
            Recuperala acá
          </Link>
        </p>
      </div>
    </AuthCard>
  )
}

export default function LoginPage() {
  return (
    <GuestOnly>
      <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY}>
        <LoginForm />
      </GoogleReCaptchaProvider>
    </GuestOnly>
  )
}
