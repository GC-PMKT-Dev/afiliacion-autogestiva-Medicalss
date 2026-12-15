'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, RefreshCw } from 'lucide-react'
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
import { Field, FieldLabel } from '@/components/ui/field'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { mensajeError } from './firma'
import type { Documento } from './types'

/** Reemplaza el archivo de un documento de la póliza, dejando el motivo en el historial. */
export function ActualizarDocumentoDialog({
  open,
  onOpenChange,
  documento,
  onActualizado,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  documento: Documento | null
  onActualizado: () => void
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!open) return
    setArchivo(null)
    setMotivo('')
  }, [open])

  const guardar = async () => {
    if (!documento || !archivo || !motivo.trim()) return
    setGuardando(true)
    try {
      const fd = new FormData()
      fd.append('documento', archivo)
      fd.append('motivo_actualizacion', motivo.trim())
      const { data } = await api.put(`${API_URL}/backoffice/polizas/documentos/${documento.id}/actualizar`, fd)
      if (data?.success === false) throw new Error(data?.message)
      toast.success('Documento actualizado')
      onActualizado()
      onOpenChange(false)
    } catch (err) {
      toast.error('No se pudo actualizar el documento', { description: await mensajeError(err, 'Intentá de nuevo.') })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !guardando && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="size-4" /> Actualizar documento
          </DialogTitle>
          {documento && <DialogDescription className="truncate">Actual: {documento.nombre_original}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-3">
          <Field>
            <FieldLabel>Nuevo archivo</FieldLabel>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={guardando}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                if (file && file.size > 10 * 1024 * 1024) {
                  toast.error('El archivo supera los 10 MB')
                  e.target.value = ''
                  return
                }
                setArchivo(file)
              }}
            />
            <p className="text-xs text-muted-foreground">PDF, JPG o PNG de hasta 10 MB.</p>
          </Field>
          <Field>
            <FieldLabel>Motivo de la actualización</FieldLabel>
            <Textarea
              rows={3}
              value={motivo}
              disabled={guardando}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: documento ilegible, información incorrecta..."
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={guardando || !archivo || !motivo.trim()}>
            {guardando ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {guardando ? 'Actualizando...' : 'Actualizar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
