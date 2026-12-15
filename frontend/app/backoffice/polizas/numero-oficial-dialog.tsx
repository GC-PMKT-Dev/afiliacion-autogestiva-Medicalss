'use client'

import { useState } from 'react'
import { Hash } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import type { Poliza } from './types'

// En la venta con asesor el número oficial lo cargaba el vendedor; en autogestión lo asigna Back Office.
export function NumeroOficialDialog({
  open,
  onOpenChange,
  poliza,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onConfirm: (numero: string) => Promise<void>
}) {
  const [numero, setNumero] = useState('')
  const [loading, setLoading] = useState(false)
  const valor = numero.trim()

  const guardar = async () => {
    if (!valor || loading) return
    setLoading(true)
    try {
      await onConfirm(valor)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setNumero(poliza?.numero_poliza_oficial ?? '')
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <Hash className="size-4" /> {poliza?.numero_poliza_oficial ? 'Cambiar' : 'Asignar'} número de póliza oficial
          </DialogTitle>
          {poliza && (
            <DialogDescription>
              Solicitud #{poliza.numero_poliza} — {poliza.prospecto_nombre} {poliza.prospecto_apellido}
            </DialogDescription>
          )}
        </DialogHeader>
        <Field>
          <FieldLabel>Número de póliza oficial</FieldLabel>
          <Input
            autoFocus
            maxLength={50}
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && guardar()}
            placeholder="Ej: 123456"
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={loading || !valor || valor === poliza?.numero_poliza_oficial} onClick={guardar}>
            {loading ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
