'use client'

import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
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
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import type { Poliza } from './types'

export interface EnviarFirmaValores {
  signerName: string
  signerEmail: string
  emailMessage: string
  requireBiometric: boolean
}

export function EnviarFirmaDialog({
  open,
  onOpenChange,
  poliza,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onConfirm: (valores: EnviarFirmaValores) => Promise<void>
}) {
  const [signerName, setSignerName] = useState('')
  const [signerEmail, setSignerEmail] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [requireBiometric, setRequireBiometric] = useState(true)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (poliza) {
      setSignerName(`${poliza.prospecto_nombre} ${poliza.prospecto_apellido}`.trim())
      setSignerEmail(poliza.prospecto_email ?? '')
      setEmailMessage('')
      setRequireBiometric(true)
    }
  }, [poliza])

  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signerEmail)
  const yaEnviada = poliza?.estado_firma === 'pending' || poliza?.estado_firma === 'signed'

  const handleConfirm = async () => {
    if (!signerName.trim() || !emailValido) return
    setLoading(true)
    try {
      await onConfirm({ signerName: signerName.trim(), signerEmail: signerEmail.trim(), emailMessage: emailMessage.trim(), requireBiometric })
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <Send className="size-4" /> {poliza?.estado_firma === 'signed' ? 'Reenviar póliza a firma' : 'Enviar póliza a firma'}
          </DialogTitle>
          {poliza && (
            <DialogDescription>
              Póliza {poliza.numero_poliza_oficial ?? poliza.numero_poliza} — {poliza.prospecto_nombre} {poliza.prospecto_apellido}
            </DialogDescription>
          )}
        </DialogHeader>

        {yaEnviada && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 p-2.5 text-xs text-warning-foreground">
            {poliza?.estado_firma === 'signed'
              ? 'Esta póliza ya fue firmada. Si continuás, se enviará una nueva solicitud de firma.'
              : 'Ya hay una solicitud de firma pendiente para esta póliza. Si continuás, se expira la anterior y se envía una nueva.'}
          </p>
        )}

        <Field>
          <FieldLabel>Nombre del firmante</FieldLabel>
          <Input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Nombre y apellido" />
        </Field>

        <Field>
          <FieldLabel>Email del firmante</FieldLabel>
          <Input type="email" value={signerEmail} onChange={(e) => setSignerEmail(e.target.value)} placeholder="cliente@correo.com" aria-invalid={signerEmail.length > 0 && !emailValido} />
        </Field>

        <Field>
          <FieldLabel>Mensaje adicional (opcional)</FieldLabel>
          <Textarea value={emailMessage} onChange={(e) => setEmailMessage(e.target.value)} rows={2} placeholder="Se incluye en el email de firma" />
        </Field>

        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={requireBiometric} onCheckedChange={(checked) => setRequireBiometric(checked === true)} />
          Requerir validación biométrica (foto del rostro)
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!signerName.trim() || !emailValido || loading} onClick={handleConfirm}>
            {loading ? 'Enviando...' : 'Enviar a firma'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
