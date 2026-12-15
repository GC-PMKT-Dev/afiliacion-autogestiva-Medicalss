'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { CheckCircle2, Loader2, Mail, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthCard } from '@/components/auth/auth-card'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'

type Status = 'pending' | 'loading' | 'success' | 'error'

export default function VerifyEmailPage() {
  const { token } = useParams<{ token: string }>()
  const [status, setStatus] = useState<Status>('pending')
  const [message, setMessage] = useState('')

  const handleVerification = async () => {
    setStatus('loading')
    try {
      const { data } = await api.get(`${ENDPOINTS.AUTH}/verify/${token}`)
      setStatus('success')
      setMessage(data.message ?? 'Tu cuenta ha sido verificada correctamente.')
      toast.success('¡Verificación exitosa!', { description: data.message })
    } catch (error: any) {
      setStatus('error')
      const errMessage =
        error.response?.data?.message ?? 'No se pudo verificar tu cuenta. El enlace podría haber expirado.'
      setMessage(errMessage)
      toast.error('Error de verificación', { description: errMessage })
    }
  }

  const variant = status === 'success' ? 'success' : status === 'error' ? 'destructive' : 'primary'
  const title = {
    pending: 'Verificación de cuenta',
    loading: 'Verificando cuenta...',
    success: '¡Cuenta verificada!',
    error: 'Error de verificación',
  }[status]

  return (
    <AuthCard title={title} variant={variant}>
      <div className="flex flex-col items-center gap-4 text-center">
        {status === 'pending' && (
          <>
            <Mail className="size-16 text-primary" />
            <h2 className="text-base font-semibold">¡Estás a un paso de completar tu registro!</h2>
            <p className="text-sm text-muted-foreground">
              Para verificar tu cuenta, hacé clic en el botón de abajo.
            </p>
            <Button size="lg" onClick={handleVerification} className="w-full">
              Verificar mi cuenta
            </Button>
          </>
        )}

        {status === 'loading' && (
          <>
            <Loader2 className="size-10 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Estamos verificando tu cuenta, por favor esperá...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="size-16 text-emerald-600" />
            <h2 className="text-base font-semibold">¡Tu cuenta ha sido verificada con éxito!</h2>
            <p className="text-sm text-muted-foreground">{message}</p>
            <Button size="lg" render={<Link href="/login" />} className="w-full">
              Iniciar sesión
            </Button>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="size-16 text-destructive" />
            <h2 className="text-base font-semibold">No pudimos verificar tu cuenta</h2>
            <p className="text-sm text-muted-foreground">{message}</p>
            <div className="flex w-full gap-2">
              <Button className="flex-1" render={<Link href="/login" />}>
                Ir al inicio de sesión
              </Button>
              <Button variant="outline" className="flex-1" render={<Link href="/reset" />}>
                Solicitar nuevo enlace
              </Button>
            </div>
          </>
        )}
      </div>
    </AuthCard>
  )
}
