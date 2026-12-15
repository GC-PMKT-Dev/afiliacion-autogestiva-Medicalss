'use client'

import { useState } from 'react'
import { ArrowLeftRight, Eye, FileText, Info, Loader2, User, Wallet } from 'lucide-react'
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
import { formatCurrency, formatearFecha, getEstadoVariant, getFechaPrincipal, getInfoPromocion, getPlanColorClass } from './helpers'
import type { Cotizacion, HistorialEvento, Prospecto } from './types'

type ModalTipo = 'detalle' | 'historial' | 'cotizacion'

export function ProspectoDetailDialog({
  open,
  onOpenChange,
  tipo,
  prospecto,
  historial,
  cotizaciones,
  onRecalcular,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tipo: ModalTipo
  prospecto: Prospecto | null
  historial: HistorialEvento[]
  cotizaciones: Cotizacion[]
  onRecalcular: (cotizacion: Cotizacion) => Promise<void>
}) {
  const [expandidas, setExpandidas] = useState<Record<number, boolean>>({})
  const [recalculando, setRecalculando] = useState<number | null>(null)

  const titles: Record<ModalTipo, { icon: React.ReactNode; label: string }> = {
    detalle: { icon: <User className="size-4" />, label: 'Detalles del prospecto' },
    historial: { icon: <FileText className="size-4" />, label: 'Historial del prospecto' },
    cotizacion: { icon: <Wallet className="size-4" />, label: 'Cotizaciones del prospecto' },
  }

  const handleRecalcular = async (cotizacion: Cotizacion) => {
    setRecalculando(cotizacion.id)
    try {
      await onRecalcular(cotizacion)
    } finally {
      setRecalculando(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            {titles[tipo].icon} {titles[tipo].label}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto">
          {tipo === 'detalle' && prospecto && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader className="pb-2 text-sm font-semibold">Información personal</CardHeader>
                <CardContent className="space-y-1.5 text-sm">
                  <div><span className="text-muted-foreground">Nombre:</span> {prospecto.nombre}</div>
                  <div><span className="text-muted-foreground">Apellido:</span> {prospecto.apellido}</div>
                  <div><span className="text-muted-foreground">Edad:</span> {prospecto.edad ?? 'No disponible'} años</div>
                  <div><span className="text-muted-foreground">Fecha de nacimiento:</span> {prospecto.fecha_nacimiento ?? 'No disponible'}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 text-sm font-semibold">Información de contacto</CardHeader>
                <CardContent className="space-y-1.5 text-sm">
                  <div><span className="text-muted-foreground">Teléfono:</span> {prospecto.telefono ?? 'No disponible'}</div>
                  <div><span className="text-muted-foreground">Email:</span> {prospecto.email}</div>
                  <div><span className="text-muted-foreground">Provincia:</span> {prospecto.provincia ?? 'No disponible'}</div>
                  <div><span className="text-muted-foreground">Localidad:</span> {prospecto.localidad ?? 'No disponible'}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 text-sm font-semibold">Estado y vendedor</CardHeader>
                <CardContent className="space-y-1.5 text-sm">
                  <div>
                    <span className="text-muted-foreground">Estado:</span>{' '}
                    <Badge variant={getEstadoVariant(prospecto.estado)}>{prospecto.estado}</Badge>
                  </div>
                  <div><span className="text-muted-foreground">Vendedor:</span> {prospecto.vendedor}</div>
                  <div>
                    <span className="text-muted-foreground">Fecha:</span> {formatearFecha(getFechaPrincipal(prospecto))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 text-sm font-semibold">Notas</CardHeader>
                <CardContent className="max-h-36 overflow-y-auto text-sm">{prospecto.notas || 'Sin notas registradas'}</CardContent>
              </Card>
            </div>
          )}

          {tipo === 'historial' &&
            (historial.length > 0 ? (
              <div className="space-y-3 border-l-2 pl-4">
                {historial.map((evento, index) => (
                  <div key={index}>
                    <div className="flex items-center gap-2 text-sm">
                      <Info className="size-3.5 text-primary" />
                      <strong>{evento.accion}</strong>
                      <span className="text-xs text-muted-foreground">{formatearFecha(evento.fecha)}</span>
                    </div>
                    <p className="ml-5 text-sm text-muted-foreground">{evento.descripcion}</p>
                    {evento.usuario && <p className="ml-5 text-xs text-muted-foreground">Por: {evento.usuario}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
                <FileText className="size-10" />
                <p className="text-sm">Este prospecto no tiene historial registrado.</p>
              </div>
            ))}

          {tipo === 'cotizacion' &&
            (cotizaciones.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
                <Wallet className="size-10" />
                <p className="text-sm">Sin cotizaciones disponibles</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cotizaciones.map((cotizacion, index) => {
                  const ajuste = getInfoPromocion(
                    parseFloat(String(cotizacion.total_descuento_aporte ?? 0)) +
                      parseFloat(String(cotizacion.total_descuento_promocion ?? 0)),
                  )
                  return (
                    <Card key={cotizacion.id}>
                      <CardHeader className="flex-row items-center justify-between gap-3">
                        <div>
                          <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold text-white ${getPlanColorClass(cotizacion.plan_nombre)}`}>
                            {cotizacion.plan_nombre}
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
                            <div className="text-xs text-muted-foreground">Precio de lista</div>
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

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setExpandidas((prev) => ({ ...prev, [index]: !prev[index] }))}
                          >
                            <Eye /> {expandidas[index] ? 'Ocultar' : 'Ver'} detalles
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={recalculando === cotizacion.id}
                            onClick={() => handleRecalcular(cotizacion)}
                          >
                            {recalculando === cotizacion.id ? (
                              <Loader2 className="animate-spin" />
                            ) : (
                              <ArrowLeftRight />
                            )}
                            {recalculando === cotizacion.id ? 'Recalculando...' : 'Actualizar precios'}
                          </Button>
                        </div>

                        {expandidas[index] && (
                          <div className="space-y-2 border-t pt-3">
                            {cotizacion.detalles?.length ? (
                              cotizacion.detalles.map((detalle, idx) => {
                                const info = getInfoPromocion(detalle.descuento_promocion)
                                return (
                                  <div key={detalle.id ?? idx} className="rounded-lg border-l-2 border-primary p-2">
                                    <div className="flex items-center justify-between">
                                      <div>
                                        <div className="font-semibold">{detalle.persona}</div>
                                        <div className="text-xs text-muted-foreground">
                                          {detalle.vinculo} • {detalle.edad} años
                                        </div>
                                      </div>
                                      <div className="text-right">
                                        <div className="font-semibold text-emerald-600">{formatCurrency(detalle.precio_final)}</div>
                                        <div className="text-xs text-muted-foreground">Final</div>
                                      </div>
                                    </div>
                                    <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
                                      <div>Base: {formatCurrency(detalle.precio_base)}</div>
                                      <div>
                                        Afiliación: {detalle.tipo_afiliacion_completo ?? detalle.tipo_afiliacion}
                                      </div>
                                      {Number(detalle.descuento_aporte) > 0 && (
                                        <div>Desc. aporte: {formatCurrency(detalle.descuento_aporte)}</div>
                                      )}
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
                              <p className="text-center text-sm text-muted-foreground">Sin detalles disponibles</p>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            ))}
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
