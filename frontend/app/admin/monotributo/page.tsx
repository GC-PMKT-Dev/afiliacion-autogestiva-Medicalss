'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ArrowUp, Info, Percent, Plus, SquarePen, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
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

interface CategoriaMonotributo {
  id: number
  letra: string
  aporte_presuntivo: string | number
}

function formatearPrecio(precio: string | number | undefined) {
  const numero = parseFloat(String(precio ?? ''))
  if (isNaN(numero)) return '0.00'
  return numero.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function MonotributoAdminPage() {
  const [categorias, setCategorias] = useState<CategoriaMonotributo[]>([])
  const [loading, setLoading] = useState(true)

  const [editar, setEditar] = useState<CategoriaMonotributo | null>(null)
  const [editLetra, setEditLetra] = useState('')
  const [editAporte, setEditAporte] = useState('')
  const [saving, setSaving] = useState(false)

  const [showAdd, setShowAdd] = useState(false)
  const [nuevaLetra, setNuevaLetra] = useState('')
  const [nuevoAporte, setNuevoAporte] = useState('')

  const [showAumento, setShowAumento] = useState(false)
  const [porcentaje, setPorcentaje] = useState('')

  const [deleteTarget, setDeleteTarget] = useState<CategoriaMonotributo | null>(null)

  const fetchCategorias = async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`${API_URL}/monotributo`)
      setCategorias(data || [])
    } catch (error: any) {
      toast.error('Error al cargar las categorías de monotributo', { description: error.response?.data?.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCategorias()
  }, [])

  const handleSaveEdit = async () => {
    if (!editar) return
    setSaving(true)
    try {
      await api.put(`${API_URL}/monotributo/${editar.id}`, { letra: editLetra, aporte_presuntivo: editAporte })
      toast.success('Categoría actualizada correctamente')
      setEditar(null)
      fetchCategorias()
    } catch (error: any) {
      toast.error('Error al actualizar la categoría', { description: error.response?.data?.message })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/monotributo/${deleteTarget.id}`)
      toast.success('Categoría eliminada correctamente')
      fetchCategorias()
    } catch (error: any) {
      toast.error('Error al eliminar la categoría', { description: error.response?.data?.message })
    }
  }

  const handleAdd = async () => {
    if (!nuevaLetra || !nuevoAporte) {
      toast.error('Por favor completá todos los campos')
      return
    }
    setSaving(true)
    try {
      await api.post(`${API_URL}/monotributo`, { letra: nuevaLetra.toUpperCase(), aporte_presuntivo: nuevoAporte })
      toast.success('Categoría agregada correctamente')
      setShowAdd(false)
      setNuevaLetra('')
      setNuevoAporte('')
      fetchCategorias()
    } catch (error: any) {
      toast.error('Error al agregar la categoría', { description: error.response?.data?.message })
    } finally {
      setSaving(false)
    }
  }

  const handleAumento = async () => {
    const num = Number(porcentaje)
    if (!porcentaje || isNaN(num) || num <= 0) {
      toast.error('Por favor ingresá un porcentaje válido')
      return
    }
    setSaving(true)
    try {
      await api.post(`${API_URL}/monotributo/aumentar`, { porcentaje: num })
      toast.success(`Aumento del ${porcentaje}% aplicado correctamente`)
      setShowAumento(false)
      setPorcentaje('')
      fetchCategorias()
    } catch (error: any) {
      toast.error('Error al aplicar el aumento', { description: error.response?.data?.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="gap-0 py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Percent className="size-4" /> Categorías de monotributo
          </h3>
          <Badge variant="info">{categorias.length} categorías</Badge>
        </CardHeader>
        <CardContent className="space-y-4 py-4">
          <div className="flex gap-2">
            <Button onClick={() => setShowAdd(true)}>
              <Plus /> Agregar categoría
            </Button>
            <Button variant="outline" onClick={() => setShowAumento(true)}>
              <ArrowUp /> Aplicar aumento
            </Button>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>Aporte presuntivo</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Cargando categorías de monotributo...
                  </TableCell>
                </TableRow>
              ) : categorias.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    No hay categorías de monotributo registradas.
                  </TableCell>
                </TableRow>
              ) : (
                categorias.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell>{cat.id}</TableCell>
                    <TableCell>
                      <Badge className="px-3 py-1 text-sm">{cat.letra}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold">${formatearPrecio(cat.aporte_presuntivo)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          title="Editar"
                          onClick={() => {
                            setEditar(cat)
                            setEditLetra(cat.letra)
                            setEditAporte(String(cat.aporte_presuntivo))
                          }}
                        >
                          <SquarePen />
                        </Button>
                        <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => setDeleteTarget(cat)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
            <span>
              <strong>Información:</strong> Las categorías de monotributo determinan el aporte presuntivo mensual que debe pagar cada afiliado según su categoría.
            </span>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!editar} onOpenChange={(open) => !open && setEditar(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar categoría de monotributo</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel>Categoría (letra)</FieldLabel>
            <Input maxLength={1} value={editLetra} onChange={(e) => setEditLetra(e.target.value.toUpperCase())} placeholder="A" />
          </Field>
          <Field>
            <FieldLabel>Aporte presuntivo</FieldLabel>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">$</span>
              <Input type="number" step="0.01" min={0} value={editAporte} onChange={(e) => setEditAporte(e.target.value)} placeholder="15391.98" />
            </div>
            <FieldDescription>Use punto (.) como separador decimal.</FieldDescription>
            {editAporte && <p className="text-xs text-sky-600">Vista previa: ${formatearPrecio(editAporte)}</p>}
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditar(null)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveEdit} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Agregar categoría de monotributo</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel>Categoría (letra) *</FieldLabel>
            <Input maxLength={1} value={nuevaLetra} onChange={(e) => setNuevaLetra(e.target.value.toUpperCase())} placeholder="L" />
            <FieldDescription>Ingresá una letra única (A-Z).</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Aporte presuntivo *</FieldLabel>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">$</span>
              <Input type="number" step="0.01" min={0} value={nuevoAporte} onChange={(e) => setNuevoAporte(e.target.value)} placeholder="56000.00" />
            </div>
            {nuevoAporte && <p className="text-xs text-sky-600">Vista previa: ${formatearPrecio(nuevoAporte)}</p>}
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving ? 'Agregando...' : 'Agregar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAumento} onOpenChange={setShowAumento}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1.5">
              <ArrowUp className="size-4 text-emerald-600" /> Aplicar aumento a todas las categorías
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
            <span>Esta acción aplicará un aumento del porcentaje especificado a todas las categorías de monotributo.</span>
          </div>
          <Field>
            <FieldLabel>Porcentaje de aumento</FieldLabel>
            <div className="flex items-center gap-2">
              <Input type="number" min={0.01} max={999.99} step={0.01} value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} placeholder="Ej: 10" />
              <span className="text-muted-foreground">%</span>
            </div>
            <FieldDescription>Ingresá el porcentaje de aumento (0.01% a 999.99%). Soporta decimales.</FieldDescription>
          </Field>
          {porcentaje && !isNaN(Number(porcentaje)) && Number(porcentaje) > 0 && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
              Vista previa: un aporte de $15.391,98 se convertirá en ${formatearPrecio(15391.98 * (1 + Number(porcentaje) / 100))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAumento(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleAumento}
              disabled={!porcentaje || isNaN(Number(porcentaje)) || Number(porcentaje) <= 0 || Number(porcentaje) > 999.99 || saving}
            >
              <ArrowUp /> {saving ? 'Aplicando...' : 'Aplicar aumento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar categoría?"
        description="Esta acción no se puede deshacer."
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  )
}
