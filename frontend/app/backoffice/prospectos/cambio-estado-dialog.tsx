'use client'

import { useState } from 'react'
import { Info, SquarePen } from 'lucide-react'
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
import { estadosDisponibles } from '../../admin/prospectos/helpers'
import type { ProspectoBO } from './types'

export function CambioEstadoDialog({
  open,
  onOpenChange,
  prospecto,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: ProspectoBO | null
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
          setNotas('')
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <SquarePen className="size-4" /> Cambiar estado del prospecto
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
              <FieldLabel>Estado</FieldLabel>
              <NativeSelect value={estado} onChange={(e) => setEstado(e.target.value)}>
                {estadosDisponibles.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Notas</FieldLabel>
              <Textarea rows={4} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Agregar notas sobre el cambio de estado..." />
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
