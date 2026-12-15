'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Info, Upload } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import type { Opcion, Precio } from './types'

function formatearPrecio(precio: string | number | undefined) {
  const numero = parseFloat(String(precio ?? ''))
  if (isNaN(numero)) return ''
  return numero.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function bandaVisible(categoriaEdad: string, tipoFamilia: string) {
  return tipoFamilia === 'HIJO' && categoriaEdad === '21 a 30' ? '21 a 25' : categoriaEdad
}

export function DetalleDialog({
  open,
  onOpenChange,
  precio,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  precio: Precio | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Detalle del precio</DialogTitle>
        </DialogHeader>
        {precio && (
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Plan</span>
              <Badge variant="info">{precio.plan}</Badge>
            </div>
            <div className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Categoría edad</span>
              <span>{bandaVisible(precio.categoria_edad, precio.tipo_familia)}</span>
            </div>
            <div className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Tipo familia</span>
              <span>{precio.tipo_familia}</span>
            </div>
            <div className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Precio</span>
              <span className="font-semibold">${formatearPrecio(precio.precio)}</span>
            </div>
            <div className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Año</span>
              <span>{precio.anio}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-muted-foreground">ID</span>
              <span>{precio.id}</span>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function EditarPrecioDialog({
  open,
  onOpenChange,
  precio,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  precio: Precio | null
  onSave: (id: number, precio: number) => Promise<void>
}) {
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next && precio) setValue(String(precio.precio ?? ''))
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar precio</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="precio">Precio</FieldLabel>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">$</span>
            <Input id="precio" type="number" step="0.01" min="0" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
          </div>
          <FieldDescription>Formato: use punto (.) como separador decimal. Ej: 106605.00 para $106.605,00</FieldDescription>
          {value && !isNaN(parseFloat(value)) && (
            <p className="text-xs text-sky-600">Vista previa: ${formatearPrecio(value)}</p>
          )}
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={saving || !value || isNaN(parseFloat(value)) || parseFloat(value) <= 0}
            onClick={async () => {
              if (!precio) return
              setSaving(true)
              try {
                await onSave(precio.id, parseFloat(value))
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AgregarPrecioDialog({
  open,
  onOpenChange,
  planes,
  categorias,
  tipos,
  anioDefault,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  planes: Opcion[]
  categorias: Opcion[]
  tipos: Opcion[]
  anioDefault: number
  onSave: (data: { plan_id: string; categoria_id: string; tipo_familia_id: string; precio: number; anio: number }) => Promise<void>
}) {
  const [planId, setPlanId] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [tipoId, setTipoId] = useState('')
  const [precio, setPrecio] = useState('')
  const [anio, setAnio] = useState(anioDefault)
  const [saving, setSaving] = useState(false)

  const valido = planId && categoriaId && tipoId && precio && !isNaN(parseFloat(precio)) && parseFloat(precio) > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) {
          setPlanId('')
          setCategoriaId('')
          setTipoId('')
          setPrecio('')
          setAnio(anioDefault)
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Agregar precio</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Field>
            <FieldLabel>Plan</FieldLabel>
            <NativeSelect value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">Seleccione un plan</option>
              {planes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel>Categoría edad</FieldLabel>
            <NativeSelect value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">Seleccione una categoría</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel>Tipo familia</FieldLabel>
            <NativeSelect value={tipoId} onChange={(e) => setTipoId(e.target.value)}>
              <option value="">Seleccione un tipo</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel>Precio</FieldLabel>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">$</span>
              <Input type="number" step="0.01" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="106605.00" />
            </div>
          </Field>
          <Field>
            <FieldLabel>Año</FieldLabel>
            <Input type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value))} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!valido || saving}
            onClick={async () => {
              setSaving(true)
              try {
                await onSave({ plan_id: planId, categoria_id: categoriaId, tipo_familia_id: tipoId, precio: parseFloat(precio), anio })
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? 'Agregando...' : 'Agregar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AjustePorcentualDialog({
  open,
  onOpenChange,
  tipo,
  anio,
  onApply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tipo: 'aumento' | 'descuento'
  anio: number
  onApply: (porcentaje: number) => Promise<void>
}) {
  const [porcentaje, setPorcentaje] = useState('')
  const [loading, setLoading] = useState(false)
  const isAumento = tipo === 'aumento'
  const max = isAumento ? 999.99 : 99.99
  const num = Number(porcentaje)
  const valido = porcentaje && !isNaN(num) && num > 0 && (isAumento ? num <= 999.99 : num < 100)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setPorcentaje('')
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            {isAumento ? <ArrowUp className="size-4 text-emerald-600" /> : <ArrowDown className="size-4 text-amber-600" />}
            {isAumento ? 'Aumentar todos los precios' : 'Aplicar descuento a todos los precios'}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <span>
            Esta acción aplicará un {isAumento ? 'aumento' : 'descuento'} del porcentaje especificado a todos los precios del año {anio}.
          </span>
        </div>

        <Field>
          <FieldLabel>Porcentaje de {isAumento ? 'aumento' : 'descuento'}</FieldLabel>
          <div className="flex items-center gap-2">
            <Input type="number" step="0.01" min="0.01" max={max} value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} placeholder="Ej: 10" />
            <span className="text-muted-foreground">%</span>
          </div>
        </Field>

        {valido && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
            Vista previa: un precio de $1.000 se convertirá en $
            {(1000 * (isAumento ? 1 + num / 100 : 1 - num / 100)).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!valido || loading}
            onClick={async () => {
              setLoading(true)
              try {
                await onApply(num)
              } finally {
                setLoading(false)
              }
            }}
          >
            {loading ? 'Aplicando...' : isAumento ? 'Aplicar aumento' : 'Aplicar descuento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ImportarCsvDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImport: (archivo: File) => Promise<void>
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) setArchivo(null)
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Importar precios desde CSV</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="csv">Archivo CSV</FieldLabel>
          <Input id="csv" type="file" accept=".csv" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!archivo || loading}
            onClick={async () => {
              if (!archivo) return
              setLoading(true)
              try {
                await onImport(archivo)
              } finally {
                setLoading(false)
              }
            }}
          >
            <Upload /> {loading ? 'Importando...' : 'Importar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
