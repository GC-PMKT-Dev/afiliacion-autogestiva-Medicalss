'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Lock,
  LockOpen,
  Search,
  Send,
  SquarePen,
  Trash2,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ActiveUsersMonitor } from '@/components/admin/active-users-monitor'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'
import { ROLES, roleLabel, type Usuario } from './roles'
import { UserFormDialog } from './user-form-dialog'
import { UserDetailDialog } from './user-detail-dialog'

type OrdenCampo = 'id' | 'nombre' | 'apellido' | 'email' | 'rol' | 'estado'

export default function UsuariosAdminPage() {
  const [users, setUsers] = useState<Usuario[]>([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [filtroRol, setFiltroRol] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [ordenPor, setOrdenPor] = useState<OrdenCampo>('id')
  const [ordenDir, setOrdenDir] = useState<'asc' | 'desc'>('asc')

  const [formOpen, setFormOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailUser, setDetailUser] = useState<Usuario | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Usuario | null>(null)
  const [disableTarget, setDisableTarget] = useState<Usuario | null>(null)
  const [enableTarget, setEnableTarget] = useState<Usuario | null>(null)
  const [resendTarget, setResendTarget] = useState<Usuario | null>(null)

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${ENDPOINTS.ADMIN}/list-users`)
      setUsers(data)
    } catch (error: any) {
      toast.error('No se pudieron cargar los usuarios', {
        description: error.response?.data?.message ?? error.message,
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleOrdenar = (campo: OrdenCampo) => {
    if (ordenPor === campo) {
      setOrdenDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setOrdenPor(campo)
      setOrdenDir('asc')
    }
  }

  const usuariosFiltrados = useMemo(() => {
    return users
      .filter((user) => {
        const termino = busqueda.toLowerCase()
        const coincideBusqueda =
          user.first_name.toLowerCase().includes(termino) ||
          user.last_name.toLowerCase().includes(termino) ||
          user.email.toLowerCase().includes(termino) ||
          (user.phone_number ?? '').toLowerCase().includes(termino)
        const coincideRol = filtroRol === '' || user.role === parseInt(filtroRol, 10)
        const coincideEstado =
          filtroEstado === '' ||
          (filtroEstado === 'habilitado' && user.is_enabled) ||
          (filtroEstado === 'deshabilitado' && !user.is_enabled)
        return coincideBusqueda && coincideRol && coincideEstado
      })
      .sort((a, b) => {
        let valorA: string | number
        let valorB: string | number
        switch (ordenPor) {
          case 'nombre':
            valorA = a.first_name.toLowerCase()
            valorB = b.first_name.toLowerCase()
            break
          case 'apellido':
            valorA = a.last_name.toLowerCase()
            valorB = b.last_name.toLowerCase()
            break
          case 'email':
            valorA = a.email.toLowerCase()
            valorB = b.email.toLowerCase()
            break
          case 'rol':
            valorA = a.role
            valorB = b.role
            break
          case 'estado':
            valorA = a.is_enabled ? 1 : 0
            valorB = b.is_enabled ? 1 : 0
            break
          default:
            valorA = a.id
            valorB = b.id
        }
        if (ordenDir === 'asc') return valorA > valorB ? 1 : -1
        return valorA < valorB ? 1 : -1
      })
  }, [users, busqueda, filtroRol, filtroEstado, ordenPor, ordenDir])

  const SortIcon = ({ campo }: { campo: OrdenCampo }) => {
    if (ordenPor !== campo) return <ArrowUpDown className="size-3 text-muted-foreground" />
    return ordenDir === 'asc' ? <ArrowUp className="size-3 text-primary" /> : <ArrowDown className="size-3 text-primary" />
  }

  const handleOpenCreate = () => {
    setSelectedUser(null)
    setFormOpen(true)
  }

  const handleEdit = (user: Usuario) => {
    setSelectedUser(user)
    setFormOpen(true)
  }

  const handleDelete = async (user: Usuario) => {
    try {
      await api.delete(`${ENDPOINTS.ADMIN}/delete-user/${user.id}`)
      toast.success('Usuario eliminado', {
        description: `${user.first_name} ${user.last_name} fue eliminado exitosamente.`,
      })
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
    } catch (error: any) {
      const message = error.response?.data?.message ?? 'No se pudo eliminar el usuario.'
      const suggestion = error.response?.data?.suggestion
      toast.error('Error al eliminar', {
        description: suggestion ? `${message} ${suggestion}` : message,
      })
    }
  }

  const handleDisable = async (user: Usuario) => {
    try {
      await api.put(`${ENDPOINTS.ADMIN}/disable-user/${user.id}`, {})
      toast.success('Usuario deshabilitado', {
        description: `${user.first_name} ${user.last_name} fue deshabilitado exitosamente.`,
      })
      fetchUsers()
    } catch (error: any) {
      toast.error('Error', { description: error.response?.data?.message ?? 'No se pudo deshabilitar el usuario.' })
    }
  }

  const handleEnable = async (user: Usuario) => {
    try {
      await api.put(`${ENDPOINTS.ADMIN}/enable-user/${user.id}`, {})
      toast.success('Usuario habilitado', {
        description: `${user.first_name} ${user.last_name} fue habilitado exitosamente.`,
      })
      fetchUsers()
    } catch (error: any) {
      toast.error('Error', { description: error.response?.data?.message ?? 'No se pudo habilitar el usuario.' })
    }
  }

  const handleResendVerification = async (user: Usuario) => {
    try {
      await api.post(`${ENDPOINTS.ADMIN}/resend-verification/${user.id}`, {})
      toast.success('Email de verificación reenviado')
    } catch (error: any) {
      toast.error('Error', { description: error.response?.data?.message ?? 'No se pudo reenviar el email.' })
    }
  }

  return (
    <Tabs defaultValue="usuarios">
      <TabsList>
        <TabsTrigger value="usuarios">
          <Users className="size-4" /> Gestión de usuarios
        </TabsTrigger>
        <TabsTrigger value="activos">
          <Wifi className="size-4" /> Usuarios activos
          <Badge variant="success" className="ml-1">
            Tiempo real
          </Badge>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="usuarios" className="mt-4 space-y-4">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, email o teléfono"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-8"
              />
            </div>
            <NativeSelect value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)} className="w-44">
              <option value="">Todos los roles</option>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="w-44">
              <option value="">Todos los estados</option>
              <option value="habilitado">Habilitados</option>
              <option value="deshabilitado">Deshabilitados</option>
            </NativeSelect>
            <Button className="ml-auto" onClick={handleOpenCreate}>
              <UserPlus /> Nuevo usuario
            </Button>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('id')}>
                    <span className="inline-flex items-center gap-1">ID <SortIcon campo="id" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('nombre')}>
                    <span className="inline-flex items-center gap-1">Nombre <SortIcon campo="nombre" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('apellido')}>
                    <span className="inline-flex items-center gap-1">Apellido <SortIcon campo="apellido" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('email')}>
                    <span className="inline-flex items-center gap-1">Email <SortIcon campo="email" /></span>
                  </TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('rol')}>
                    <span className="inline-flex items-center gap-1">Rol <SortIcon campo="rol" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => handleOrdenar('estado')}>
                    <span className="inline-flex items-center gap-1">Estado <SortIcon campo="estado" /></span>
                  </TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                      Cargando usuarios...
                    </TableCell>
                  </TableRow>
                ) : usuariosFiltrados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                      No hay usuarios que coincidan con los filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  usuariosFiltrados.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium text-primary">{user.id}</TableCell>
                      <TableCell>{user.first_name}</TableCell>
                      <TableCell>{user.last_name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.phone_number ?? '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{roleLabel(user.role)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.is_enabled ? 'success' : 'secondary'}>
                          {user.is_enabled ? 'Habilitado' : 'Deshabilitado'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => { setDetailUser(user); setDetailOpen(true) }}>
                            <Eye />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Editar" onClick={() => handleEdit(user)}>
                            <SquarePen />
                          </Button>
                          {user.is_enabled ? (
                            <Button size="icon-sm" variant="ghost" title="Deshabilitar" onClick={() => setDisableTarget(user)}>
                              <Lock />
                            </Button>
                          ) : (
                            <Button size="icon-sm" variant="ghost" title="Habilitar" onClick={() => setEnableTarget(user)}>
                              <LockOpen />
                            </Button>
                          )}
                          {!user.verified && (
                            <Button size="icon-sm" variant="ghost" title="Reenviar verificación" onClick={() => setResendTarget(user)}>
                              <Send />
                            </Button>
                          )}
                          <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => setDeleteTarget(user)}>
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
      </TabsContent>

      <TabsContent value="activos" className="mt-4">
        <ActiveUsersMonitor />
      </TabsContent>

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={selectedUser} onSaved={fetchUsers} />
      <UserDetailDialog open={detailOpen} onOpenChange={setDetailOpen} user={detailUser} onEdit={handleEdit} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar usuario?"
        description={
          deleteTarget && (
            <>
              Vas a eliminar permanentemente a <strong>{deleteTarget.first_name} {deleteTarget.last_name}</strong> ({deleteTarget.email}).
              Esta acción no se puede deshacer. Si tiene prospectos o pólizas asociadas, no podrá ser eliminado.
            </>
          )
        }
        confirmLabel="Eliminar usuario"
        variant="destructive"
        requireText="ELIMINAR"
        onConfirm={() => deleteTarget && handleDelete(deleteTarget)}
      />

      <ConfirmDialog
        open={!!disableTarget}
        onOpenChange={(open) => !open && setDisableTarget(null)}
        title="Deshabilitar usuario"
        description={
          disableTarget && (
            <>
              ¿Deshabilitar a <strong>{disableTarget.first_name} {disableTarget.last_name}</strong>? No podrá iniciar sesión, pero sus datos se conservarán.
            </>
          )
        }
        confirmLabel="Deshabilitar"
        onConfirm={() => disableTarget && handleDisable(disableTarget)}
      />

      <ConfirmDialog
        open={!!enableTarget}
        onOpenChange={(open) => !open && setEnableTarget(null)}
        title="Habilitar usuario"
        description={
          enableTarget && (
            <>
              ¿Habilitar a <strong>{enableTarget.first_name} {enableTarget.last_name}</strong>? Podrá iniciar sesión nuevamente.
            </>
          )
        }
        confirmLabel="Habilitar"
        onConfirm={() => enableTarget && handleEnable(enableTarget)}
      />

      <ConfirmDialog
        open={!!resendTarget}
        onOpenChange={(open) => !open && setResendTarget(null)}
        title="Reenviar verificación"
        description={resendTarget && <>¿Reenviar el email de verificación a <strong>{resendTarget.email}</strong>?</>}
        confirmLabel="Enviar"
        onConfirm={() => resendTarget && handleResendVerification(resendTarget)}
      />
    </Tabs>
  )
}
