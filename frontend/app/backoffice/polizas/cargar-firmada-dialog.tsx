'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Check, FileUp, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { mensajeError, numeroPoliza } from './firma'
import type { Poliza } from './types'

// Carga manual de la póliza firmada (CargarPolizaFirmadaModal de Producción).
// El backend la guarda como documento poliza_firmada, pasa la póliza a
// venta_cerrada y actualiza Google Sheets.

const MAX_BYTES = 10 * 1024 * 1024
const URL_CARGAR_FIRMADA = `${API_URL}/polizas/documentos/firmada/cargar`

export function CargarFirmadaDialog({
  open,
  onOpenChange,
  poliza,
  onCargada,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onCargada: () => void
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const [progreso, setProgreso] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const cargando = progreso !== null

  useEffect(() => {
    if (!open) return
    setArchivo(null)
    setProgreso(null)
  }, [open])

  const elegir = (file?: File | null) => {
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Solo se aceptan archivos PDF')
      return
    }
    if (file.size > MAX_BYTES) {
      toast.error('El archivo no puede superar los 10 MB')
      return
    }
    setArchivo(file)
  }

  const cargar = async () => {
    if (!poliza || !archivo) return
    setProgreso(0)
    try {
      const fd = new FormData()
      fd.append('poliza_id', String(poliza.id))
      fd.append('poliza_firmada', archivo)
      const { data } = await api.post(URL_CARGAR_FIRMADA, fd, {
        onUploadProgress: (e) => {
          if (e.total) setProgreso(Math.round((e.loaded * 100) / e.total))
        },
      })
      if (data?.success === false) throw new Error(data?.message || data?.error)
      toast.success('Póliza firmada cargada', { description: 'La póliza quedó como venta cerrada y se actualizó Google Sheets.' })
      onCargada()
      onOpenChange(false)
    } catch (err) {
      toast.error('No se pudo cargar la póliza firmada', { description: await mensajeError(err, 'Intentá de nuevo.') })
    } finally {
      setProgreso(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !cargando && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="size-4" /> Cargar póliza firmada
          </DialogTitle>
          <DialogDescription>
            {poliza && <>Póliza {numeroPoliza(poliza)}. </>}Al cargarla, la póliza pasa a «Venta cerrada» y se actualiza Google
            Sheets con el enlace de descarga.
          </DialogDescription>
        </DialogHeader>

        <div
          role="button"
          tabIndex={0}
          onClick={() => !cargando && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !cargando) {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setArrastrando(true)
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault()
            setArrastrando(false)
            if (!cargando) elegir(e.dataTransfer.files?.[0])
          }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm transition-colors ${
            arrastrando ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
          }`}
        >
          {archivo ? (
            <>
              <Check className="size-6 text-primary" />
              <span className="max-w-full truncate font-medium">{archivo.name}</span>
              <span className="text-xs text-muted-foreground">{(archivo.size / 1024 / 1024).toFixed(2)} MB · tocá para cambiarlo</span>
            </>
          ) : (
            <>
              <FileUp className="size-6 text-muted-foreground" />
              <span className="font-medium">Hacé clic o arrastrá el PDF firmado</span>
              <span className="text-xs text-muted-foreground">Solo PDF, hasta 10 MB</span>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              elegir(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>

        {cargando && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Cargando…</span>
              <span className="tabular-nums">{progreso} %</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progreso}%` }} />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            Cancelar
          </Button>
          <Button onClick={cargar} disabled={!archivo || cargando}>
            {cargando ? <Loader2 className="animate-spin" /> : <FileUp />}
            {cargando ? 'Cargando...' : 'Cargar póliza firmada'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
