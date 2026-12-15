'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Plus, RefreshCw, Search, SquarePen, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { NativeSelect } from '@/components/ui/native-select'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

interface Promocion {
  id: number
  nombre: string
  descripcion: string
  descuento_porcentaje: number
  tipo: 'descuento' | 'incremento'
  activa: boolean
  fecha_creacion: string
}

interface FormState {
  id: number | null
  nombre: string
  descripcion: string
  descuento_porcentaje: number
  tipo: 'descuento' | 'incremento'
  activa: boolean
}

const initialForm: FormState = { id: null, nombre: '', descripcion: '', descuento_porcentaje: 0, tipo: 'descuento', activa: true }

function formatearFecha(fecha?: string) {
  if (!fecha) return '-'
  try {
    return new Date(fecha).toLocaleString('es-AR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch {
    return fecha
  }
}

export default function PromocionesBackOfficePage() {
  const [promociones, setPromociones] = useState<Promocion[]>([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [soloActivas, setSoloActivas] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState<FormState>(initialForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Promocion | null>(null)

  const fetchPromociones = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/backoffice/promociones`)
      setPromociones(data || [])
    } catch (error: any) {
      toast.error('No se pudieron cargar las promociones', { description: error.response?.data?.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPromociones()
  }, [])

  const promocionesFiltradas = useMemo(() => {
    const term = busqueda.trim().toLowerCase()
    return promociones
      .filter((p) => !soloActivas || p.activa)
      .filter((p) => !term || p.nombre?.toLowerCase().includes(term) || p.descripcion?.toLowerCase().includes(term) || String(p.descuento_porcentaje).includes(term))
      .sort((a, b) => b.id - a.id)
  }, [promociones, busqueda, soloActivas])

  const abrirModal = (promo: Promocion | null = null) => {
    setFormData(
      promo
        ? {
            id: promo.id,
            nombre: promo.nombre,
            descripcion: promo.descripcion,
            descuento_porcentaje: promo.descuento_porcentaje,
            tipo: promo.tipo || 'descuento',
            activa: promo.activa,
          }
        : initialForm,
    )
    setShowModal(true)
  }

  const guardarPromocion = async () => {
    if (!formData.nombre.trim()) {
      toast.error('El nombre es obligatorio')
      return
    }
    if (!formData.descripcion.trim()) {
      toast.error('La descripción es obligatoria')
      return
    }
    const descuento = Number(formData.descuento_porcentaje)
    if (Number.isNaN(descuento) || descuento < 0 || descuento > 100) {
      toast.error('El porcentaje debe estar entre 0% y 100%')
      return
    }

    setSaving(true)
    try {
      const payload = {
        nombre: formData.nombre.trim(),
        descripcion: formData.descripcion.trim(),
        descuento_porcentaje: descuento,
        tipo: formData.tipo,
        activa: formData.activa,
      }
      if (formData.id) {
        await api.put(`${API_URL}/backoffice/promociones/${formData.id}`, payload)
      } else {
        await api.post(`${API_URL}/backoffice/promociones`, payload)
      }
      setShowModal(false)
      setFormData(initialForm)
      fetchPromociones()
    } catch (error: any) {
      toast.error('No se pudo guardar la promoción', { description: error.response?.data?.message })
    } finally {
      setSaving(false)
    }
  }

  const eliminarPromocion = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/backoffice/promociones/${deleteTarget.id}`)
      fetchPromociones()
    } catch (error: any) {
      toast.error('No se pudo eliminar la promoción', { description: error.response?.data?.message })
    }
  }

  const toggleActiva = async (promo: Promocion) => {
    try {
      await api.put(`${API_URL}/backoffice/promociones/${promo.id}`, { ...promo, activa: !promo.activa })
      fetchPromociones()
    } catch (error: any) {
      toast.error('No se pudo actualizar el estado', { description: error.response?.data?.message })
    }
  }

  return (
    <div className="space-y-4">
      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <div>
            <h3 className="text-sm font-semibold">Promociones</h3>
            <p className="text-xs text-muted-foreground">Gestioná descuentos, incrementos y estados</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="icon-sm" variant="outline" onClick={fetchPromociones} disabled={loading}>
              <RefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
            <Button size="sm" onClick={() => abrirModal()}>
              <Plus /> Nueva promoción
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative min-w-64 flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar por nombre, descripción o porcentaje" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="pl-8" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={soloActivas} onCheckedChange={setSoloActivas} /> Solo activas
            </label>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="text-center">Tipo</TableHead>
                <TableHead className="text-center">Porcentaje</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead>Creación</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    Cargando...
                  </TableCell>
                </TableRow>
              ) : promocionesFiltradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    No hay promociones para mostrar
                  </TableCell>
                </TableRow>
              ) : (
                promocionesFiltradas.map((promo) => (
                  <TableRow key={promo.id}>
                    <TableCell>{promo.id}</TableCell>
                    <TableCell className="font-medium">{promo.nombre}</TableCell>
                    <TableCell className="max-w-xs truncate text-muted-foreground">{promo.descripcion}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={promo.tipo === 'incremento' ? 'warning' : 'info'}>
                        {promo.tipo === 'incremento' ? 'Incremento' : 'Descuento'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-semibold">
                      {promo.tipo === 'incremento' ? '+' : '-'}
                      {promo.descuento_porcentaje}%
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={promo.activa ? 'success' : 'secondary'}>{promo.activa ? 'Activa' : 'Inactiva'}</Badge>
                    </TableCell>
                    <TableCell>{formatearFecha(promo.fecha_creacion)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" title={promo.activa ? 'Desactivar' : 'Activar'} onClick={() => toggleActiva(promo)}>
                          {promo.activa ? <ToggleRight /> : <ToggleLeft />}
                        </Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => abrirModal(promo)}>
                          <SquarePen />
                        </Button>
                        <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => setDeleteTarget(promo)}>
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

      <Dialog
        open={showModal}
        onOpenChange={(open) => {
          setShowModal(open)
          if (!open) setFormData(initialForm)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{formData.id ? 'Editar promoción' : 'Nueva promoción'}</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="nombre">Nombre</FieldLabel>
              <Input id="nombre" value={formData.nombre} onChange={(e) => setFormData((f) => ({ ...f, nombre: e.target.value }))} placeholder="Ej: Promo verano" />
            </Field>
            <Field>
              <FieldLabel htmlFor="descripcion">Descripción</FieldLabel>
              <Textarea id="descripcion" rows={2} value={formData.descripcion} onChange={(e) => setFormData((f) => ({ ...f, descripcion: e.target.value }))} placeholder="Beneficio o condiciones" />
            </Field>
            <Field>
              <FieldLabel htmlFor="tipo">Tipo de promoción</FieldLabel>
              <NativeSelect
                id="tipo"
                value={formData.tipo}
                onChange={(e) => setFormData((f) => ({ ...f, tipo: e.target.value as 'descuento' | 'incremento' }))}
              >
                <option value="descuento">Descuento (resta al precio)</option>
                <option value="incremento">Incremento (suma al precio)</option>
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="descuento">{formData.tipo === 'incremento' ? 'Incremento (%)' : 'Descuento (%)'}</FieldLabel>
              <div className="flex items-center gap-2">
                <Input
                  id="descuento"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={formData.descuento_porcentaje}
                  onChange={(e) => setFormData((f) => ({ ...f, descuento_porcentaje: Number(e.target.value) }))}
                />
                <span className="text-muted-foreground">%</span>
              </div>
              <FieldDescription>Entre 0 y 100. Usá 0 para una promoción sin efecto en el precio.</FieldDescription>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={formData.activa} onCheckedChange={(checked: boolean) => setFormData((f) => ({ ...f, activa: checked }))} /> Promoción activa
            </label>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={guardarPromocion} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar promoción?"
        description={deleteTarget && <>Vas a eliminar la promoción "{deleteTarget.nombre}".</>}
        variant="destructive"
        onConfirm={eliminarPromocion}
      />
    </div>
  )
}
