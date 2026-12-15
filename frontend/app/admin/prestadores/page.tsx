'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Eye, IdCard, Mail, MapPin, Phone, Plus, SquarePen, Trash2, X } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { PrestadorFormDialog } from './prestador-form-dialog'
import { PrestadorDetalleDialog } from './prestador-detalle-dialog'
import { TIPOS_PRESTADOR, getTipoPrestadorInfo, type Prestador, type PrestadorFormData } from './types'

export default function PrestadoresAdminPage() {
  const [prestadores, setPrestadores] = useState<Prestador[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroLocalidad, setFiltroLocalidad] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Prestador | null>(null)
  const [detalleOpen, setDetalleOpen] = useState(false)
  const [detalle, setDetalle] = useState<Prestador | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Prestador | null>(null)

  const fetchPrestadores = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/prestadores`)
      setPrestadores(data)
    } catch (error) {
      toast.error('No se pudieron cargar los prestadores')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPrestadores()
  }, [])

  const localidades = useMemo(() => [...new Set(prestadores.map((p) => p.localidad).filter(Boolean))] as string[], [prestadores])

  const prestadoresFiltrados = useMemo(
    () =>
      prestadores.filter((p) => {
        const termino = busqueda.toLowerCase()
        const coincideBusqueda =
          p.nombre.toLowerCase().includes(termino) ||
          (p.especialidad ?? '').toLowerCase().includes(termino) ||
          (p.localidad ?? '').toLowerCase().includes(termino) ||
          (p.email ?? '').toLowerCase().includes(termino)
        const coincideTipo = filtroTipo === '' || p.tipo_prestador === filtroTipo
        const coincideEstado = filtroEstado === '' || (filtroEstado === 'activo' && p.estado) || (filtroEstado === 'inactivo' && !p.estado)
        const coincideLocalidad = filtroLocalidad === '' || (p.localidad ?? '').toLowerCase().includes(filtroLocalidad.toLowerCase())
        return coincideBusqueda && coincideTipo && coincideEstado && coincideLocalidad
      }),
    [prestadores, busqueda, filtroTipo, filtroEstado, filtroLocalidad],
  )

  const handleSave = async (form: PrestadorFormData) => {
    setSaving(true)
    try {
      if (editing) {
        await api.put(`${API_URL}/admin/prestadores/${editing.id}`, form)
        toast.success('Prestador actualizado', { description: 'Los datos del prestador han sido actualizados correctamente.' })
      } else {
        await api.post(`${API_URL}/admin/prestadores`, form)
        toast.success('Prestador creado', { description: 'El prestador ha sido registrado correctamente.' })
      }
      setFormOpen(false)
      fetchPrestadores()
    } catch (error: any) {
      const message = error.response?.data?.errores?.join(', ') ?? error.response?.data?.message ?? 'Error al guardar el prestador.'
      toast.error('Error', { description: message })
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (prestador: Prestador) => {
    setEditing(prestador)
    setFormOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/admin/prestadores/${deleteTarget.id}`)
      toast.success('Prestador eliminado', { description: `"${deleteTarget.nombre}" ha sido eliminado correctamente.` })
      fetchPrestadores()
    } catch (error: any) {
      toast.error('Error', { description: error.response?.data?.message ?? 'No se pudo eliminar el prestador.' })
    }
  }

  const handleChangeStatus = async (prestador: Prestador) => {
    const nuevoEstado = !prestador.estado
    try {
      await api.put(`${API_URL}/admin/prestadores/${prestador.id}/estado`, { estado: nuevoEstado })
      toast.success(`Prestador ${nuevoEstado ? 'activado' : 'desactivado'}`, {
        description: `"${prestador.nombre}" ha sido ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`,
      })
      fetchPrestadores()
    } catch (error) {
      toast.error('No se pudo cambiar el estado del prestador.')
    }
  }

  const handleVerDetalle = async (id: number) => {
    try {
      const { data } = await api.get(`${API_URL}/admin/prestadores/${id}`)
      setDetalle(data)
      setDetalleOpen(true)
    } catch (error) {
      toast.error('No se pudieron cargar los detalles del prestador.')
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus /> Agregar prestador
          </Button>
          <Input
            placeholder="Buscar por nombre, especialidad, localidad..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="min-w-64 flex-1"
          />
        </CardContent>
        <CardContent className="flex flex-wrap items-center gap-3 pt-0">
          <NativeSelect value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className="w-44">
            <option value="">Todos los tipos</option>
            {TIPOS_PRESTADOR.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="w-40">
            <option value="">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </NativeSelect>
          <NativeSelect value={filtroLocalidad} onChange={(e) => setFiltroLocalidad(e.target.value)} className="w-44">
            <option value="">Todas las localidades</option>
            {localidades.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </NativeSelect>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => {
              setBusqueda('')
              setFiltroTipo('')
              setFiltroEstado('')
              setFiltroLocalidad('')
            }}
          >
            <X />
          </Button>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prestador</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Planes</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Cargando prestadores...
                  </TableCell>
                </TableRow>
              ) : prestadoresFiltrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No hay prestadores que coincidan con los filtros aplicados.
                  </TableCell>
                </TableRow>
              ) : (
                prestadoresFiltrados.map((prestador) => {
                  const tipoInfo = getTipoPrestadorInfo(prestador.tipo_prestador)
                  const TipoIcon = tipoInfo.icon
                  return (
                    <TableRow key={prestador.id}>
                      <TableCell>
                        <div className="font-medium">{prestador.nombre}</div>
                        {prestador.especialidad && <div className="text-xs text-muted-foreground">{prestador.especialidad}</div>}
                        {prestador.matricula && (
                          <div className="flex items-center gap-1 text-xs text-sky-600">
                            <IdCard className="size-3" /> Mat: {prestador.matricula}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={tipoInfo.variant}>
                          <TipoIcon className="size-3" /> {tipoInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {prestador.telefono && (
                          <div className="flex items-center gap-1">
                            <Phone className="size-3" /> {prestador.telefono}
                          </div>
                        )}
                        {prestador.email && (
                          <div className="flex items-center gap-1">
                            <Mail className="size-3" /> {prestador.email}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {prestador.localidad && (
                          <div className="flex items-center gap-1">
                            <MapPin className="size-3" /> {prestador.localidad}
                          </div>
                        )}
                        {prestador.provincia && <div className="text-muted-foreground">{prestador.provincia}</div>}
                      </TableCell>
                      <TableCell>
                        <Badge variant="info">{typeof prestador.planes_asignados === 'number' ? prestador.planes_asignados : (prestador.planes_asignados?.length ?? 0)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant={prestador.estado ? 'outline' : 'secondary'} size="sm" onClick={() => handleChangeStatus(prestador)}>
                          {prestador.estado ? 'Activo' : 'Inactivo'}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => handleVerDetalle(prestador.id)}>
                            <Eye />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Editar" onClick={() => handleEdit(prestador)}>
                            <SquarePen />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => setDeleteTarget(prestador)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Mostrando {prestadoresFiltrados.length} de {prestadores.length} prestadores
      </p>

      <PrestadorFormDialog open={formOpen} onOpenChange={setFormOpen} prestador={editing} loading={saving} onSave={handleSave} />
      <PrestadorDetalleDialog open={detalleOpen} onOpenChange={setDetalleOpen} prestador={detalle} onEdit={handleEdit} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar prestador?"
        description={deleteTarget && <>¿Estás seguro de que deseás eliminar a "{deleteTarget.nombre}"?</>}
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  )
}
