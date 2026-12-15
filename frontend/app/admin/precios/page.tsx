'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  FileDown,
  FileUp,
  Info,
  Plus,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { DetalleDialog, EditarPrecioDialog, AgregarPrecioDialog, AjustePorcentualDialog, ImportarCsvDialog } from './price-dialogs'
import type { Opcion, Precio } from './types'

function bandaVisible(categoriaEdad: string, tipoFamilia: string) {
  return tipoFamilia === 'HIJO' && categoriaEdad === '21 a 30' ? '21 a 25' : categoriaEdad
}

type OrdenCampo = 'id' | 'plan' | 'categoria' | 'tipo' | 'precio'

export default function ListaPreciosAdminPage() {
  const [precios, setPrecios] = useState<Precio[]>([])
  const [loading, setLoading] = useState(true)
  const [planesDisponibles, setPlanesDisponibles] = useState<Opcion[]>([])
  const [categoriasDisponibles, setCategoriasDisponibles] = useState<Opcion[]>([])
  const [tiposFamiliaDisponibles, setTiposFamiliaDisponibles] = useState<Opcion[]>([])

  const [busqueda, setBusqueda] = useState('')
  const [anio, setAnio] = useState(new Date().getFullYear())
  const [filtroPlan, setFiltroPlan] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState('')
  const [filtroTipoFamilia, setFiltroTipoFamilia] = useState('')
  const [ordenPor, setOrdenPor] = useState<OrdenCampo>('id')
  const [ordenDir, setOrdenDir] = useState<'asc' | 'desc'>('asc')

  const [detalle, setDetalle] = useState<Precio | null>(null)
  const [editar, setEditar] = useState<Precio | null>(null)
  const [agregarOpen, setAgregarOpen] = useState(false)
  const [aumentoOpen, setAumentoOpen] = useState(false)
  const [descuentoOpen, setDescuentoOpen] = useState(false)
  const [importarOpen, setImportarOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Precio | null>(null)

  const fetchPrecios = async () => {
    try {
      setLoading(true)
      const { data } = await api.get(`${API_URL}/admin/lista-precios?anio=${anio}`)
      setPrecios(data)
    } catch (error: any) {
      toast.error('No se pudieron cargar los precios', { description: error.response?.data?.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPrecios()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio])

  useEffect(() => {
    api.get(`${API_URL}/cotizaciones/planes`).then((r) => setPlanesDisponibles(r.data)).catch(() => {})
    api.get(`${API_URL}/cotizaciones/categorias`).then((r) => setCategoriasDisponibles(r.data)).catch(() => {})
    api.get(`${API_URL}/cotizaciones/tipos-familia`).then((r) => setTiposFamiliaDisponibles(r.data)).catch(() => {})
  }, [])

  const planes = useMemo(() => [...new Set(precios.map((p) => p.plan))], [precios])
  const categorias = useMemo(() => [...new Set(precios.map((p) => p.categoria_edad))], [precios])
  const tiposFamilia = useMemo(() => [...new Set(precios.map((p) => p.tipo_familia))], [precios])

  const preciosFiltrados = useMemo(() => {
    return precios
      .filter((row) => {
        const termino = busqueda.toLowerCase()
        return (
          (!filtroPlan || row.plan === filtroPlan) &&
          (!filtroCategoria || row.categoria_edad === filtroCategoria) &&
          (!filtroTipoFamilia || row.tipo_familia === filtroTipoFamilia) &&
          (!busqueda ||
            row.plan.toLowerCase().includes(termino) ||
            bandaVisible(row.categoria_edad, row.tipo_familia).toLowerCase().includes(termino) ||
            row.tipo_familia.toLowerCase().includes(termino) ||
            String(row.precio).includes(termino))
        )
      })
      .sort((a, b) => {
        let valorA: string | number
        let valorB: string | number
        switch (ordenPor) {
          case 'plan':
            valorA = a.plan.toLowerCase()
            valorB = b.plan.toLowerCase()
            break
          case 'categoria':
            valorA = a.categoria_edad.toLowerCase()
            valorB = b.categoria_edad.toLowerCase()
            break
          case 'tipo':
            valorA = a.tipo_familia.toLowerCase()
            valorB = b.tipo_familia.toLowerCase()
            break
          case 'precio':
            valorA = parseFloat(String(a.precio))
            valorB = parseFloat(String(b.precio))
            break
          default:
            valorA = a.id
            valorB = b.id
        }
        if (ordenDir === 'asc') return valorA > valorB ? 1 : -1
        return valorA < valorB ? 1 : -1
      })
  }, [precios, busqueda, filtroPlan, filtroCategoria, filtroTipoFamilia, ordenPor, ordenDir])

  const handleOrdenar = (campo: OrdenCampo) => {
    if (ordenPor === campo) setOrdenDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setOrdenPor(campo)
      setOrdenDir('asc')
    }
  }

  const SortIcon = ({ campo }: { campo: OrdenCampo }) =>
    ordenPor !== campo ? (
      <ArrowUpDown className="size-3 text-muted-foreground" />
    ) : ordenDir === 'asc' ? (
      <ArrowUp className="size-3 text-primary" />
    ) : (
      <ArrowDown className="size-3 text-primary" />
    )

  const handleSaveEdit = async (id: number, precio: number) => {
    try {
      await api.put(`${API_URL}/admin/lista-precios/${id}`, { precio: precio.toFixed(2) })
      toast.success('Precio actualizado correctamente')
      setEditar(null)
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al actualizar precio', { description: error.response?.data?.message })
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`${API_URL}/admin/lista-precios/${deleteTarget.id}`)
      toast.success('Precio eliminado correctamente')
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al eliminar precio', { description: error.response?.data?.message })
    }
  }

  const handleAdd = async (data: { plan_id: string; categoria_id: string; tipo_familia_id: string; precio: number; anio: number }) => {
    try {
      await api.post(`${API_URL}/admin/lista-precios`, { ...data, precio: data.precio.toFixed(2) })
      toast.success('Precio agregado correctamente')
      setAgregarOpen(false)
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al agregar precio', { description: error.response?.data?.message })
    }
  }

  const handleAumento = async (porcentaje: number) => {
    try {
      await api.put(`${API_URL}/admin/lista-precios/aumentar/todos`, { porcentaje, anio })
      toast.success(`Precios aumentados correctamente en ${porcentaje}%`)
      setAumentoOpen(false)
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al aplicar aumento', { description: error.response?.data?.message })
    }
  }

  const handleDescuento = async (porcentaje: number) => {
    try {
      await api.put(`${API_URL}/admin/lista-precios/disminuir/todos`, { porcentaje, anio })
      toast.success(`Precios disminuidos correctamente en ${porcentaje}%`)
      setDescuentoOpen(false)
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al aplicar descuento', { description: error.response?.data?.message })
    }
  }

  const handleImportar = async (archivo: File) => {
    try {
      const formData = new FormData()
      formData.append('csv_file', archivo)
      await api.post(`${API_URL}/admin/lista-precios/importar`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Archivo importado correctamente')
      setImportarOpen(false)
      fetchPrecios()
    } catch (error: any) {
      toast.error('Error al importar archivo', { description: error.response?.data?.message })
    }
  }

  const handleExportar = async () => {
    if (precios.length === 0) {
      toast.error(`No hay precios disponibles para exportar en el año ${anio}`)
      return
    }
    try {
      const response = await api.get(`${API_URL}/admin/lista-precios/exportar?anio=${anio}`, { responseType: 'blob' })
      const fecha = new Date().toISOString().split('T')[0]
      const filename = `lista_precios_${anio}_${fecha}.csv`
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`Archivo ${filename} exportado correctamente (${precios.length} registros)`)
    } catch (error: any) {
      toast.error('Error al exportar archivo', { description: error.response?.data?.message })
    }
  }

  const handleDescargarTemplate = async () => {
    try {
      const response = await api.get(`${API_URL}/admin/lista-precios/template`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'template_lista_precios.csv')
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Template CSV descargado correctamente')
    } catch (error: any) {
      toast.error('Error al descargar template', { description: error.response?.data?.message })
    }
  }

  return (
    <Tabs defaultValue="lista">
      <TabsList>
        <TabsTrigger value="lista">Lista de precios</TabsTrigger>
        <TabsTrigger value="importar">Importar/Exportar</TabsTrigger>
      </TabsList>

      <TabsContent value="lista" className="mt-4 space-y-4">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setAgregarOpen(true)}>
              <Plus /> Agregar
            </Button>
            <Button variant="outline" onClick={() => setAumentoOpen(true)}>
              <ArrowUp /> Aumentar
            </Button>
            <Button variant="outline" onClick={() => setDescuentoOpen(true)}>
              <ArrowDown /> Descuento
            </Button>
            <Input placeholder="Buscar..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="w-48" />
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Año</span>
              <Input type="number" value={anio} min={2000} max={2100} onChange={(e) => setAnio(Number(e.target.value))} className="w-24" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-wrap items-center gap-3">
            <NativeSelect value={filtroPlan} onChange={(e) => setFiltroPlan(e.target.value)} className="w-44">
              <option value="">Todos los planes</option>
              {planes.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)} className="w-44">
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={filtroTipoFamilia} onChange={(e) => setFiltroTipoFamilia(e.target.value)} className="w-44">
              <option value="">Todos los tipos</option>
              {tiposFamilia.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => {
                setFiltroPlan('')
                setFiltroCategoria('')
                setFiltroTipoFamilia('')
                setBusqueda('')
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
                  <TableHead className="cursor-pointer" onClick={() => handleOrdenar('id')}>
                    <span className="inline-flex items-center gap-1">ID <SortIcon campo="id" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleOrdenar('plan')}>
                    <span className="inline-flex items-center gap-1">Plan <SortIcon campo="plan" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleOrdenar('categoria')}>
                    <span className="inline-flex items-center gap-1">Categoría edad <SortIcon campo="categoria" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleOrdenar('tipo')}>
                    <span className="inline-flex items-center gap-1">Tipo familia <SortIcon campo="tipo" /></span>
                  </TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => handleOrdenar('precio')}>
                    <span className="inline-flex items-center gap-1">Precio <SortIcon campo="precio" /></span>
                  </TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      Cargando lista de precios...
                    </TableCell>
                  </TableRow>
                ) : preciosFiltrados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      No hay precios que coincidan con los filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  preciosFiltrados.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.id}</TableCell>
                      <TableCell>
                        <Badge variant="info">{row.plan}</Badge>
                      </TableCell>
                      <TableCell>{bandaVisible(row.categoria_edad, row.tipo_familia)}</TableCell>
                      <TableCell>{row.tipo_familia}</TableCell>
                      <TableCell className="text-right">
                        ${parseFloat(String(row.precio)).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" title="Editar" onClick={() => setEditar(row)}>
                            <SquarePen />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Eliminar" className="text-destructive" onClick={() => setDeleteTarget(row)}>
                            <Trash2 />
                          </Button>
                          <Button size="icon-sm" variant="ghost" title="Ver detalles" onClick={() => setDetalle(row)}>
                            <Eye />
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
        <p className="text-xs text-muted-foreground">
          Mostrando {preciosFiltrados.length} de {precios.length} precios
        </p>
      </TabsContent>

      <TabsContent value="importar" className="mt-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="text-sm font-semibold">
              <FileUp className="mr-1 inline size-4" /> Importar precios desde CSV
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>Sube un archivo CSV con los precios que deseas importar.</p>
              <p className="font-medium">Formato requerido:</p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                <li><code>plan_id</code> - ID del plan (número)</li>
                <li><code>categoria_id</code> - ID de la categoría (número)</li>
                <li><code>tipo_familia_id</code> - ID del tipo de familia (número)</li>
                <li><code>precio</code> - Monto (decimal)</li>
                <li><code>anio</code> - Año (número)</li>
              </ul>
              <div className="flex justify-center gap-2 pt-2">
                <Button variant="outline" onClick={handleDescargarTemplate}>
                  <FileDown /> Descargar template
                </Button>
                <Button onClick={() => setImportarOpen(true)}>
                  <FileUp /> Importar CSV
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="text-sm font-semibold">
              <FileDown className="mr-1 inline size-4" /> Exportar precios a CSV
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                Descargá todos los precios del año <strong>{anio}</strong> en formato CSV.
              </p>
              <div className="rounded-lg bg-muted/40 p-2 text-xs text-muted-foreground">
                Datos completos de precios · Info de planes y categorías · Compatible con Excel · UTF-8
              </div>
              <div className="flex justify-center pt-2">
                <Button onClick={handleExportar} disabled={loading || precios.length === 0}>
                  <Download /> Exportar CSV ({precios.length} registros)
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
          <div>
            <strong>Consejos para usar CSV:</strong>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              <li>Los archivos exportados incluyen todos los datos necesarios para reimportar</li>
              <li>Usá el template para crear nuevos registros con el formato correcto</li>
              <li>Los archivos están codificados en UTF-8 para compatibilidad con Excel</li>
              <li>Los precios se exportan con 2 decimales de precisión</li>
            </ul>
          </div>
        </div>
      </TabsContent>

      <DetalleDialog open={!!detalle} onOpenChange={(open) => !open && setDetalle(null)} precio={detalle} />
      <EditarPrecioDialog open={!!editar} onOpenChange={(open) => !open && setEditar(null)} precio={editar} onSave={handleSaveEdit} />
      <AgregarPrecioDialog
        open={agregarOpen}
        onOpenChange={setAgregarOpen}
        planes={planesDisponibles}
        categorias={categoriasDisponibles}
        tipos={tiposFamiliaDisponibles}
        anioDefault={anio}
        onSave={handleAdd}
      />
      <AjustePorcentualDialog open={aumentoOpen} onOpenChange={setAumentoOpen} tipo="aumento" anio={anio} onApply={handleAumento} />
      <AjustePorcentualDialog open={descuentoOpen} onOpenChange={setDescuentoOpen} tipo="descuento" anio={anio} onApply={handleDescuento} />
      <ImportarCsvDialog open={importarOpen} onOpenChange={setImportarOpen} onImport={handleImportar} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="¿Eliminar precio?"
        description="Esta acción no se puede deshacer."
        variant="destructive"
        onConfirm={handleDelete}
      />
    </Tabs>
  )
}
