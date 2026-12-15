'use client'

import { useEffect, useState } from 'react'
import L from 'leaflet'
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

interface PartidoData {
  partido: string
  cantidad: number
}

interface GeoPoint {
  partido: string
  cantidad: number
  coords: [number, number]
}

function getQuantileThresholds(values: number[]) {
  if (!values.length) return { q25: 0, q50: 0, q75: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const n = sorted.length
  return {
    q25: sorted[Math.max(0, Math.floor(n * 0.25) - 1)],
    q50: sorted[Math.max(0, Math.floor(n * 0.5) - 1)],
    q75: sorted[Math.max(0, Math.floor(n * 0.75) - 1)],
  }
}

function getBubbleColor(value: number, thresholds: { q25: number; q50: number; q75: number }) {
  if (!thresholds || thresholds.q75 === 0) return '#9e9ac8'
  if (value >= thresholds.q75) return '#c7254e'
  if (value >= thresholds.q50) return '#ec971f'
  if (value >= thresholds.q25) return '#f0ad4e'
  return '#5bc0de'
}

function getBubbleRadius(value: number, max: number) {
  if (max === 0) return 8
  const logVal = Math.log1p(value)
  const logMax = Math.log1p(max)
  return 8 + Math.round((logVal / logMax) * 28)
}

function MapFitter({ geoPoints }: { geoPoints: GeoPoint[] }) {
  const map = useMap()

  useEffect(() => {
    if (geoPoints.length === 0) {
      map.fitBounds(
        [
          [-38.5, -61.5],
          [-33.5, -57.5],
        ],
        { padding: [50, 50] },
      )
      return
    }
    const bounds = geoPoints.map((p) => p.coords)
    if (bounds.length > 0) {
      const latLngs = L.latLngBounds(bounds)
      map.fitBounds(latLngs, { padding: [60, 60], maxZoom: 8, animate: true })
    }
  }, [geoPoints, map])

  return null
}

export function MapaCoropleta({ data = [] }: { data?: PartidoData[] }) {
  const [geoPoints, setGeoPoints] = useState<GeoPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [debugInfo, setDebugInfo] = useState('')

  useEffect(() => {
    if (data.length === 0) {
      setLoading(false)
      setDebugInfo('Sin datos de prospectos')
      return
    }

    fetch('/data/pba-partidos.geo.json')
      .then((res) => res.json())
      .then((geo) => {
        if (!geo.features) throw new Error('GeoJSON sin features')

        const norm = (s?: string) => s?.trim().normalize('NFC').toLowerCase().replace(/\s+/g, ' ') ?? ''

        const coordMap: Record<string, { original: string; coords: [number, number] }> = {}
        geo.features.forEach((f: any) => {
          if (f.properties?.name && f.geometry?.coordinates) {
            coordMap[norm(f.properties.name)] = {
              original: f.properties.name,
              coords: [f.geometry.coordinates[1], f.geometry.coordinates[0]],
            }
          }
        })

        const cabaAliases = ['caba', 'c.a.b.a', 'c.a.b.a.', 'capital federal', 'ciudad autónoma de buenos aires', 'ciudad autonoma de buenos aires']
        cabaAliases.forEach((a) => {
          coordMap[norm(a)] = { original: 'CABA', coords: [-34.6037, -58.3816] }
        })

        const puntos = data
          .map((item) => {
            const entry = coordMap[norm(item.partido)]
            return { partido: item.partido, cantidad: item.cantidad, coords: entry?.coords ?? null }
          })
          .filter((p): p is GeoPoint => p.coords !== null)

        setGeoPoints(puntos)
        setDebugInfo(`${puntos.length}/${data.length} partidos ubicados`)
      })
      .catch((err) => {
        console.error('Error cargando GeoJSON:', err)
        setDebugInfo(`Error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }, [data])

  const maxValor = geoPoints.length > 0 ? Math.max(...geoPoints.map((p) => p.cantidad)) : 0
  const quantileThresholds = getQuantileThresholds(geoPoints.map((p) => p.cantidad))
  const top5 = [...geoPoints].sort((a, b) => b.cantidad - a.cantidad).slice(0, 5)

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-2.5">
        <h4 className="text-sm font-semibold">Distribución de prospectos — PBA</h4>
        <p className="text-xs text-muted-foreground">{debugInfo}</p>
      </CardHeader>
      <CardContent className="relative px-0 py-0">
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-16">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span className="text-xs text-muted-foreground">Cargando...</span>
          </div>
        ) : geoPoints.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">No se encontraron ubicaciones en el mapa</p>
        ) : (
          <div className="relative">
            <MapContainer
              bounds={L.latLngBounds(geoPoints.map((p) => p.coords))}
              style={{ height: '380px', width: '100%', borderRadius: '0 0 0.75rem 0.75rem' }}
              zoom={7}
              scrollWheelZoom={false}
              doubleClickZoom
              touchZoom
            >
              <MapFitter geoPoints={geoPoints} />
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; <a href="https://carto.com/attributions">CARTO</a>'
                maxZoom={11}
                minZoom={5}
              />
              {geoPoints.map((punto) => (
                <CircleMarker
                  key={punto.partido}
                  center={punto.coords}
                  radius={getBubbleRadius(punto.cantidad, maxValor)}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2,
                    fillColor: getBubbleColor(punto.cantidad, quantileThresholds),
                    fillOpacity: 0.75,
                    opacity: 1,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -8]} sticky>
                    <div className="text-xs">
                      <strong>{punto.partido}</strong>
                      <br />
                      {punto.cantidad.toLocaleString('es-AR')} prospectos
                    </div>
                  </Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>

            <div className="absolute bottom-3 left-3 z-[1000] rounded-md bg-white/95 p-2.5 text-xs shadow-md backdrop-blur-sm">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-neutral-700">Escala (cuartiles)</div>
              <div className="grid gap-1.5">
                {[
                  { color: '#c7254e', label: `Alto (≥${quantileThresholds.q75})` },
                  { color: '#ec971f', label: `Medio-alto (≥${quantileThresholds.q50})` },
                  { color: '#f0ad4e', label: `Medio (≥${quantileThresholds.q25})` },
                  { color: '#5bc0de', label: `Bajo (<${quantileThresholds.q25})` },
                ].map(({ color, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <div className="size-3 shrink-0 rounded-full border border-white shadow-sm" style={{ backgroundColor: color }} />
                    <span className="text-[10px] text-neutral-600">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            {top5.length > 0 && (
              <div className="absolute right-3 top-3 z-[1000] max-w-[180px] rounded-md bg-white/95 p-2.5 text-xs shadow-md backdrop-blur-sm">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-neutral-700">Top 5</div>
                <div className="grid gap-1">
                  {top5.map((p, i) => (
                    <div key={p.partido} className={`flex items-center justify-between gap-1.5 pb-1 ${i < top5.length - 1 ? 'border-b border-neutral-100' : ''}`}>
                      <span className="flex-1 truncate text-[10px] text-neutral-600">
                        {i + 1}. {p.partido}
                      </span>
                      <span className="whitespace-nowrap text-[10px] font-bold text-neutral-800">{p.cantidad.toLocaleString('es-AR')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
