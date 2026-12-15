'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Search,
  Tag,
  ToggleLeft,
  ToggleRight,
  Trash2,
  UserCog,
  Users,
  UserX,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { VendedorDetalleDialog } from './vendedor-detalle-dialog'
import { ProspectosDialog } from './prospectos-dialog'
import { CategoriaDialog, SupervisorDialog } from './categoria-supervisor-dialogs'
import { InactivosDialog } from './inactivos-dialog'
import type { Categoria, Metricas, Prospecto, Supervisor, Vendedor } from './types'

type OrdenCampo = 'id' | 'nombre' | 'apellido' | 'email' | 'estado'

function categoriaBadgeVariant(prioridad: number | null) {
  if (prioridad === 1) return 'success' as const
  if (prioridad === 2) return 'warning' as const
  return 'info' as const
}

export default function VendedoresAdminPage() {
  const [vendedores, setVendedores] = useState<Vendedor[]>([])
  const [supervisores, setSupervisores] = useState<Supervisor[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [metricas, setMetricas] = useState<Metricas>({
    totalVendedores: 0,
    vendedoresActivos: 0,
    vendedoresSinSupervisor: 0,
    supervisioresActivos: 0,
  })
  const [loading, setLoading] = useState(true)

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroSupervisor, setFiltroSupervisor] = useState('')
  const [ordenPor, setOrdenPor] = useState<OrdenCampo>('apellido')
  const [ordenDir, setOrdenDir] = useState<'asc' | 'desc'>('asc')

  const [detalleVendedor, setDetalleVendedor] = useState<Vendedor | null>(null)
  const [prospectosVendedor, setProspectosVendedor] = useState<Vendedor | null>(null)
  const [prospectos, setProspectos] = useState<Prospecto[]>([])
  const [loadingProspectos, setLoadingProspectos] = useState(false)
  const [categoriaVendedor, setCategoriaVendedor] = useState<Vendedor | null>(null)
  const [supervisorVendedor, setSupervisorVendedor] = useState<Vendedor | null>(null)
  const [showInactivos, setShowInactivos] = useState(false)
  const [toggleTarget, setToggleTarget] = useState<Vendedor | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Vendedor | null>(null)

  const fetchVendedores = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/vendedores`)
      setVendedores(data.data ?? data)
    } catch (error) {
      toast.error('No se pudieron cargar los vendedores.')
    } finally {
      setLoading(false)
    }
  }

  const fetchSupervisores = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/supervisores`)
      setSupervisores(data.data ?? data)
    } catch (error) {
      console.error('Error al obtener supervisores:', error)
    }
  }

  const fetchMetricas = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores/metricas`)
      const stats = data.data
      setMetricas({
        totalVendedores: stats.totalVendedores ?? 0,
        vendedoresActivos: stats.vendedoresActivos ?? 0,
        vendedoresSinSupervisor: stats.vendedoresSinSupervisor ?? 0,
        supervisioresActivos: stats.supervisioresActivos ?? 0,
      })
    } catch (error) {
      console.error('Error al obtener métricas:', error)
    }
  }

  const fetchCategorias = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/categorias`)
      setCategorias(data.filter((c: Categoria) => c.activa))
    } catch (error) {
      console.error('Error al cargar categorías:', error)
    }
  }

  useEffect(() => {
    fetchVendedores()
    fetchSupervisores()
    fetchMetricas()
    fetchCategorias()
  }, [])

  const handleOrdenar = (campo: OrdenCampo) => {
    if (campo === ordenPor) setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setOrdenPor(campo)
      setOrdenDir('asc')
    }
  }

  const vendedoresFiltrados = useMemo(() => {
    return vendedores
      .filter((v) => {
        const termino = busqueda.toLowerCase()
        const coincideBusqueda =
          v.first_name?.toLowerCase().includes(termino) ||
          v.last_name?.toLowerCase().includes(termino) ||
          v.email?.toLowerCase().includes(termino) ||
          (v.phone_number ?? '').toLowerCase().includes(termino)
        const coincideEstado =
          filtroEstado === '' || (filtroEstado === 'habilitado' && v.is_enabled) || (filtroEstado === 'deshabilitado' && !v.is_enabled)
        const coincideSupervisor =
          filtroSupervisor === '' ||
          (filtroSupervisor === 'sin-supervisor' && !v.supervisor_id) ||
          (filtroSupervisor === 'con-supervisor' && !!v.supervisor_id) ||
          String(v.supervisor_id) === filtroSupervisor
        return coincideBusqueda && coincideEstado && coincideSupervisor
      })
      .sort((a, b) => {
        let valorA: string | number = ''
        let valorB: string | number = ''
        switch (ordenPor) {
          case 'nombre':
            valorA = a.first_name?.toLowerCase() ?? ''
            valorB = b.first_name?.toLowerCase() ?? ''
            break
          case 'apellido':
            valorA = a.last_name?.toLowerCase() ?? ''
            valorB = b.last_name?.toLowerCase() ?? ''
            break
          case 'email':
            valorA = a.email?.toLowerCase() ?? ''
            valorB = b.email?.toLowerCase() ?? ''
            break
          case 'estado':
            valorA = a.is_enabled ? 1 : 0
            valorB = b.is_enabled ? 1 : 0
            break
          default:
            valorA = a.id
            valorB = b.id
        }
        if (valorA < valorB) return ordenDir === 'asc' ? -1 : 1
        if (valorA > valorB) return ordenDir === 'asc' ? 1 : -1
        return 0
      })
  }, [vendedores, busqueda, filtroEstado, filtroSupervisor, ordenPor, ordenDir])

  const SortIcon = ({ campo }: { campo: OrdenCampo }) =>
    ordenPor === campo ? ordenDir === 'asc' ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" /> : null

  const getSupervisorName = (id: number | null) => {
    const s = supervisores.find((sup) => sup.id === id)
    return s ? `${s.first_name} ${s.last_name}` : 'Sin asignar'
  }

  const handleVerProspectos = async (vendedor: Vendedor) => {
    setProspectosVendedor(vendedor)
    setLoadingProspectos(true)
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores/${vendedor.id}/prospectos`)
      setProspectos(data.data ?? data)
    } catch (error) {
      toast.error('No se pudieron cargar los prospectos del vendedor.')
    } finally {
      setLoadingProspectos(false)
    }
  }

  const handleReasignarProspectos = async (prospectoIds: number[], vendedorDestinoId: number) => {
    if (!prospectosVendedor) return
    try {
      await api.post(`${API_URL}/admin/vendedores/reasignar-prospectos`, {
        prospectoIds,
        vendedorDestinoId,
        vendedorOrigenId: prospectosVendedor.id,
      })
      toast.success(`${prospectoIds.length} prospectos reasignados correctamente.`)
      await handleVerProspectos(prospectosVendedor)
      fetchVendedores()
    } catch (error: any) {
      toast.error('Error al reasignar prospectos', { description: error.response?.data?.message })
    }
  }

  const handleToggleStatus = async (vendedor: Vendedor) => {
    try {
      await api.patch(`${API_URL}/admin/vendedores/${vendedor.id}/toggle-status`, {})
      toast.success(`Vendedor ${vendedor.is_enabled ? 'deshabilitado' : 'habilitado'} correctamente`)
      setVendedores((prev) => prev.map((v) => (v.id === vendedor.id ? { ...v, is_enabled: !v.is_enabled } : v)))
      fetchMetricas()
    } catch (error) {
      toast.error('No se pudo cambiar el estado del vendedor')
    }
  }

  const handleAsignarCategoria = async (categoriaId: string) => {
    if (!categoriaVendedor) return
    try {
      await api.put(`${API_URL}/admin/categorias/vendedor/${categoriaVendedor.id}/categoria`, {
        categoriaId: categoriaId || null,
      })
      toast.success('Categoría asignada correctamente')
      setCategoriaVendedor(null)
      fetchVendedores()
    } catch (error: any) {
      toast.error('Error al asignar la categoría', { description: error.response?.data?.message })
    }
  }

  const handleAsignarSupervisor = async (supervisorId: string) => {
    if (!supervisorVendedor) return
    try {
      await api.post(`${API_URL}/admin/vendedores/asignar-supervisor`, {
        vendedorId: supervisorVendedor.id,
        supervisorId: supervisorId || null,
      })
      toast.success('Supervisor asignado correctamente')
      setSupervisorVendedor(null)
      fetchVendedores()
      fetchMetricas()
    } catch (error: any) {
      toast.error('Error al asignar el supervisor', { description: error.response?.data?.message })
    }
  }

  const handleDelete = async (vendedor: Vendedor) => {
    try {
      await api.delete(`${API_URL}/admin/vendedores/${vendedor.id}`)
      toast.success('Vendedor eliminado correctamente.')
      setVendedores((prev) => prev.filter((v) => v.id !== vendedor.id))
      fetchMetricas()
    } catch (error: any) {
      toast.error('No se pudo eliminar el vendedor', { description: error.response?.data?.message })
    }
  }

  const requestDelete = async (vendedor: Vendedor) => {
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores/${vendedor.id}/prospectos`)
      const lista: Prospecto[] = data.data ?? data
      if (lista.length > 0) {
        toast.warning('El vendedor tiene prospectos asignados', {
          description: `${vendedor.first_name} ${vendedor.last_name} tiene ${lista.length} prospectos. Reasignalos antes de eliminar.`,
        })
        setProspectos(lista)
        setProspectosVendedor(vendedor)
        return
      }
      setDeleteTarget(vendedor)
    } catch (error) {
      toast.error('Error al procesar la eliminación del vendedor.')
    }
  }

  const inactivos = vendedores.filter((v) => !v.is_enabled)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-primary">{metricas.totalVendedores}</div>
            <div className="text-xs text-muted-foreground">Total vendedores</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-emerald-600">{metricas.vendedoresActivos}</div>
            <div className="text-xs text-muted-foreground">Vendedores activos</div>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => setShowInactivos(true)}>
              <UserX /> Ver inactivos ({metricas.totalVendedores - metricas.vendedoresActivos})
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-amber-600">{metricas.vendedoresSinSupervisor}</div>
            <div className="text-xs text-muted-foreground">Sin supervisor</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-sky-600">{metricas.supervisioresActivos}</div>
            <div className="text-xs text-muted-foreground">Supervisores activos</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Nombre, email o teléfono" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="pl-8" />
          </div>
          <NativeSelect value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="w-40">
            <option value="">Todos los estados</option>
            <option value="habilitado">Habilitados</option>
            <option value="deshabilitado">Deshabilitados</option>
          </NativeSelect>
          <NativeSelect value={filtroSupervisor} onChange={(e) => setFiltroSupervisor(e.target.value)} className="w-56">
            <option value="">Todos los supervisores</option>
            <option value="sin-supervisor">Sin supervisor</option>
            <option value="con-supervisor">Con supervisor</option>
            {supervisores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.first_name} {s.last_name}
              </option>
            ))}
          </NativeSelect>
          <Button
            variant="outline"
            onClick={() => {
              setBusqueda('')
              setFiltroEstado('')
              setFiltroSupervisor('')
            }}
          >
            Limpiar filtros
          </Button>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <h3 className="text-sm font-semibold">Lista de vendedores</h3>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer" onClick={() => handleOrdenar('id')}>
                  <span className="inline-flex items-center gap-1">ID <SortIcon campo="id" /></span>
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleOrdenar('nombre')}>
                  <span className="inline-flex items-center gap-1">Vendedor <SortIcon campo="nombre" /></span>
                </TableHead>
                <TableHead>Supervisor</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-center">Prospectos</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Cargando vendedores...
                  </TableCell>
                </TableRow>
              ) : vendedoresFiltrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No se encontraron vendedores que coincidan con la búsqueda.
                  </TableCell>
                </TableRow>
              ) : (
                vendedoresFiltrados.map((vendedor) => (
                  <TableRow key={vendedor.id}>
                    <TableCell className="font-medium text-primary">{vendedor.id}</TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {vendedor.first_name} {vendedor.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground">{vendedor.email}</div>
                    </TableCell>
                    <TableCell>
                      {vendedor.supervisor_id ? (
                        <div>
                          <div className="font-medium">{getSupervisorName(vendedor.supervisor_id)}</div>
                          <Badge variant="info">Con supervisor</Badge>
                        </div>
                      ) : (
                        <Badge variant="warning">Sin supervisor</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {vendedor.categoria_nombre ? (
                        <Badge variant={categoriaBadgeVariant(vendedor.categoria_prioridad)}>{vendedor.categoria_nombre}</Badge>
                      ) : (
                        <Badge variant="secondary">Sin asignar</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={vendedor.is_enabled ? 'success' : 'secondary'}>
                        {vendedor.is_enabled ? 'Habilitado' : 'Deshabilitado'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="info">{vendedor.total_prospectos ?? 0} prospectos</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => setDetalleVendedor(vendedor)}>
                          <Eye />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver prospectos" onClick={() => handleVerProspectos(vendedor)}>
                          <Users />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Asignar supervisor" onClick={() => setSupervisorVendedor(vendedor)}>
                          <UserCog />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Cambiar categoría" onClick={() => setCategoriaVendedor(vendedor)}>
                          <Tag />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title={vendedor.is_enabled ? 'Deshabilitar' : 'Habilitar'}
                          onClick={() => setToggleTarget(vendedor)}
                        >
                          {vendedor.is_enabled ? <ToggleRight /> : <ToggleLeft />}
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => requestDelete(vendedor)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <VendedorDetalleDialog
        open={!!detalleVendedor}
        onOpenChange={(open) => !open && setDetalleVendedor(null)}
        vendedor={detalleVendedor}
        supervisores={supervisores}
        onVerProspectos={(v) => {
          setDetalleVendedor(null)
          handleVerProspectos(v)
        }}
      />

      <ProspectosDialog
        open={!!prospectosVendedor}
        onOpenChange={(open) => !open && setProspectosVendedor(null)}
        vendedor={prospectosVendedor}
        vendedores={vendedores}
        prospectos={prospectos}
        loading={loadingProspectos}
        onReasignar={handleReasignarProspectos}
      />

      <CategoriaDialog
        open={!!categoriaVendedor}
        onOpenChange={(open) => !open && setCategoriaVendedor(null)}
        vendedor={categoriaVendedor}
        categorias={categorias}
        onSave={handleAsignarCategoria}
      />

      <SupervisorDialog
        open={!!supervisorVendedor}
        onOpenChange={(open) => !open && setSupervisorVendedor(null)}
        vendedor={supervisorVendedor}
        supervisores={supervisores}
        onSave={handleAsignarSupervisor}
      />

      <InactivosDialog
        open={showInactivos}
        onOpenChange={setShowInactivos}
        vendedores={inactivos}
        supervisores={supervisores}
        onVerDetalle={(v) => {
          setShowInactivos(false)
          setDetalleVendedor(v)
        }}
        onToggleStatus={(v) => {
          setShowInactivos(false)
          setToggleTarget(v)
        }}
      />

      <ConfirmDialog
        open={!!toggleTarget}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.is_enabled ? '¿Deshabilitar vendedor?' : '¿Habilitar vendedor?'}
        description={
          toggleTarget && (
            <>
              ¿Estás seguro de que deseás {toggleTarget.is_enabled ? 'deshabilitar' : 'habilitar'} a{' '}
              <strong>{toggleTarget.first_name} {toggleTarget.last_name}</strong>?
            </>
          )
        }
        confirmLabel={toggleTarget?.is_enabled ? 'Sí, deshabilitar' : 'Sí, habilitar'}
        variant={toggleTarget?.is_enabled ? 'destructive' : 'default'}
        onConfirm={() => toggleTarget && handleToggleStatus(toggleTarget)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar vendedor?"
        description={
          deleteTarget && (
            <>
              Esta acción eliminará permanentemente a <strong>{deleteTarget.first_name} {deleteTarget.last_name}</strong>.
            </>
          )
        }
        confirmLabel="Sí, eliminar"
        variant="destructive"
        onConfirm={() => deleteTarget && handleDelete(deleteTarget)}
      />
    </div>
  )
}
