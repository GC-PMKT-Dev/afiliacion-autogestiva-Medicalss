'use client'

import { useState } from 'react'
import { UserCog, Tag } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Field, FieldLabel } from '@/components/ui/field'
import type { Categoria, Supervisor, Vendedor } from './types'

export function CategoriaDialog({
  open,
  onOpenChange,
  vendedor,
  categorias,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendedor: Vendedor | null
  categorias: Categoria[]
  onSave: (categoriaId: string) => Promise<void>
}) {
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next && vendedor) setValue(vendedor.categoria_id ? String(vendedor.categoria_id) : '')
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <Tag className="mr-1 inline size-4" /> Cambiar categoría de vendedor
          </DialogTitle>
        </DialogHeader>
        {vendedor && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setSaving(true)
              try {
                await onSave(value)
              } finally {
                setSaving(false)
              }
            }}
          >
            <div className="mb-3 text-sm">
              <strong>Vendedor:</strong> {vendedor.first_name} {vendedor.last_name}
            </div>
            <Field>
              <FieldLabel htmlFor="categoria">Nueva categoría</FieldLabel>
              <NativeSelect id="categoria" value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="">Sin categoría asignada</option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nombre} (Prioridad: {cat.prioridad})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                <Tag /> {saving ? 'Guardando...' : 'Cambiar categoría'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function SupervisorDialog({
  open,
  onOpenChange,
  vendedor,
  supervisores,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendedor: Vendedor | null
  supervisores: Supervisor[]
  onSave: (supervisorId: string) => Promise<void>
}) {
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const supervisorActual = supervisores.find((s) => s.id === vendedor?.supervisor_id)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next && vendedor) setValue(vendedor.supervisor_id ? String(vendedor.supervisor_id) : '')
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <UserCog className="mr-1 inline size-4" /> Asignar supervisor
          </DialogTitle>
        </DialogHeader>
        {vendedor && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setSaving(true)
              try {
                await onSave(value)
              } finally {
                setSaving(false)
              }
            }}
          >
            <div className="mb-1 text-sm">
              <strong>Vendedor:</strong> {vendedor.first_name} {vendedor.last_name}
            </div>
            <div className="mb-3 text-sm text-muted-foreground">
              Supervisor actual: {supervisorActual ? `${supervisorActual.first_name} ${supervisorActual.last_name}` : 'Sin asignar'}
            </div>
            <Field>
              <FieldLabel htmlFor="supervisor">Nuevo supervisor</FieldLabel>
              <NativeSelect id="supervisor" value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="">-- Quitar supervisor (sin asignar) --</option>
                {supervisores
                  .filter((s) => s.is_enabled)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.first_name} {s.last_name} ({s.total_vendedores ?? 0} vendedores)
                    </option>
                  ))}
              </NativeSelect>
            </Field>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                <UserCog /> {saving ? 'Guardando...' : value ? 'Asignar supervisor' : 'Quitar supervisor'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
