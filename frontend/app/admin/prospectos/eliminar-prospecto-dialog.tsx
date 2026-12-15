'use client'

import { useState } from 'react'
import { Loader2, Trash2, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import type { Prospecto } from './types'

/**
 * Confirmación del borrado COMPLETO de un prospecto (testing): hay que escribir
 * el ID. Borra el prospecto y todo lo asociado y libera el teléfono para
 * volver a probar el alta con el mismo WhatsApp.
 */
export function EliminarProspectoDialog({
  open,
  onOpenChange,
  prospecto,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: Prospecto | null
  onConfirm: (prospecto: Prospecto) => Promise<void>
}) {
  const [confirmacion, setConfirmacion] = useState('')
  const [loading, setLoading] = useState(false)
  const coincide = !!prospecto && confirmacion.trim() === String(prospecto.id)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) setConfirmacion('')
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-destructive">
            <Trash2 className="mr-1 inline size-4" /> Eliminar prospecto
          </DialogTitle>
        </DialogHeader>
        {prospecto && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="space-y-1">
                <p>
                  Se va a borrar <strong>definitivamente</strong> a{' '}
                  <strong>
                    {prospecto.nombre} {prospecto.apellido}
                  </strong>{' '}
                  (#{prospecto.id}) y todo lo asociado: cotizaciones, solicitudes y documentos, conversaciones,
                  historial y su cuenta de autogestión.
                </p>
                <p className="text-muted-foreground">
                  El teléfono queda libre para volver a probar el alta. No se puede deshacer.
                </p>
              </div>
            </div>
            <Field>
              <FieldLabel htmlFor="confirmar-borrado">
                Para confirmar, escribí el ID del prospecto: <strong>{prospecto.id}</strong>
              </FieldLabel>
              <Input
                id="confirmar-borrado"
                inputMode="numeric"
                autoComplete="off"
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
              />
            </Field>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={!coincide || loading}
            onClick={async () => {
              if (!prospecto) return
              setLoading(true)
              try {
                await onConfirm(prospecto)
                setConfirmacion('')
              } finally {
                setLoading(false)
              }
            }}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            Eliminar definitivamente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
