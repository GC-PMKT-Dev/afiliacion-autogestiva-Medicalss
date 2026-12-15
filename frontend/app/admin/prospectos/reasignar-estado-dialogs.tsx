'use client'

import { useState } from 'react'
import { ArrowLeftRight, Info, SquarePen } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { Field, FieldLabel } from '@/components/ui/field'
import { estadosDisponibles } from './helpers'
import type { Prospecto, VendedorSimple } from './types'

export function ReasignarDialog({
  open,
  onOpenChange,
  prospecto,
  vendedores,
  onReasignar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: Prospecto | null
  vendedores: VendedorSimple[]
  onReasignar: (vendedorId: string) => Promise<void>
}) {
  const [vendedorId, setVendedorId] = useState('')
  const [loading, setLoading] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setVendedorId('')
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <ArrowLeftRight className="mr-1 inline size-4" /> Reasignar vendedor
          </DialogTitle>
        </DialogHeader>
        {prospecto && (
          <>
            <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <span>
                Reasignando el prospecto: <strong>{prospecto.nombre} {prospecto.apellido}</strong>
              </span>
            </div>
            <Field>
              <FieldLabel htmlFor="vendedor">Seleccionar nuevo vendedor</FieldLabel>
              <NativeSelect id="vendedor" value={vendedorId} onChange={(e) => setVendedorId(e.target.value)}>
                <option value="">-- Seleccionar vendedor --</option>
                {vendedores.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.first_name} {v.last_name} ({v.email})
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!vendedorId || loading}
            onClick={async () => {
              setLoading(true)
              try {
                await onReasignar(vendedorId)
              } finally {
                setLoading(false)
              }
            }}
          >
            {loading ? 'Reasignando...' : 'Reasignar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function CambioEstadoDialog({
  open,
  onOpenChange,
  prospecto,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: Prospecto | null
  onSave: (estado: string, notas: string) => Promise<void>
}) {
  const [estado, setEstado] = useState('')
  const [notas, setNotas] = useState('')
  const [loading, setLoading] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next && prospecto) {
          setEstado(prospecto.estado)
          setNotas(prospecto.notas ?? '')
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <SquarePen className="mr-1 inline size-4" /> Cambiar estado del prospecto
          </DialogTitle>
        </DialogHeader>
        {prospecto && (
          <>
            <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
              <span>
                Editando: <strong>{prospecto.nombre} {prospecto.apellido}</strong>
              </span>
            </div>
            <Field>
              <FieldLabel htmlFor="estado">Estado</FieldLabel>
              <NativeSelect id="estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
                {estadosDisponibles.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="notas">Notas</FieldLabel>
              <Textarea
                id="notas"
                rows={4}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Agregar notas sobre el cambio de estado..."
              />
            </Field>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={loading}
            onClick={async () => {
              setLoading(true)
              try {
                await onSave(estado, notas)
              } finally {
                setLoading(false)
              }
            }}
          >
            {loading ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
