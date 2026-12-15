'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { AuthCard } from '@/components/auth/auth-card'
import { PasswordInput } from '@/components/auth/password-input'
import { PasswordRequirements } from '@/components/auth/password-requirements'
import { GuestOnly } from '@/components/auth/guest-only'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'
import { validatePassword } from '@/lib/password'

function ResetPasswordForm() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<{ password?: string | null; confirmPassword?: string | null }>({})
  const [showRequirements, setShowRequirements] = useState(false)
  const [loading, setLoading] = useState(false)

  const validate = () => {
    const newErrors: typeof errors = {}
    const passwordError = validatePassword(password)
    if (passwordError) newErrors.password = passwordError
    if (password !== confirmPassword) newErrors.confirmPassword = 'Las contraseñas no coinciden'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const { data } = await api.post(`${ENDPOINTS.AUTH}/reset-password/${token}`, { password })
      toast.success('¡Contraseña actualizada!', {
        description: data.message ?? 'Tu contraseña ha sido restablecida correctamente.',
      })
      router.replace('/login')
    } catch (error: any) {
      toast.error('Error', {
        description: error.response?.data?.message ?? 'Error al restablecer la contraseña',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Restablecer contraseña">
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Nueva contraseña</FieldLabel>
            <PasswordInput
              id="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setErrors((prev) => ({ ...prev, password: null }))
                setShowRequirements(e.target.value.length > 0)
              }}
              placeholder="Contraseña segura"
              required
            />
            <FieldError>{errors.password}</FieldError>
            {showRequirements && <PasswordRequirements password={password} />}
          </Field>
          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="confirmPassword">Confirmar nueva contraseña</FieldLabel>
            <PasswordInput
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                setErrors((prev) => ({ ...prev, confirmPassword: null }))
              }}
              placeholder="Repetí tu nueva contraseña"
              required
            />
            <FieldError>{errors.confirmPassword}</FieldError>
          </Field>
          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? 'Procesando...' : 'Restablecer contraseña'}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

export default function ResetPasswordPage() {
  return (
    <GuestOnly>
      <ResetPasswordForm />
    </GuestOnly>
  )
}
