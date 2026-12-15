'use client'

import { useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import { estadoBadgeInfo } from './estado-badge'
import type { Poliza } from './types'

export function CambiarEstadoDialog({
  open,
  onOpenChange,
  poliza,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onConfirm: (estado: string, motivo: string) => Promise<void>
}) {
  const [estado, setEstado] = useState('')
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)
  const actual = poliza ? estadoBadgeInfo(poliza.estado) : null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) {
          setEstado('')
          setMotivo('')
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <ArrowLeftRight className="size-4" /> Cambiar estado de póliza
          </DialogTitle>
        </DialogHeader>
        {poliza && (
          <>
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
              <div>
                <strong>Póliza:</strong> {poliza.numero_poliza_oficial ?? poliza.numero_poliza}
              </div>
              <div>
                <strong>Cliente:</strong> {poliza.prospecto_nombre} {poliza.prospecto_apellido}
              </div>
              <div>
                <strong>Estado actual:</strong> {actual && <Badge variant={actual.variant}>{actual.text}</Badge>}
              </div>
            </div>

            <Field>
              <FieldLabel>Nuevo estado</FieldLabel>
              <NativeSelect value={estado} onChange={(e) => setEstado(e.target.value)}>
                <option value="">Seleccionar estado...</option>
                <option value="asesor">Asesor</option>
                <option value="supervisor">Supervisor</option>
                <option value="back_office">Back Office</option>
                <option value="venta_cerrada">Venta Cerrada</option>
                <option value="venta_rechazada">Venta Rechazada</option>
              </NativeSelect>
            </Field>

            <Field>
              <FieldLabel>Motivo del cambio</FieldLabel>
              <Textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Describí el motivo del cambio de estado..." />
            </Field>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={loading || !estado || !motivo.trim()}
            onClick={async () => {
              setLoading(true)
              try {
                await onConfirm(estado, motivo)
              } finally {
                setLoading(false)
              }
            }}
          >
            {loading ? 'Guardando...' : 'Cambiar estado'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
