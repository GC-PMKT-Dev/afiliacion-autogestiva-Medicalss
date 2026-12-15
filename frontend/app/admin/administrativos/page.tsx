'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, ChevronUp, Eye, Search, Tag, ToggleLeft, ToggleRight, Trash2, UserCog, UserPlus, Users, UserX } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL, ENDPOINTS } from '@/lib/config'
import { VendedorDetalleDialog } from '../vendedores/vendedor-detalle-dialog'
import { ProspectosDialog } from '../vendedores/prospectos-dialog'
import { CategoriaDialog, SupervisorDialog } from '../vendedores/categoria-supervisor-dialogs'
import { InactivosDialog } from '../vendedores/inactivos-dialog'
import type { Categoria, Prospecto, Supervisor, Vendedor } from '../vendedores/types'
import { CrearAdministrativoDialog } from './crear-dialog'

type OrdenCampo = 'id' | 'nombre' | 'apellido' | 'email'

function categoriaBadgeVariant(prioridad: number | null) {
  if (prioridad === 1) return 'success' as const
  if (prioridad === 2) return 'warning' as const
  return 'info' as const
}

export default function AdministrativosAdminPage() {
  const [administrativos, setAdministrativos] = useState<Vendedor[]>([])
  const [supervisores, setSupervisores] = useState<Supervisor[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [loading, setLoading] = useState(true)
  const [creando, setCreando] = useState(false)

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [ordenPor, setOrdenPor] = useState<OrdenCampo>('apellido')
  const [ordenDir, setOrdenDir] = useState<'asc' | 'desc'>('asc')

  const [crearOpen, setCrearOpen] = useState(false)
  const [detalleAdmin, setDetalleAdmin] = useState<Vendedor | null>(null)
  const [prospectosAdmin, setProspectosAdmin] = useState<Vendedor | null>(null)
  const [prospectos, setProspectos] = useState<Prospecto[]>([])
  const [loadingProspectos, setLoadingProspectos] = useState(false)
  const [categoriaAdmin, setCategoriaAdmin] = useState<Vendedor | null>(null)
  const [supervisorAdmin, setSupervisorAdmin] = useState<Vendedor | null>(null)
  const [showInactivos, setShowInactivos] = useState(false)
  const [toggleTarget, setToggleTarget] = useState<Vendedor | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Vendedor | null>(null)

  const fetchAdministrativos = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/vendedores`)
      const todos: Vendedor[] = data.data ?? data
      setAdministrativos(todos.filter((u: any) => u.role === 5))
    } catch (error) {
      toast.error('No se pudieron cargar los administrativos.')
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

  const fetchCategorias = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/categorias`)
      setCategorias((data ?? []).filter((c: Categoria) => c.activa))
    } catch (error) {
      console.error('Error al cargar categorías:', error)
    }
  }

  useEffect(() => {
    fetchAdministrativos()
    fetchSupervisores()
    fetchCategorias()
  }, [])

  const metricas = useMemo(
    () => ({
      total: administrativos.length,
      activos: administrativos.filter((a) => a.is_enabled).length,
      sinSupervisor: administrativos.filter((a) => !a.supervisor_id).length,
    }),
    [administrativos],
  )

  const handleOrdenar = (campo: OrdenCampo) => {
    if (campo === ordenPor) setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setOrdenPor(campo)
      setOrdenDir('asc')
    }
  }

  const filtrados = useMemo(() => {
    return administrativos
      .filter((a) => {
        const termino = busqueda.toLowerCase()
        const coincide =
          a.first_name?.toLowerCase().includes(termino) ||
          a.last_name?.toLowerCase().includes(termino) ||
          a.email?.toLowerCase().includes(termino) ||
          (a.phone_number ?? '').toLowerCase().includes(termino)
        const coincideEstado = filtroEstado === '' || (filtroEstado === 'habilitado' && a.is_enabled) || (filtroEstado === 'deshabilitado' && !a.is_enabled)
        return coincide && coincideEstado
      })
      .sort((a, b) => {
        let vA: string | number = ''
        let vB: string | number = ''
        switch (ordenPor) {
          case 'nombre':
            vA = a.first_name?.toLowerCase() ?? ''
            vB = b.first_name?.toLowerCase() ?? ''
            break
          case 'apellido':
            vA = a.last_name?.toLowerCase() ?? ''
            vB = b.last_name?.toLowerCase() ?? ''
            break
          case 'email':
            vA = a.email?.toLowerCase() ?? ''
            vB = b.email?.toLowerCase() ?? ''
            break
          default:
            vA = a.id
            vB = b.id
        }
        if (vA < vB) return ordenDir === 'asc' ? -1 : 1
        if (vA > vB) return ordenDir === 'asc' ? 1 : -1
        return 0
      })
  }, [administrativos, busqueda, filtroEstado, ordenPor, ordenDir])

  const SortIcon = ({ campo }: { campo: OrdenCampo }) =>
    ordenPor === campo ? ordenDir === 'asc' ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" /> : null

  const getSupervisorName = (id: number | null) => {
    const s = supervisores.find((sup) => sup.id === id)
    return s ? `${s.first_name} ${s.last_name}` : 'Sin asignar'
  }

  const handleCrear = async (form: { first_name: string; last_name: string; email: string; phone_number: string; password: string }) => {
    setCreando(true)
    try {
      await api.post(`${ENDPOINTS.ADMIN}/create-user`, { ...form, role: 5 })
      toast.success('Administrativo creado', { description: 'El usuario fue creado correctamente.' })
      setCrearOpen(false)
      fetchAdministrativos()
    } catch (error: any) {
      const data = error.response?.data
      const message = data?.code === 'VALIDATION_ERROR' && Array.isArray(data?.details) ? data.details.map((d: any) => d.message).join(', ') : data?.message ?? data?.error ?? 'No se pudo crear el usuario.'
      toast.error('Error de validación', { description: message })
    } finally {
      setCreando(false)
    }
  }

  const handleVerProspectos = async (admin: Vendedor) => {
    setProspectosAdmin(admin)
    setLoadingProspectos(true)
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores/${admin.id}/prospectos`)
      setProspectos(data.data ?? data)
    } catch (error) {
      toast.error('No se pudieron cargar los prospectos.')
    } finally {
      setLoadingProspectos(false)
    }
  }

  const handleReasignarProspectos = async (prospectoIds: number[], vendedorDestinoId: number) => {
    if (!prospectosAdmin) return
    try {
      await api.post(`${API_URL}/admin/vendedores/reasignar-prospectos`, {
        prospectoIds,
        vendedorDestinoId,
        vendedorOrigenId: prospectosAdmin.id,
      })
      toast.success(`${prospectoIds.length} prospectos reasignados correctamente.`)
      await handleVerProspectos(prospectosAdmin)
      fetchAdministrativos()
    } catch (error: any) {
      toast.error('Error al reasignar', { description: error.response?.data?.message })
    }
  }

  const handleToggleStatus = async (admin: Vendedor) => {
    try {
      await api.patch(`${API_URL}/admin/vendedores/${admin.id}/toggle-status`, {})
      toast.success('Estado actualizado', { description: `El administrativo fue ${admin.is_enabled ? 'deshabilitado' : 'habilitado'} correctamente.` })
      setAdministrativos((prev) => prev.map((a) => (a.id === admin.id ? { ...a, is_enabled: !a.is_enabled } : a)))
    } catch (error) {
      toast.error('No se pudo cambiar el estado.')
    }
  }

  const handleAsignarCategoria = async (categoriaId: string) => {
    if (!categoriaAdmin) return
    try {
      await api.put(`${API_URL}/admin/categorias/vendedor/${categoriaAdmin.id}/categoria`, { categoriaId: categoriaId || null })
      toast.success('Categoría asignada correctamente.')
      setCategoriaAdmin(null)
      fetchAdministrativos()
    } catch (error: any) {
      toast.error('Error al asignar categoría', { description: error.response?.data?.message })
    }
  }

  const handleAsignarSupervisor = async (supervisorId: string) => {
    if (!supervisorAdmin) return
    try {
      await api.post(`${API_URL}/admin/vendedores/asignar-supervisor`, { vendedorId: supervisorAdmin.id, supervisorId: supervisorId || null })
      toast.success('Supervisor asignado correctamente.')
      setSupervisorAdmin(null)
      fetchAdministrativos()
    } catch (error: any) {
      toast.error('Error al asignar supervisor', { description: error.response?.data?.message })
    }
  }

  const requestDelete = async (admin: Vendedor) => {
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores/${admin.id}/prospectos`)
      const lista: Prospecto[] = data.data ?? data
      if (lista.length > 0) {
        toast.warning('Tiene prospectos asignados', {
          description: `${admin.first_name} ${admin.last_name} tiene ${lista.length} prospectos. Reasignalos antes de eliminar.`,
        })
        setProspectos(lista)
        setProspectosAdmin(admin)
        return
      }
      setDeleteTarget(admin)
    } catch (error) {
      toast.error('Error al procesar la eliminación.')
    }
  }

  const handleDelete = async (admin: Vendedor) => {
    try {
      await api.delete(`${API_URL}/admin/vendedores/${admin.id}`)
      toast.success('Administrativo eliminado correctamente.')
      setAdministrativos((prev) => prev.filter((a) => a.id !== admin.id))
    } catch (error: any) {
      toast.error('No se pudo eliminar', { description: error.response?.data?.message })
    }
  }

  const inactivos = administrativos.filter((a) => !a.is_enabled)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setCrearOpen(true)}>
          <UserPlus /> Nuevo administrativo
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-amber-600">{metricas.total}</div>
            <div className="text-xs text-muted-foreground">Total administrativos</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-emerald-600">{metricas.activos}</div>
            <div className="text-xs text-muted-foreground">Activos</div>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => setShowInactivos(true)}>
              <UserX /> Ver inactivos ({metricas.total - metricas.activos})
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-destructive">{metricas.sinSupervisor}</div>
            <div className="text-xs text-muted-foreground">Sin supervisor</div>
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
            <option value="">Todos</option>
            <option value="habilitado">Habilitados</option>
            <option value="deshabilitado">Deshabilitados</option>
          </NativeSelect>
          <Button
            variant="outline"
            onClick={() => {
              setBusqueda('')
              setFiltroEstado('')
            }}
          >
            Limpiar
          </Button>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="text-sm font-semibold">Lista de administrativos</h3>
          <Badge variant="warning">{filtrados.length} registros</Badge>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer" onClick={() => handleOrdenar('id')}>
                  <span className="inline-flex items-center gap-1">ID <SortIcon campo="id" /></span>
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleOrdenar('apellido')}>
                  <span className="inline-flex items-center gap-1">Administrativo <SortIcon campo="apellido" /></span>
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
                    Cargando administrativos...
                  </TableCell>
                </TableRow>
              ) : filtrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No se encontraron administrativos que coincidan con la búsqueda.
                  </TableCell>
                </TableRow>
              ) : (
                filtrados.map((admin) => (
                  <TableRow key={admin.id}>
                    <TableCell className="font-medium text-amber-600">{admin.id}</TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {admin.first_name} {admin.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground">{admin.email}</div>
                      {admin.phone_number && <div className="text-xs text-muted-foreground">{admin.phone_number}</div>}
                    </TableCell>
                    <TableCell>
                      {admin.supervisor_id ? (
                        <div>
                          <div className="font-medium">{getSupervisorName(admin.supervisor_id)}</div>
                          <Badge variant="info">Con supervisor</Badge>
                        </div>
                      ) : (
                        <Badge variant="warning">Sin supervisor</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {admin.categoria_nombre ? (
                        <Badge variant={categoriaBadgeVariant(admin.categoria_prioridad)}>{admin.categoria_nombre}</Badge>
                      ) : (
                        <Badge variant="secondary">Sin asignar</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={admin.is_enabled ? 'success' : 'secondary'}>{admin.is_enabled ? 'Habilitado' : 'Deshabilitado'}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="info">{admin.total_prospectos ?? 0}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => setDetalleAdmin(admin)}>
                          <Eye />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Ver prospectos" onClick={() => handleVerProspectos(admin)}>
                          <Users />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Asignar supervisor" onClick={() => setSupervisorAdmin(admin)}>
                          <UserCog />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Cambiar categoría" onClick={() => setCategoriaAdmin(admin)}>
                          <Tag />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title={admin.is_enabled ? 'Deshabilitar' : 'Habilitar'} onClick={() => setToggleTarget(admin)}>
                          {admin.is_enabled ? <ToggleRight /> : <ToggleLeft />}
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => requestDelete(admin)}>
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

      <CrearAdministrativoDialog open={crearOpen} onOpenChange={setCrearOpen} loading={creando} onCreate={handleCrear} />

      <VendedorDetalleDialog
        open={!!detalleAdmin}
        onOpenChange={(open) => !open && setDetalleAdmin(null)}
        vendedor={detalleAdmin}
        supervisores={supervisores}
        onVerProspectos={(v) => {
          setDetalleAdmin(null)
          handleVerProspectos(v)
        }}
      />

      <ProspectosDialog
        open={!!prospectosAdmin}
        onOpenChange={(open) => !open && setProspectosAdmin(null)}
        vendedor={prospectosAdmin}
        vendedores={administrativos}
        prospectos={prospectos}
        loading={loadingProspectos}
        onReasignar={handleReasignarProspectos}
      />

      <CategoriaDialog open={!!categoriaAdmin} onOpenChange={(open) => !open && setCategoriaAdmin(null)} vendedor={categoriaAdmin} categorias={categorias} onSave={handleAsignarCategoria} />

      <SupervisorDialog open={!!supervisorAdmin} onOpenChange={(open) => !open && setSupervisorAdmin(null)} vendedor={supervisorAdmin} supervisores={supervisores} onSave={handleAsignarSupervisor} />

      <InactivosDialog
        open={showInactivos}
        onOpenChange={setShowInactivos}
        vendedores={inactivos}
        supervisores={supervisores}
        onVerDetalle={(v) => {
          setShowInactivos(false)
          setDetalleAdmin(v)
        }}
        onToggleStatus={(v) => {
          setShowInactivos(false)
          setToggleTarget(v)
        }}
      />

      <ConfirmDialog
        open={!!toggleTarget}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.is_enabled ? '¿Deshabilitar administrativo?' : '¿Habilitar administrativo?'}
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
        title="¿Eliminar administrativo?"
        description={deleteTarget && <>Esta acción eliminará permanentemente a <strong>{deleteTarget.first_name} {deleteTarget.last_name}</strong>.</>}
        confirmLabel="Sí, eliminar"
        variant="destructive"
        onConfirm={() => deleteTarget && handleDelete(deleteTarget)}
      />
    </div>
  )
}
