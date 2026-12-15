'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Landmark } from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { mensajeError, numeroPoliza } from './firma'
import type { Poliza } from './types'

interface DetalleAporte {
  id: number
  persona: string | null
  vinculo: string
  edad: number | null
  precio_base: string
  descuento_aporte: string
  descuento_promocion: string
  precio_final: string
  con_recibo: boolean
  ley19032_aplicada: boolean
}

interface Aportes {
  editable: boolean
  descuento_medio_pago: number
  totales: { total_bruto: number; total_descuento_aporte: number; total_final: number }
  detalles: DetalleAporte[]
}

// Mismo cálculo que el Ley19032Modal de cober360-produccion (y que el backend):
// el importe Ley 19032 del recibo es el 3% del sueldo bruto; el aporte es el 6,732%.
const aporteDesdeImporte = (importe: number) => Math.round((importe / 0.03) * 0.06732 * 100) / 100
// Acepta "15000", "15000.5" y formato AR "15.000,50"
const parseImporte = (valor = '') =>
  Number(valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor)
const pesos = (n: number | string) =>
  `$ ${Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// En autogestión el aporte de "recibo de sueldo" es presuntivo (sale del sueldo que declaró
// el cliente). Back Office carga el importe real de Ley 19032 del recibo y se recalcula.
export function Ley19032Dialog({
  open,
  onOpenChange,
  poliza,
  onAplicada,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onAplicada: () => void
}) {
  const [datos, setDatos] = useState<Aportes | null>(null)
  const [cargando, setCargando] = useState(false)
  const [importes, setImportes] = useState<Record<number, string>>({})
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!open || !poliza) return
    setDatos(null)
    setImportes({})
    setCargando(true)
    api
      .get(`${API_URL}/backoffice/polizas/${poliza.id}/aportes`)
      .then(({ data }) => setDatos(data.data))
      .catch(async (err) => toast.error(await mensajeError(err, 'No se pudieron cargar los aportes')))
      .finally(() => setCargando(false))
  }, [open, poliza])

  const conRecibo = datos?.detalles.filter((d) => d.con_recibo) ?? []
  const factorMedioPago = 1 - (datos?.descuento_medio_pago ?? 0)

  const cargados = conRecibo
    .map((d) => ({ d, importe: parseImporte(importes[d.id]) }))
    .filter(({ importe }) => Number.isFinite(importe) && importe > 0)

  // Total estimado: integrantes con importe cargado se recalculan, el resto queda igual
  const totalNuevo = datos
    ? datos.detalles.reduce((sum, d) => {
        const cargado = cargados.find((c) => c.d.id === d.id)
        if (!cargado) return sum + Number(d.precio_final)
        const final = (Number(d.precio_base) - aporteDesdeImporte(cargado.importe) - Number(d.descuento_promocion)) * factorMedioPago
        return sum + Math.max(0, Math.round(final * 100) / 100)
      }, 0)
    : 0

  const aplicar = async () => {
    if (!poliza || cargados.length === 0) return
    setGuardando(true)
    try {
      await api.post(`${API_URL}/backoffice/polizas/${poliza.id}/ley19032`, {
        integrantes: cargados.map(({ d, importe }) => ({ detalle_id: d.id, importe_ley19032: importe })),
      })
      toast.success('Ley 19032 aplicada', { description: `Nuevo total a abonar: ${pesos(totalNuevo)}` })
      onAplicada()
      onOpenChange(false)
    } catch (err) {
      toast.error(await mensajeError(err, 'No se pudo aplicar Ley 19032'))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <Landmark className="size-4" /> Aporte Ley 19032
          </DialogTitle>
          <DialogDescription>
            {poliza && <>Póliza {numeroPoliza(poliza)} — {poliza.prospecto_nombre} {poliza.prospecto_apellido}. </>}
            Cargá el importe de Ley 19032 que figura en el recibo de sueldo. El aporte se recalcula como (importe ÷ 3%) ×
            6,732%{datos && datos.descuento_medio_pago > 0 && <> y se mantiene el {Math.round(datos.descuento_medio_pago * 100)}% de descuento por medio de pago</>}.
          </DialogDescription>
        </DialogHeader>

        {cargando || !datos ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : conRecibo.length === 0 ? (
          <div className="rounded-lg border p-4 text-sm text-muted-foreground">
            Ningún integrante de esta póliza figura con recibo de sueldo, así que no aplica Ley 19032.
          </div>
        ) : (
          <div className="space-y-3">
            {!datos.editable && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
                La póliza está cerrada o rechazada: el aporte ya no se puede modificar.
              </div>
            )}
            {conRecibo.map((d) => {
              const importe = parseImporte(importes[d.id])
              const aporteNuevo = Number.isFinite(importe) && importe > 0 ? aporteDesdeImporte(importe) : null
              return (
                <div key={d.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_12rem]">
                  <div className="min-w-0 space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-1.5 font-medium">
                      <span className="truncate">{d.persona || d.vinculo}</span>
                      <Badge variant="outline">{d.vinculo}</Badge>
                      {d.ley19032_aplicada ? (
                        <Badge variant="secondary">Ley 19032 aplicada</Badge>
                      ) : (
                        <Badge variant="outline">Aporte presuntivo</Badge>
                      )}
                    </div>
                    <div className="text-muted-foreground">
                      Aporte actual {pesos(d.descuento_aporte)} · Final {pesos(d.precio_final)}
                    </div>
                    {aporteNuevo !== null && (
                      <div>
                        Sueldo bruto {pesos(importe / 0.03)} → aporte <strong>{pesos(aporteNuevo)}</strong>
                      </div>
                    )}
                  </div>
                  <Input
                    inputMode="decimal"
                    placeholder="Importe Ley 19032"
                    disabled={!datos.editable}
                    value={importes[d.id] ?? ''}
                    onChange={(e) => setImportes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                  />
                </div>
              )
            })}
            <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
              <span>Total a abonar</span>
              <span>
                {cargados.length > 0 ? (
                  <>
                    <span className="text-muted-foreground line-through">{pesos(datos.totales.total_final)}</span>{' '}
                    <strong>{pesos(totalNuevo)}</strong>
                  </>
                ) : (
                  <strong>{pesos(datos.totales.total_final)}</strong>
                )}
              </span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={guardando || !datos?.editable || cargados.length === 0} onClick={aplicar}>
            {guardando ? 'Aplicando...' : 'Aplicar Ley 19032'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
