'use client'

import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/auth/password-input'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'

interface FormState {
  first_name: string
  last_name: string
  email: string
  phone_number: string
  password: string
}

const emptyForm: FormState = { first_name: '', last_name: '', email: '', phone_number: '', password: '' }

export function CrearAdministrativoDialog({
  open,
  onOpenChange,
  loading,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  onCreate: (form: FormState) => Promise<void>
}) {
  const [form, setForm] = useState<FormState>(emptyForm)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setForm(emptyForm)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <UserPlus className="size-4 text-amber-600" /> Nuevo administrativo
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await onCreate(form)
          }}
        >
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="first_name">Nombre *</FieldLabel>
                <Input id="first_name" required value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} />
              </Field>
              <Field>
                <FieldLabel htmlFor="last_name">Apellido *</FieldLabel>
                <Input id="last_name" required value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="email">Email *</FieldLabel>
              <Input id="email" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </Field>
            <Field>
              <FieldLabel htmlFor="phone_number">Teléfono *</FieldLabel>
              <Input id="phone_number" required placeholder="Ej: 3515551234" value={form.phone_number} onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))} />
              <FieldDescription>Mínimo 10 dígitos (solo números, espacios, +, - o paréntesis)</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Contraseña *</FieldLabel>
              <PasswordInput id="password" required minLength={8} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
              <FieldDescription>Mínimo 8 caracteres: mayúscula, minúscula, número y símbolo (Ej: Abc*1234)</FieldDescription>
            </Field>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs">
              <strong>Rol asignado automáticamente:</strong> Administrativo (5)
            </div>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              <UserPlus /> {loading ? 'Creando...' : 'Crear administrativo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
