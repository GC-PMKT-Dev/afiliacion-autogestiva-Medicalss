'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { FileText, Loader2, Plus, Trash2, Upload } from 'lucide-react'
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
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { mensajeError, numeroPoliza } from './firma'
import type { Poliza } from './types'

// Documentos libres con título (igual que SubirDocumentosLibresModal de
// Producción): se guardan como documento_adicional y el título va en observaciones.

const MAX_ITEMS = 10
const MAX_BYTES = 10 * 1024 * 1024
const TIPOS_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

interface Item {
  id: number
  file: File | null
  titulo: string
}

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`

export function SubirDocumentosDialog({
  open,
  onOpenChange,
  poliza,
  onSubidos,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onSubidos: () => void
}) {
  const [items, setItems] = useState<Item[]>([{ id: 1, file: null, titulo: '' }])
  const [subiendo, setSubiendo] = useState(false)
  const [progreso, setProgreso] = useState({ actual: 0, total: 0, titulo: '' })
  const nextId = useRef(2)

  useEffect(() => {
    if (!open) return
    setItems([{ id: 1, file: null, titulo: '' }])
    setProgreso({ actual: 0, total: 0, titulo: '' })
    nextId.current = 2
  }, [open])

  const actualizar = (id: number, cambios: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...cambios } : i)))

  const elegirArchivo = (id: number, file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_BYTES) {
      toast.error('Archivo demasiado grande', { description: 'El tamaño máximo es 10 MB.' })
      return
    }
    if (!TIPOS_PERMITIDOS.includes(file.type)) {
      toast.error('Formato no permitido', { description: 'Solo JPG, PNG, PDF, DOC y DOCX.' })
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, file, titulo: i.titulo.trim() ? i.titulo : file.name.replace(/\.[^.]+$/, '') } : i)),
    )
  }

  const conArchivo = items.filter((i) => i.file)
  const faltanTitulos = conArchivo.some((i) => !i.titulo.trim())

  const subir = async () => {
    if (!poliza || conArchivo.length === 0 || faltanTitulos) return
    setSubiendo(true)
    const errores: string[] = []
    let subidos = 0
    for (let n = 0; n < conArchivo.length; n++) {
      const item = conArchivo[n]
      const titulo = item.titulo.trim()
      setProgreso({ actual: n, total: conArchivo.length, titulo })
      try {
        const fd = new FormData()
        fd.append('poliza_id', String(poliza.id))
        fd.append('documentos', item.file as File)
        fd.append('tipos_documentos', JSON.stringify(['documento_adicional']))
        fd.append('observaciones', titulo)
        await api.post(`${API_URL}/backoffice/polizas/${poliza.id}/documentos/multiple`, fd)
        subidos++
      } catch (err) {
        errores.push(`${titulo}: ${await mensajeError(err, 'error al subir')}`)
      }
    }
    setSubiendo(false)
    if (subidos > 0) {
      toast.success(`${subidos} documento${subidos === 1 ? '' : 's'} subido${subidos === 1 ? '' : 's'}`, {
        description: errores.length > 0 ? `No se pudieron subir: ${errores.join(' · ')}` : undefined,
      })
      onSubidos()
      onOpenChange(false)
    } else {
      toast.error('No se pudieron subir los documentos', { description: errores.join(' · ') })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !subiendo && onOpenChange(next)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="size-4" /> Agregar documentos
          </DialogTitle>
          <DialogDescription>
            {poliza && <>Póliza {numeroPoliza(poliza)}. </>}Poné un título a cada archivo para identificarlo. JPG, PNG, PDF,
            DOC o DOCX de hasta 10 MB.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
          {items.map((item, index) => (
            <div key={item.id} className="space-y-2.5 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Documento {index + 1}</span>
                {items.length > 1 && (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="text-destructive"
                    title="Quitar"
                    disabled={subiendo}
                    onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
              <Field>
                <FieldLabel className="text-xs">Título</FieldLabel>
                <Input
                  value={item.titulo}
                  maxLength={100}
                  placeholder="Ej: Análisis de sangre, certificado médico, DNI cónyuge..."
                  onChange={(e) => actualizar(item.id, { titulo: e.target.value })}
                  aria-invalid={(!!item.file && !item.titulo.trim()) || undefined}
                  disabled={subiendo}
                />
              </Field>
              {item.file ? (
                <div className="flex items-center gap-2 rounded-md bg-muted/50 px-2.5 py-2 text-xs">
                  <FileText className="size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate font-medium">{item.file.name}</span>
                  <span className="text-muted-foreground">{formatBytes(item.file.size)}</span>
                  <Button size="xs" variant="ghost" disabled={subiendo} onClick={() => actualizar(item.id, { file: null })}>
                    Cambiar
                  </Button>
                </div>
              ) : (
                <Input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                  onChange={(e) => elegirArchivo(item.id, e.target.files?.[0])}
                  disabled={subiendo}
                />
              )}
            </div>
          ))}
          <Button
            size="sm"
            variant="outline"
            disabled={subiendo || items.length >= MAX_ITEMS}
            onClick={() => setItems((prev) => [...prev, { id: nextId.current++, file: null, titulo: '' }])}
          >
            <Plus /> Agregar otro documento
          </Button>
        </div>

        {subiendo && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="truncate">Subiendo «{progreso.titulo}»</span>
              <span>
                {progreso.actual + 1}/{progreso.total}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${(progreso.actual / Math.max(1, progreso.total)) * 100}%` }}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={subiendo}>
            Cancelar
          </Button>
          <Button onClick={subir} disabled={subiendo || conArchivo.length === 0 || faltanTitulos}>
            {subiendo ? <Loader2 className="animate-spin" /> : <Upload />}
            {faltanTitulos
              ? 'Faltan títulos'
              : `Subir ${conArchivo.length || ''} documento${conArchivo.length === 1 ? '' : 's'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
