'use client'

import { useState } from 'react'
import { ArrowLeftRight, Globe, Loader2, Recycle, Smartphone, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EstadoBadge } from '@/components/admin/estado-badge'
import type { Prospecto, Vendedor } from './types'

export function ProspectosDialog({
  open,
  onOpenChange,
  vendedor,
  vendedores,
  prospectos,
  loading,
  onReasignar,
  showOrigen = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendedor: Vendedor | null
  vendedores: Vendedor[]
  prospectos: Prospecto[]
  loading: boolean
  onReasignar: (prospectoIds: number[], vendedorDestinoId: number) => Promise<void>
  showOrigen?: boolean
}) {
  const [selected, setSelected] = useState<number[]>([])
  const [showReasignar, setShowReasignar] = useState(false)
  const [destinoId, setDestinoId] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const allSelected = selected.length === prospectos.length && prospectos.length > 0

  const toggleAll = () => setSelected(allSelected ? [] : prospectos.map((p) => p.id))
  const toggleOne = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const handleReasignar = async () => {
    if (!destinoId || selected.length === 0) return
    setSubmitting(true)
    try {
      await onReasignar(selected, Number(destinoId))
      setSelected([])
      setDestinoId('')
      setShowReasignar(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Prospectos de {vendedor?.first_name} {vendedor?.last_name}
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Cargando prospectos...</span>
            </div>
          ) : prospectos.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
              <Users className="size-10" />
              <p className="text-sm">Este vendedor no tiene prospectos asignados.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="text-sm">
                  <strong>Total: {prospectos.length} prospectos</strong>
                  {selected.length > 0 && (
                    <span className="ml-2 text-primary">({selected.length} seleccionados)</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={toggleAll}>
                    {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
                  </Button>
                  {selected.length > 0 && (
                    <Button size="sm" onClick={() => setShowReasignar(true)}>
                      <ArrowLeftRight /> Reasignar ({selected.length})
                    </Button>
                  )}
                </div>
              </div>

              <div className="max-h-96 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                      </TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Contacto</TableHead>
                      {showOrigen && <TableHead>Origen</TableHead>}
                      <TableHead>Estado</TableHead>
                      <TableHead>Fecha asignación</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {prospectos.map((prospecto) => (
                      <TableRow key={prospecto.id}>
                        <TableCell>
                          <Checkbox
                            checked={selected.includes(prospecto.id)}
                            onCheckedChange={() => toggleOne(prospecto.id)}
                          />
                        </TableCell>
                        <TableCell className="font-medium text-primary">{prospecto.id}</TableCell>
                        <TableCell>
                          {prospecto.nombre} {prospecto.apellido}
                        </TableCell>
                        <TableCell>
                          <div>{prospecto.numero_contacto}</div>
                          <div className="text-xs text-muted-foreground">{prospecto.correo}</div>
                        </TableCell>
                        {showOrigen && (
                          <TableCell>
                            {prospecto.origen === 'Refrito - Campaña' && (
                              <Badge variant="warning">
                                <Recycle className="size-3" /> Refrito
                              </Badge>
                            )}
                            {prospecto.origen === 'Formulario Web' && (
                              <Badge variant="success">
                                <Globe className="size-3" /> Web
                              </Badge>
                            )}
                            {prospecto.origen === 'Vendedor-App' && (
                              <Badge variant="info">
                                <Smartphone className="size-3" /> App
                              </Badge>
                            )}
                            {!prospecto.origen && <span className="text-xs text-muted-foreground">—</span>}
                          </TableCell>
                        )}
                        <TableCell>
                          <EstadoBadge estado={prospecto.estado} comentario={prospecto.comentario} />
                        </TableCell>
                        <TableCell>
                          {prospecto.fecha_asignacion
                            ? new Date(prospecto.fecha_asignacion).toLocaleDateString()
                            : 'No disponible'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
            {prospectos.length > 0 && (
              <Button disabled={selected.length === 0} onClick={() => setShowReasignar(true)}>
                <ArrowLeftRight /> Reasignar seleccionados ({selected.length})
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showReasignar} onOpenChange={setShowReasignar}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reasignar prospectos</DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            Reasignar <strong>{selected.length}</strong> prospectos de{' '}
            <strong>
              {vendedor?.first_name} {vendedor?.last_name}
            </strong>{' '}
            a:
          </p>
          <NativeSelect value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
            <option value="">Seleccionar vendedor...</option>
            {vendedores
              .filter((v) => v.id !== vendedor?.id && v.is_enabled)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.first_name} {v.last_name} ({v.total_prospectos ?? 0} prospectos)
                </option>
              ))}
          </NativeSelect>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReasignar(false)}>
              Cancelar
            </Button>
            <Button disabled={!destinoId || submitting} onClick={handleReasignar}>
              <ArrowLeftRight /> {submitting ? 'Reasignando...' : 'Reasignar prospectos'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
