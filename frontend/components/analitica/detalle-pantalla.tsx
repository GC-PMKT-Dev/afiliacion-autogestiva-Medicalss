'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { AYUDA, Ayuda, CeldaCalor, MIN_VISITAS, TIPOS_CLICK, UMBRALES, fmt, nivelDe, nombrePantalla, pct, seg } from './comun'

interface Detalle {
  pantalla: string
  entradas: number
  sesiones: number
  personas: number
  abandonos: number
  total_clicks: number
  clicks_sin_accion: number
  tiempo: { muestras: number; promedio_s: number | null; mediana_s: number | null; p90_s: number | null; maximo_s: number | null }
  clicks: { campo: string; etiqueta: string | null; tipo: string | null; clicks: number; sesiones: number }[]
  sin_accion: { etiqueta: string | null; clicks: number; sesiones: number }[]
  campos: {
    campo: string
    etiqueta: string | null
    veces: number
    sesiones: number
    promedio_s: number | null
    maximo_s: number | null
    completado: number
    corregido: number
    vacio: number
    con_error: number
    sin_cambios: number
    archivos: number
  }[]
  esperas: { endpoint: string; veces: number; promedio_s: number | null; maximo_s: number | null; errores: number }[]
  faltantes: { campo: string; etiqueta: string | null; veces: number; sesiones: number }[]
}

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="rounded-md border p-3" title={detalle}>
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="text-lg font-semibold tabular-nums">{valor}</p>
    </div>
  )
}

/**
 * Detalle de una pantalla del funnel: cada botón y enlace clickeado, cada campo
 * (tiempo con el foco y cómo quedó), clicks sin acción, tiempo en la pantalla y
 * esperas del servidor.
 */
export function DetallePantalla({
  pantallas,
  desde,
  hasta,
  dispositivo,
  refresco,
}: {
  pantallas: string[]
  desde: string
  hasta: string
  dispositivo: string
  /** Cambia con cada refresco automático de la pestaña. */
  refresco: number
}) {
  const [pantalla, setPantalla] = useState('')
  const [data, setData] = useState<Detalle | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Por defecto la primera pantalla con datos (en orden del funnel).
  const actual = pantalla || pantallas[0] || ''

  useEffect(() => {
    if (!actual) return
    let vigente = true
    setCargando(true)
    api
      .get(`${API_URL}/admin/mapa-caliente/pantalla`, {
        params: { pantalla: actual, desde, hasta, dispositivo: dispositivo || undefined },
      })
      .then(({ data }) => {
        if (!vigente) return
        setData(data)
        setError(null)
      })
      .catch((err) => vigente && setError(err.response?.data?.message ?? 'No se pudo cargar el detalle.'))
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [actual, desde, hasta, dispositivo, refresco])

  const d = data?.pantalla === actual ? data : null

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-muted text-[11px]">5</span>
            Detalle de una pantalla
          </h3>
          <p className="text-xs text-muted-foreground">
            Elegí una pantalla para ver qué tocó la gente: cada botón, cada campo (cuánto tardó y cómo quedó), los
            clicks en cosas que no hacen nada y cuánto tardó el sistema en responder. En rojo, lo que traba.
          </p>
        </div>
        <Field className="w-full sm:w-64">
          <FieldLabel className="text-xs">Elegí una pantalla</FieldLabel>
          <NativeSelect value={actual} onChange={(e) => setPantalla(e.target.value)} className="h-8">
            {pantallas.map((p) => (
              <option key={p} value={p}>
                {nombrePantalla(p)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <p className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertTriangle className="size-3.5" /> {error}
          </p>
        )}
        {!actual ? (
          <p className="text-sm text-muted-foreground">Sin pantallas con datos en el período.</p>
        ) : !d ? (
          <p className="text-sm text-muted-foreground">{cargando ? 'Cargando…' : 'Sin datos.'}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8 [&>*]:min-w-0">
              <Dato titulo="Veces que se abrió" valor={fmt(d.entradas)} detalle={AYUDA.veces} />
              <Dato titulo="Visitas" valor={fmt(d.sesiones)} detalle={`${fmt(d.personas)} personas`} />
              <Dato titulo="Tiempo promedio" valor={seg(d.tiempo.promedio_s)} detalle="Tiempo activo por sesión" />
              <Dato titulo="Mediana" valor={seg(d.tiempo.mediana_s)} detalle="La mitad tarda menos que esto" />
              <Dato titulo="El 90% tarda menos de" valor={seg(d.tiempo.p90_s)} />
              <Dato titulo="Máximo" valor={seg(d.tiempo.maximo_s)} />
              <Dato titulo="Clicks" valor={fmt(d.total_clicks)} />
              <Dato
                titulo="Clicks sin acción"
                valor={fmt(d.clicks_sin_accion)}
                detalle="Clicks sobre texto, imágenes o fondo: lo que parece clickeable y no lo es"
              />
            </div>

            <div className="grid gap-4 xl:grid-cols-2 [&>*]:min-w-0">
              {/* Clicks */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cada botón o enlace que tocaron
                </h4>
                {d.clicks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin clicks registrados.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Elemento</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead className="text-right">Clicks</TableHead>
                          <TableHead className="text-right">Visitas</TableHead>
                          <TableHead className="text-right">% de visitas</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {d.clicks.map((c) => (
                          <TableRow key={c.campo}>
                            <TableCell className="max-w-[260px] truncate text-xs font-medium" title={c.campo}>
                              {c.etiqueta || c.campo}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{TIPOS_CLICK[c.tipo ?? ''] ?? c.tipo}</TableCell>
                            <CeldaCalor texto={fmt(c.clicks)} detalle={`${fmt(c.clicks)} clicks en «${c.etiqueta || c.campo}»`} />
                            <TableCell className="text-right tabular-nums text-xs">{fmt(c.sesiones)}</TableCell>
                            <TableCell className="text-right tabular-nums text-xs">
                              {d.sesiones ? pct(Math.round((c.sesiones / d.sesiones) * 1000) / 10) : '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Campos */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cada dato que tenían que completar
                </h4>
                {d.campos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Esta pantalla no tiene campos o nadie los tocó.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Campo</TableHead>
                          <TableHead className="text-right">Visitas</TableHead>
                          <TableHead className="text-right">Veces</TableHead>
                          <TableHead className="text-right">Tiempo prom.</TableHead>
                          <TableHead className="text-right">Lo completó</TableHead>
                          <TableHead className="text-right">Lo corrigió</TableHead>
                          <TableHead className="text-right">Lo dejó vacío</TableHead>
                          <TableHead className="text-right">
                            Quedó con error
                            <Ayuda texto="Al salir del campo quedó marcado con error (dato inválido). En rojo si pasa seguido." />
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {d.campos.map((c) => (
                          <TableRow key={c.campo}>
                            <TableCell className="max-w-[220px] truncate text-xs font-medium" title={c.campo}>
                              {c.etiqueta || c.campo}
                              {c.archivos > 0 && (
                                <span className="ml-1 text-muted-foreground">· {fmt(c.archivos)} archivo(s)</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-xs">{fmt(c.sesiones)}</TableCell>
                            <TableCell
                              className="text-right tabular-nums text-xs"
                              title={`${fmt(c.sin_cambios)} veces pasó por el campo sin cambiarlo`}
                            >
                              {fmt(c.veces)}
                            </TableCell>
                            <CeldaCalor
                              texto={seg(c.promedio_s)}
                              detalle={`Promedio con el foco en el campo · máximo ${seg(c.maximo_s)}`}
                            />
                            <TableCell className="text-right tabular-nums text-xs">{fmt(c.completado)}</TableCell>
                            <CeldaCalor texto={fmt(c.corregido || null)} detalle="Volvió a un campo ya completo y lo cambió" />
                            <CeldaCalor texto={fmt(c.vacio || null)} detalle="Entró al campo y lo dejó vacío" />
                            <CeldaCalor
                              texto={fmt(c.con_error || null)}
                              detalle="Al salir, el campo quedó marcado con error"
                              nivel={c.veces >= MIN_VISITAS ? nivelDe((c.con_error / c.veces) * 100, UMBRALES.error_campo_pct) : null}
                            />
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Clicks en cosas que no hacen nada
                  <Ayuda texto="Clicks sobre textos, imágenes o el fondo: muestran lo que parece un botón y no lo es." />
                </h4>
                {d.sin_accion.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Ninguno.</p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {d.sin_accion.map((c, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span className="truncate">{c.etiqueta ? `«${c.etiqueta}»` : 'Fondo / sin texto'}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{fmt(c.clicks)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  No completaron al querer avanzar
                  <Ayuda texto={AYUDA.sin_completar} />
                </h4>
                {d.faltantes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Ninguno.</p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {d.faltantes.map((f) => (
                      <li key={f.campo} className="flex justify-between gap-3">
                        <span className="truncate" title={f.campo}>
                          {f.etiqueta || f.campo}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {fmt(f.sesiones)} {f.sesiones === 1 ? 'visita' : 'visitas'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cuánto tardó el sistema en responder
                  <Ayuda texto="Amarillo: más de 3 segundos. Rojo: más de 8 segundos o con errores frecuentes." />
                </h4>
                {d.esperas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin llamadas al servidor.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Llamada</TableHead>
                        <TableHead className="text-right">Veces</TableHead>
                        <TableHead className="text-right">Prom.</TableHead>
                        <TableHead className="text-right">Errores</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {d.esperas.map((e) => (
                        <TableRow key={e.endpoint}>
                          <TableCell className="max-w-[160px] truncate font-mono text-[11px]" title={e.endpoint}>
                            {e.endpoint}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">{fmt(e.veces)}</TableCell>
                          <CeldaCalor texto={seg(e.promedio_s)} detalle={`Máximo ${seg(e.maximo_s)}`} nivel={nivelDe(e.promedio_s, UMBRALES.espera_s)} />
                          <CeldaCalor
                            texto={fmt(e.errores || null)}
                            detalle="Respuestas con error"
                            nivel={nivelDe(e.errores / (e.veces || 1), UMBRALES.errores_por_visita)}
                          />
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
