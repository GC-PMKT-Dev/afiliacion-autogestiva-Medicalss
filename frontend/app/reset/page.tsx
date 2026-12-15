'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { AuthCard } from '@/components/auth/auth-card'
import { GuestOnly } from '@/components/auth/guest-only'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'

function RequestResetForm() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.includes('@') || !email.includes('.')) {
      toast.error('Email inválido', {
        description: 'Por favor ingresá un correo electrónico válido',
      })
      return
    }

    setLoading(true)
    try {
      const { data } = await api.post(`${ENDPOINTS.AUTH}/request-password-reset`, { email })
      toast.success('¡Solicitud enviada!', {
        description:
          data.message ??
          'Hemos enviado un enlace de recuperación a tu correo. Si no lo ves en tu bandeja principal, revisá spam.',
      })
      setEmail('')
    } catch (error: any) {
      toast.error('Error', {
        description: error.response?.data?.message ?? 'Error al solicitar el restablecimiento de contraseña',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Recuperar contraseña">
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Correo electrónico</FieldLabel>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ingresá tu correo registrado"
              required
            />
            <FieldDescription>Te enviaremos un enlace para restablecer tu contraseña.</FieldDescription>
          </Field>
          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? 'Enviando...' : 'Enviar instrucciones'}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

export default function RequestResetPage() {
  return (
    <GuestOnly>
      <RequestResetForm />
    </GuestOnly>
  )
}
