'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { AuthCard } from '@/components/auth/auth-card'
import { PasswordInput } from '@/components/auth/password-input'
import { PasswordRequirements } from '@/components/auth/password-requirements'
import { GuestOnly } from '@/components/auth/guest-only'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'
import { validatePassword } from '@/lib/password'

interface FormState {
  first_name: string
  last_name: string
  email: string
  phone_number: string
  password: string
  password_confirmation: string
}

const emptyForm: FormState = {
  first_name: '',
  last_name: '',
  email: '',
  phone_number: '',
  password: '',
  password_confirmation: '',
}

function extractFieldErrors(error: any): Record<string, string> | null {
  const data = error?.response?.data ?? {}
  const candidates = [
    data.errors,
    data.details,
    data.validationErrors,
    data.errorFields,
    data.fieldErrors,
    data.errores,
    Array.isArray(data.error) ? data.error : null,
  ].filter(Boolean)

  const array = Array.isArray(candidates[0]) ? candidates[0] : null
  if (!array?.length) return null

  const fieldErrors: Record<string, string> = {}
  array.forEach((e: any, idx: number) => {
    const field = e.field || e.param || e.path || e.name || e.campo || `campo_${idx + 1}`
    const message = e.message || e.msg || e.error || e.mensaje || 'Dato inválido'
    fieldErrors[field] = message
  })
  return fieldErrors
}

function RegisterForm() {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [showRequirements, setShowRequirements] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleChange =
    (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value
      setForm((prev) => ({ ...prev, [field]: value }))
      setErrors((prev) => ({ ...prev, [field]: null }))

      if (field === 'password') setShowRequirements(value.length > 0)

      if (field === 'password_confirmation' || field === 'password') {
        const password = field === 'password' ? value : form.password
        const confirmation = field === 'password_confirmation' ? value : form.password_confirmation
        if (password && confirmation) {
          setErrors((prev) => ({
            ...prev,
            password_confirmation: password !== confirmation ? 'Las contraseñas no coinciden' : null,
          }))
        }
      }
    }

  const validate = () => {
    const newErrors: Record<string, string | null> = {}
    const passwordError = validatePassword(form.password)
    if (passwordError) newErrors.password = passwordError
    if (form.password !== form.password_confirmation) {
      newErrors.password_confirmation = 'Las contraseñas no coinciden'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const { data } = await api.post(`${ENDPOINTS.AUTH}/register`, form)
      toast.success('¡Registro exitoso!', {
        description: data.message ?? 'Tu cuenta ha sido creada correctamente',
      })
      router.push('/login')
    } catch (error: any) {
      const fieldErrors = extractFieldErrors(error)
      if (fieldErrors) {
        setErrors((prev) => ({ ...prev, ...fieldErrors }))
        toast.error('Errores de validación', {
          description: 'Revisá los campos marcados en el formulario.',
        })
      } else {
        toast.error('Error', {
          description: error.response?.data?.message ?? 'Error al procesar la solicitud',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Registro de usuario" className="max-w-lg">
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.first_name}>
              <FieldLabel htmlFor="first_name">Nombre</FieldLabel>
              <Input
                id="first_name"
                value={form.first_name}
                onChange={handleChange('first_name')}
                placeholder="Tu nombre"
                required
              />
              <FieldError>{errors.first_name}</FieldError>
            </Field>
            <Field data-invalid={!!errors.last_name}>
              <FieldLabel htmlFor="last_name">Apellido</FieldLabel>
              <Input
                id="last_name"
                value={form.last_name}
                onChange={handleChange('last_name')}
                placeholder="Tu apellido"
                required
              />
              <FieldError>{errors.last_name}</FieldError>
            </Field>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">Correo</FieldLabel>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="ejemplo@correo.com"
                required
              />
              <FieldError>{errors.email}</FieldError>
            </Field>
            <Field data-invalid={!!errors.phone_number}>
              <FieldLabel htmlFor="phone_number">Teléfono</FieldLabel>
              <Input
                id="phone_number"
                value={form.phone_number}
                onChange={handleChange('phone_number')}
                placeholder="Número de teléfono"
              />
              <FieldError>{errors.phone_number}</FieldError>
            </Field>
          </div>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Contraseña</FieldLabel>
            <PasswordInput
              id="password"
              value={form.password}
              onChange={handleChange('password')}
              placeholder="Contraseña segura"
              required
            />
            <FieldError>{errors.password}</FieldError>
            {showRequirements && <PasswordRequirements password={form.password} />}
          </Field>

          <Field data-invalid={!!errors.password_confirmation}>
            <FieldLabel htmlFor="password_confirmation">Confirmar contraseña</FieldLabel>
            <PasswordInput
              id="password_confirmation"
              value={form.password_confirmation}
              onChange={handleChange('password_confirmation')}
              placeholder="Repetí tu contraseña"
              required
            />
            <FieldError>{errors.password_confirmation}</FieldError>
          </Field>

          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? 'Registrando...' : 'Registrarse'}
          </Button>
        </FieldGroup>
      </form>
      <div className="mt-6 text-center text-sm text-muted-foreground">
        ¿Ya tenés una cuenta?{' '}
        <Link href="/login" className="text-primary hover:underline">
          Iniciá sesión acá
        </Link>
      </div>
    </AuthCard>
  )
}

export default function RegisterPage() {
  return (
    <GuestOnly>
      <RegisterForm />
    </GuestOnly>
  )
}
