'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { PasswordInput } from '@/components/auth/password-input'
import { PasswordRequirements } from '@/components/auth/password-requirements'
import { validatePassword } from '@/lib/password'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'
import { ROLES, type Usuario } from './roles'

interface FormState {
  first_name: string
  last_name: string
  email: string
  phone_number: string
  role: number
  password: string
}

const emptyForm: FormState = {
  first_name: '',
  last_name: '',
  email: '',
  phone_number: '',
  role: 1,
  password: '',
}

export function UserFormDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: Usuario | null
  onSaved: () => void
}) {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [loading, setLoading] = useState(false)
  const [showRequirements, setShowRequirements] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(
        user
          ? {
              first_name: user.first_name,
              last_name: user.last_name,
              email: user.email,
              phone_number: user.phone_number ?? '',
              role: user.role,
              password: '',
            }
          : emptyForm,
      )
      setShowRequirements(false)
    }
  }, [open, user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!user && form.password) {
      const passwordError = validatePassword(form.password)
      if (passwordError) {
        toast.error('Contraseña inválida', { description: passwordError })
        return
      }
    }

    setLoading(true)
    try {
      if (user) {
        const { password, ...dataToUpdate } = form
        const { data } = await api.put(`${ENDPOINTS.ADMIN}/update-user/${user.id}`, dataToUpdate)
        if (data?.emailChanged) {
          toast.warning('Usuario actualizado', {
            description: 'El email cambió, la verificación fue reseteada. Podés reenviarla desde la tabla.',
          })
        } else {
          toast.success('Usuario actualizado correctamente')
        }
      } else {
        await api.post(`${ENDPOINTS.ADMIN}/create-user`, form)
        toast.success('Usuario creado correctamente', {
          description: 'Se envió un email de verificación.',
        })
      }
      onOpenChange(false)
      onSaved()
    } catch (error: any) {
      const data = error.response?.data
      const message = data?.details?.length
        ? data.details.map((d: any) => d.message).join('; ')
        : data?.errores?.join(', ') ?? data?.message ?? 'No se pudo guardar el usuario.'
      toast.error('Error', { description: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? 'Editar usuario' : 'Crear usuario'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="first_name">Nombre</FieldLabel>
                <Input
                  id="first_name"
                  value={form.first_name}
                  onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
                  disabled={loading}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="last_name">Apellido</FieldLabel>
                <Input
                  id="last_name"
                  value={form.last_name}
                  onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
                  disabled={loading}
                  required
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="email">Correo electrónico</FieldLabel>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                disabled={loading}
                required
              />
              <FieldDescription>
                {user
                  ? 'Se validará que el email no esté siendo usado por otro usuario.'
                  : 'Se enviará un email de verificación a esta dirección.'}
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="phone_number">Teléfono</FieldLabel>
              <Input
                id="phone_number"
                value={form.phone_number}
                onChange={(e) => setForm((p) => ({ ...p, phone_number: e.target.value }))}
                disabled={loading}
                placeholder="Ej: +1234567890"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="role">Rol</FieldLabel>
              <NativeSelect
                id="role"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: Number(e.target.value) }))}
                disabled={loading}
                required
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
              <FieldDescription>Define los permisos y accesos del usuario en el sistema.</FieldDescription>
            </Field>

            {!user && (
              <Field>
                <FieldLabel htmlFor="password">Contraseña temporal</FieldLabel>
                <PasswordInput
                  id="password"
                  value={form.password}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, password: e.target.value }))
                    setShowRequirements(e.target.value.length > 0)
                  }}
                  disabled={loading}
                  required
                  placeholder="Ingresá una contraseña segura temporal"
                />
                {showRequirements && <PasswordRequirements password={form.password} />}
                <FieldDescription>El usuario deberá cambiar esta contraseña en su primer inicio de sesión.</FieldDescription>
              </Field>
            )}
          </FieldGroup>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (user ? 'Actualizando...' : 'Creando...') : user ? 'Actualizar usuario' : 'Crear usuario'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
