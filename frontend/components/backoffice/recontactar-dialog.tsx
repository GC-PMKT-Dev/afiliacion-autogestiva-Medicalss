'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, Loader2, PhoneCall } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

/** Mínimo necesario para armar el mensaje de confirmación — lo cumplen tanto
 *  ProspectoBO (prospectos) como el `cliente` de un Borrador (solicitudes en curso). */
export interface PersonaRecontactable {
  nombre: string
  apellido: string
  numero_contacto?: string | null
  telefono?: string | null
}

interface Resultado {
  success: boolean
  message: string
  mensajeEnviado?: string
}

/** Plantilla por paso abandonado (GET /backoffice/prospectos/:id/recontactar/plantillas). */
interface Plantilla {
  clave: string
  titulo: string
  texto: string
  template_configurado: boolean
}

export function RecontactarDialog({
  open,
  onOpenChange,
  persona,
  prospectoId,
  onConfirmar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  persona: PersonaRecontactable | null
  /** Con prospecto se ofrecen las plantillas por paso abandonado (con la sugerida). */
  prospectoId?: number | null
  onConfirmar: (plantilla: string | null) => Promise<Resultado>
}) {
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [plantillas, setPlantillas] = useState<Plantilla[]>([])
  const [sugerida, setSugerida] = useState<{ clave: string | null; motivo: string } | null>(null)
  const [elegida, setElegida] = useState<string | null>(null)
  const [cargandoPlantillas, setCargandoPlantillas] = useState(false)
  const telefono = persona?.numero_contacto ?? persona?.telefono ?? null

  useEffect(() => {
    if (!open || !prospectoId) return
    let vigente = true
    setCargandoPlantillas(true)
    api
      .get(`${API_URL}/backoffice/prospectos/${prospectoId}/recontactar/plantillas`)
      .then(({ data }) => {
        if (!vigente || !data.success) return
        setPlantillas(data.data.plantillas)
        setSugerida({ clave: data.data.sugerida, motivo: data.data.motivo })
        setElegida(data.data.sugerida ?? data.data.plantillas[0]?.clave ?? null)
      })
      .catch(() => vigente && setPlantillas([]))
      .finally(() => vigente && setCargandoPlantillas(false))
    return () => {
      vigente = false
    }
  }, [open, prospectoId])

  const plantilla = plantillas.find((p) => p.clave === elegida) ?? null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setResultado(null)
      }}
    >
      <DialogContent className={plantillas.length ? 'sm:max-w-lg' : 'sm:max-w-sm'}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <PhoneCall className="size-4" /> Recontactar por WhatsApp
          </DialogTitle>
        </DialogHeader>

        {persona && !resultado && (
          <p className="text-sm text-muted-foreground">
            Se va a enviar un mensaje de recontacto por WhatsApp a{' '}
            <strong className="text-foreground">
              {persona.nombre} {persona.apellido}
            </strong>{' '}
            ({telefono ?? 'sin teléfono'}). Hasta que responda, sólo vas a poder ver ese mensaje desde el módulo de
            WhatsApp — no vas a poder escribirle.
          </p>
        )}

        {!resultado && prospectoId && (
          <div className="space-y-3">
            {cargandoPlantillas ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Cargando plantillas…
              </p>
            ) : plantillas.length > 0 ? (
              <>
                {sugerida && (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Info className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      {sugerida.motivo}
                      {sugerida.clave ? ' Te sugerimos la plantilla marcada.' : ''}
                    </span>
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Plantilla del mensaje">
                  {plantillas.map((p) => (
                    <button
                      key={p.clave}
                      type="button"
                      role="radio"
                      aria-checked={elegida === p.clave}
                      onClick={() => setElegida(p.clave)}
                      className={`flex items-center justify-between gap-1 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                        elegida === p.clave ? 'border-primary bg-primary/10 font-medium' : 'hover:bg-muted'
                      }`}
                    >
                      {p.titulo}
                      {sugerida?.clave === p.clave && <Badge variant="secondary">Sugerida</Badge>}
                    </button>
                  ))}
                </div>
                {plantilla && (
                  <div className="space-y-1.5">
                    <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 font-sans text-xs">
                      {plantilla.texto}
                    </pre>
                    {!plantilla.template_configurado && (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        Esta plantilla todavía no está aprobada en WhatsApp: se manda como texto y sólo le llega si la
                        persona escribió en las últimas 24 h.
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}

        {resultado && (
          <div
            className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
              resultado.success ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-destructive/30 bg-destructive/10'
            }`}
          >
            {resultado.success ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            )}
            <span>{resultado.message}</span>
          </div>
        )}

        <DialogFooter>
          {resultado ? (
            <Button onClick={() => onOpenChange(false)}>Cerrar</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                disabled={loading || !telefono || cargandoPlantillas}
                onClick={async () => {
                  setLoading(true)
                  try {
                    const res = await onConfirmar(plantillas.length ? elegida : null)
                    setResultado(res)
                  } finally {
                    setLoading(false)
                  }
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Enviando...
                  </>
                ) : (
                  'Enviar recontacto'
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
