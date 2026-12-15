'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Eye, ToggleLeft, ToggleRight, UserPlus } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { SupervisorStatusBadge, formatDate } from './status-badge'
import { AsignacionDialog } from './asignacion-dialog'
import { SupervisorDetalleDialog } from './detalle-dialog'
import type { Supervisor, SupervisorDetalles, VendedorSinSupervisor } from './types'

export default function SupervisoresAdminPage() {
  const [supervisores, setSupervisores] = useState<Supervisor[]>([])
  const [vendedoresSinSupervisor, setVendedoresSinSupervisor] = useState<VendedorSinSupervisor[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  const [asignacionOpen, setAsignacionOpen] = useState(false)
  const [detalleOpen, setDetalleOpen] = useState(false)
  const [detalleLoading, setDetalleLoading] = useState(false)
  const [selected, setSelected] = useState<Supervisor | null>(null)
  const [detalles, setDetalles] = useState<SupervisorDetalles | null>(null)
  const [toggleTarget, setToggleTarget] = useState<Supervisor | null>(null)

  const fetchSupervisores = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/supervisores`)
      setSupervisores(data.data)
    } catch (error) {
      toast.error('Error al cargar supervisores')
    } finally {
      setLoading(false)
    }
  }

  const fetchVendedoresSinSupervisor = async () => {
    try {
      const { data } = await api.get(`${API_URL}/admin/vendedores-sin-supervisor`)
      setVendedoresSinSupervisor(data.data)
    } catch (error) {
      console.error('Error al cargar vendedores sin supervisor:', error)
    }
  }

  useEffect(() => {
    fetchSupervisores()
    fetchVendedoresSinSupervisor()
  }, [])

  const filteredSupervisores = supervisores.filter(
    (s) =>
      `${s.first_name} ${s.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const handleVerDetalles = async (supervisor: Supervisor) => {
    setSelected(supervisor)
    setDetalleOpen(true)
    setDetalleLoading(true)
    setDetalles(null)
    try {
      const { data } = await api.get(`${API_URL}/admin/supervisores/${supervisor.id}`)
      setDetalles(data.data)
    } catch (error) {
      toast.error('No se pudieron cargar los detalles del supervisor')
    } finally {
      setDetalleLoading(false)
    }
  }

  const handleAsignarVendedor = async (vendedorId: number) => {
    if (!selected) return
    try {
      await api.post(`${API_URL}/admin/vendedores/asignar`, { vendedorId, supervisorId: selected.id })
      toast.success('Vendedor asignado', { description: 'El vendedor ha sido asignado al supervisor correctamente' })
      setAsignacionOpen(false)
      fetchSupervisores()
      fetchVendedoresSinSupervisor()
    } catch (error) {
      toast.error('No se pudo asignar el vendedor al supervisor')
    }
  }

  const handleToggleStatus = async (supervisor: Supervisor) => {
    try {
      await api.patch(`${API_URL}/admin/supervisores/${supervisor.id}/toggle-status`, {})
      toast.success('Estado actualizado', {
        description: `El supervisor ha sido ${supervisor.is_enabled ? 'deshabilitado' : 'habilitado'} correctamente`,
      })
      fetchSupervisores()
    } catch (error) {
      toast.error('No se pudo cambiar el estado del supervisor')
    }
  }

  const totalVendedores = supervisores.reduce((total, s) => total + s.total_vendedores, 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-primary">{supervisores.length}</div>
            <div className="text-xs text-muted-foreground">Total supervisores</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-emerald-600">{supervisores.filter((s) => s.is_enabled).length}</div>
            <div className="text-xs text-muted-foreground">Supervisores activos</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-sky-600">{totalVendedores}</div>
            <div className="text-xs text-muted-foreground">Total vendedores</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="text-center">
            <div className="text-xl font-bold text-amber-600">{vendedoresSinSupervisor.length}</div>
            <div className="text-xs text-muted-foreground">Sin supervisor</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent>
          <Input placeholder="Buscar por nombre o email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-sm" />
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="text-sm font-semibold">Lista de supervisores</h3>
          <Badge>{filteredSupervisores.length}</Badge>
        </CardHeader>
        <CardContent className="px-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supervisor</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-center">Equipo</TableHead>
                <TableHead className="text-center">Vendedores activos</TableHead>
                <TableHead className="text-center">Último acceso</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Cargando supervisores...
                  </TableCell>
                </TableRow>
              ) : filteredSupervisores.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No se encontraron supervisores que coincidan con la búsqueda.
                  </TableCell>
                </TableRow>
              ) : (
                filteredSupervisores.map((supervisor) => (
                  <TableRow key={supervisor.id}>
                    <TableCell>
                      <div className="font-medium">
                        {supervisor.first_name} {supervisor.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground">{supervisor.email}</div>
                    </TableCell>
                    <TableCell className="text-center">
                      <SupervisorStatusBadge isEnabled={supervisor.is_enabled} lastLogin={supervisor.last_login} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge>{supervisor.total_vendedores} vendedores</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="success">{supervisor.vendedores_activos}</Badge>
                    </TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">{formatDate(supervisor.last_login)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => handleVerDetalles(supervisor)}>
                          <Eye />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title="Asignar vendedor"
                          disabled={vendedoresSinSupervisor.length === 0}
                          onClick={() => {
                            setSelected(supervisor)
                            setAsignacionOpen(true)
                          }}
                        >
                          <UserPlus />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title={supervisor.is_enabled ? 'Deshabilitar' : 'Habilitar'}
                          onClick={() => setToggleTarget(supervisor)}
                        >
                          {supervisor.is_enabled ? <ToggleRight /> : <ToggleLeft />}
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

      <AsignacionDialog
        open={asignacionOpen}
        onOpenChange={setAsignacionOpen}
        supervisor={selected}
        vendedores={vendedoresSinSupervisor}
        onAsignar={handleAsignarVendedor}
      />

      <SupervisorDetalleDialog open={detalleOpen} onOpenChange={setDetalleOpen} supervisor={selected} loading={detalleLoading} detalles={detalles} />

      <ConfirmDialog
        open={!!toggleTarget}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.is_enabled ? '¿Deshabilitar supervisor?' : '¿Habilitar supervisor?'}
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
    </div>
  )
}
