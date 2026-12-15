'use client'

import { useState } from 'react'
import { Eye, Wallet } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { formatCurrency, getInfoPromocion, getPlanColorClass } from '../../admin/prospectos/helpers'
import type { Cotizacion } from '../../admin/prospectos/types'
import type { ProspectoBO } from './types'

export function CotizacionesDialog({
  open,
  onOpenChange,
  prospecto,
  cotizaciones,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  prospecto: ProspectoBO | null
  cotizaciones: Cotizacion[]
}) {
  const [expandidas, setExpandidas] = useState<Record<number, boolean>>({})

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <Wallet className="size-4" /> Cotizaciones del prospecto #{prospecto?.id}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-3 overflow-y-auto">
          {cotizaciones.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Sin cotizaciones</p>
          ) : (
            cotizaciones.map((cotizacion, index) => {
              const ajuste = getInfoPromocion(
                parseFloat(String(cotizacion.total_descuento_aporte ?? 0)) + parseFloat(String(cotizacion.total_descuento_promocion ?? 0)),
              )
              return (
                <Card key={cotizacion.id}>
                  <CardHeader className="flex-row items-center justify-between gap-3">
                    <div>
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold text-white ${getPlanColorClass(cotizacion.plan_nombre)}`}>
                        {cotizacion.plan_nombre ?? 'Plan'}
                      </span>
                      <div className="mt-1 text-xs text-muted-foreground">Año: {cotizacion.anio ?? new Date().getFullYear()}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-emerald-600">{formatCurrency(cotizacion.total_final)}</div>
                      <div className="text-xs text-muted-foreground">Total final</div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div>
                        <div className="text-xs text-muted-foreground">Bruto</div>
                        <div className="text-sm font-semibold text-sky-600">{formatCurrency(cotizacion.total_bruto)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">{ajuste.esIncremento ? 'Incremento' : 'Descuento'}</div>
                        <div className={`text-sm font-semibold ${ajuste.textClass}`}>{ajuste.monto}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Personas</div>
                        <div className="text-sm font-semibold">{cotizacion.detalles?.length ?? 1}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Fecha</div>
                        <div className="text-sm font-semibold">{new Date(cotizacion.fecha).toLocaleDateString()}</div>
                      </div>
                    </div>

                    <Button size="sm" variant="outline" onClick={() => setExpandidas((prev) => ({ ...prev, [index]: !prev[index] }))}>
                      <Eye /> {expandidas[index] ? 'Ocultar' : 'Ver'} detalles
                    </Button>

                    {expandidas[index] && (
                      <div className="space-y-2 border-t pt-3">
                        {cotizacion.detalles?.length ? (
                          cotizacion.detalles.map((detalle, idx) => {
                            const info = getInfoPromocion(detalle.descuento_promocion)
                            return (
                              <div key={detalle.id ?? idx} className="rounded-lg border-l-2 border-primary p-2 text-xs">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="font-semibold">{detalle.persona}</div>
                                    <div className="text-muted-foreground">
                                      {detalle.vinculo} • {detalle.edad} años
                                    </div>
                                  </div>
                                  <div className="font-semibold text-emerald-600">{formatCurrency(detalle.precio_final)}</div>
                                </div>
                                <div className="mt-1 grid grid-cols-2 gap-1">
                                  <div>Base: {formatCurrency(detalle.precio_base)}</div>
                                  <div>Afiliación: {detalle.tipo_afiliacion_completo ?? detalle.tipo_afiliacion}</div>
                                  {Number(detalle.descuento_promocion) !== 0 && (
                                    <div className={info.textClass}>
                                      {info.esIncremento ? 'Incremento' : 'Desc. promoción'}: {info.monto}
                                    </div>
                                  )}
                                </div>
                                {detalle.promocion_aplicada && (
                                  <Badge variant={info.badgeVariant} className="mt-1">
                                    {detalle.promocion_aplicada}
                                  </Badge>
                                )}
                              </div>
                            )
                          })
                        ) : (
                          <p className="text-center text-xs text-muted-foreground">Sin detalles disponibles</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
