'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { NativeSelect } from '@/components/ui/native-select'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { TIPOS_PRESTADOR, emptyPrestadorForm, type Prestador, type PrestadorFormData } from './types'

export function PrestadorFormDialog({
  open,
  onOpenChange,
  prestador,
  loading,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prestador: Prestador | null
  loading: boolean
  onSave: (data: PrestadorFormData) => Promise<void>
}) {
  const [form, setForm] = useState<PrestadorFormData>(emptyPrestadorForm)

  useEffect(() => {
    if (open) {
      setForm(
        prestador
          ? {
              nombre: prestador.nombre,
              especialidad: prestador.especialidad ?? '',
              telefono: prestador.telefono ?? '',
              email: prestador.email ?? '',
              direccion: prestador.direccion ?? '',
              localidad: prestador.localidad ?? '',
              provincia: prestador.provincia ?? '',
              codigo_postal: prestador.codigo_postal ?? '',
              matricula: prestador.matricula ?? '',
              tipo_prestador: prestador.tipo_prestador,
              estado: !!prestador.estado,
              observaciones: prestador.observaciones ?? '',
            }
          : emptyPrestadorForm,
      )
    }
  }, [open, prestador])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{prestador ? 'Editar prestador' : 'Agregar prestador'}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await onSave(form)
          }}
        >
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
              <Field>
                <FieldLabel htmlFor="nombre">Nombre *</FieldLabel>
                <Input id="nombre" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Nombre del prestador" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="tipo">Tipo *</FieldLabel>
                <NativeSelect id="tipo" value={form.tipo_prestador} onChange={(e) => setForm((f) => ({ ...f, tipo_prestador: e.target.value }))} required>
                  {TIPOS_PRESTADOR.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="especialidad">Especialidad</FieldLabel>
                <Input id="especialidad" value={form.especialidad} onChange={(e) => setForm((f) => ({ ...f, especialidad: e.target.value }))} placeholder="Ej: Cardiología, Medicina General" />
              </Field>
              <Field>
                <FieldLabel htmlFor="matricula">Matrícula</FieldLabel>
                <Input id="matricula" value={form.matricula} onChange={(e) => setForm((f) => ({ ...f, matricula: e.target.value }))} placeholder="Número de matrícula profesional" />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="telefono">Teléfono</FieldLabel>
                <Input id="telefono" value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} placeholder="Teléfono de contacto" />
              </Field>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="email@ejemplo.com" />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="direccion">Dirección</FieldLabel>
              <Input id="direccion" value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} placeholder="Dirección completa" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="localidad">Localidad</FieldLabel>
                <Input id="localidad" value={form.localidad} onChange={(e) => setForm((f) => ({ ...f, localidad: e.target.value }))} placeholder="Ciudad o localidad" />
              </Field>
              <Field>
                <FieldLabel htmlFor="provincia">Provincia</FieldLabel>
                <Input id="provincia" value={form.provincia} onChange={(e) => setForm((f) => ({ ...f, provincia: e.target.value }))} placeholder="Provincia" />
              </Field>
              <Field>
                <FieldLabel htmlFor="cp">Código postal</FieldLabel>
                <Input id="cp" value={form.codigo_postal} onChange={(e) => setForm((f) => ({ ...f, codigo_postal: e.target.value }))} placeholder="CP" />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
              <Textarea
                id="observaciones"
                rows={3}
                value={form.observaciones}
                onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
                placeholder="Notas adicionales sobre el prestador..."
              />
            </Field>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.estado} onCheckedChange={(checked: boolean) => setForm((f) => ({ ...f, estado: checked }))} />
              Prestador activo
            </label>
          </FieldGroup>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              <Check /> {loading ? 'Guardando...' : prestador ? 'Actualizar' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
