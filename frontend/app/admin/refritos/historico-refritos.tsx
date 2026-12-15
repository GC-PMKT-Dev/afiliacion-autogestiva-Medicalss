'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Eye, History, RefreshCw, Search } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { HistorialProspectoDialog } from './historial-dialog'
import type { HistorialItem, RefritoListado } from './types'

function estadoVariant(estado: string) {
  if (estado === 'Venta') return 'success' as const
  if (estado === 'No contesta') return 'destructive' as const
  return 'warning' as const
}

export function HistoricoRefritosTab({ refreshTrigger }: { refreshTrigger: number }) {
  const [refritos, setRefritos] = useState<RefritoListado[]>([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [historialOpen, setHistorialOpen] = useState(false)
  const [historialTitulo, setHistorialTitulo] = useState('')
  const [historial, setHistorial] = useState<HistorialItem[]>([])

  const obtenerRefritos = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/refritos/listar`)
      setRefritos(data.refritos || [])
    } catch (error) {
      toast.error('No se pudo cargar el histórico')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    obtenerRefritos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger])

  const verHistorialProspecto = async (prospectoId: number, nombreProspecto: string) => {
    try {
      const { data } = await api.get(`${API_URL}/admin/refritos/historial/${prospectoId}`)
      setHistorialTitulo(`Historial de ${nombreProspecto}`)
      setHistorial(data.historial ?? [])
      setHistorialOpen(true)
    } catch (error) {
      toast.error('No se pudo obtener el historial')
    }
  }

  const refritosFiltrados = useMemo(
    () =>
      refritos.filter((r) => {
        const termino = busqueda.toLowerCase()
        const cumpleBusqueda =
          r.nombre.toLowerCase().includes(termino) || r.apellido.toLowerCase().includes(termino) || r.numero_contacto.includes(busqueda)
        const cumpleFiltro = !filtroEstado || r.estado === filtroEstado
        return cumpleBusqueda && cumpleFiltro
      }),
    [refritos, busqueda, filtroEstado],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar por nombre, apellido o teléfono..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="pl-8" />
        </div>
        <NativeSelect value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="w-48">
          <option value="">Todos los estados</option>
          <option value="Lead">Lead</option>
          <option value="1º Contacto">1º Contacto</option>
          <option value="Venta">Venta</option>
          <option value="No contesta">No contesta</option>
        </NativeSelect>
        <Button variant="outline" onClick={obtenerRefritos} disabled={loading}>
          <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
        </Button>
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold">
            <History className="size-4" /> Histórico de refritos
            <span className="font-normal text-muted-foreground">({refritosFiltrados.length} resultados)</span>
          </h4>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {loading ? (
            <div className="py-8 text-center">
              <RefreshCw className="mx-auto size-5 animate-spin text-primary" />
            </div>
          ) : refritosFiltrados.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prospecto</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Localidad</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Vendedor actual</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refritosFiltrados.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.nombre} {r.apellido}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs">{r.numero_contacto}</code>
                    </TableCell>
                    <TableCell>{r.localidad}</TableCell>
                    <TableCell>
                      <Badge variant={estadoVariant(r.estado)}>{r.estado}</Badge>
                    </TableCell>
                    <TableCell>{r.vendedor}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(r.fecha_asignacion).toLocaleDateString('es-AR')}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => verHistorialProspecto(r.id, `${r.nombre} ${r.apellido}`)}>
                        <Eye /> Ver
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {busqueda || filtroEstado ? 'No se encontraron refritos con los filtros aplicados.' : 'No hay refritos aún.'}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="rounded-lg border bg-muted/30 p-3 text-sm">
        <p className="mb-2 font-medium">Información de estados</p>
        <ul className="space-y-1 text-xs text-muted-foreground">
          <li>
            <Badge variant="warning" className="mr-2">Lead</Badge>Prospecto pendiente de contacto
          </li>
          <li>
            <Badge variant="info" className="mr-2">1º Contacto</Badge>Se estableció contacto inicial
          </li>
          <li>
            <Badge variant="success" className="mr-2">Venta</Badge>Venta concretada
          </li>
          <li>
            <Badge variant="destructive" className="mr-2">No contesta</Badge>Sin contacto después de intentos
          </li>
        </ul>
      </div>

      <HistorialProspectoDialog open={historialOpen} onOpenChange={setHistorialOpen} titulo={historialTitulo} historial={historial} />
    </div>
  )
}
