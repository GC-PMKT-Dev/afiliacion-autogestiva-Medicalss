'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Download, Loader2, Upload, X } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'

interface ResultadoCarga {
  resultados: {
    exitosos: { nombre: string; apellido: string; prospectoId: number; vendedorAsignado: string; esDuplicado: boolean }[]
    errores: { fila?: number; nombre?: string; errores?: string[]; error?: string }[]
  }
}

export function CargarRefritos({ onSuccess }: { onSuccess: () => void }) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [cargando, setCargando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoCarga | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
      toast.error('Archivo no válido', { description: 'Solo se permiten archivos CSV, XLSX o XLS' })
      return
    }
    setArchivo(file)
    setResultado(null)
  }

  const handleCargar = async () => {
    if (!archivo) {
      toast.warning('Seleccioná un archivo', { description: 'Por favor seleccioná un archivo CSV o XLSX' })
      return
    }

    setCargando(true)
    const formData = new FormData()
    formData.append('archivo', archivo)

    try {
      const { data } = await api.post(`${API_URL}/admin/refritos/cargar`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setResultado(data)
      setArchivo(null)

      const totalAsignados = data.resultados.exitosos.length
      const totalNuevos = data.resultados.exitosos.filter((e: any) => !e.esDuplicado).length
      const totalReasignados = data.resultados.exitosos.filter((e: any) => e.esDuplicado).length
      toast.success('Archivo cargado', {
        description: `${totalAsignados} refritos asignados (${totalNuevos} nuevos, ${totalReasignados} reasignados)`,
      })
      onSuccess()
    } catch (error: any) {
      const msg = error.response?.data?.message ?? error.message
      const faltantes = error.response?.data?.columnas_faltantes
      toast.error('Error al cargar archivo', {
        description: faltantes?.length ? `${msg} — Faltan columnas: ${faltantes.join(', ')}` : msg,
      })
    } finally {
      setCargando(false)
    }
  }

  const descargarEjemplo = async () => {
    try {
      const response = await api.get(`${API_URL}/admin/refritos/descargar-ejemplo`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.download = 'ejemplo_refritos.csv'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error('No se pudo descargar el archivo de ejemplo')
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center gap-2 text-sm font-semibold">
            <Upload className="size-4" /> Cargar archivo de refritos
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm">
              <p className="mb-2 font-medium">Requisitos del archivo:</p>
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                <li>Formato: CSV, XLSX o XLS</li>
                <li>
                  Columnas obligatorias: nombre, apellido, edad, numero_contacto, correo, localidad
                  <br />
                  La columna <strong>correo</strong> puede quedar vacía; si se completa, debe ser válida.
                </li>
                <li>Columnas opcionales: tipo_afiliacion_id (default 1), sueldo_bruto, categoria_monotributo, comentario</li>
                <li>Edad: número entre 1 y 120 años</li>
              </ul>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Seleccionar archivo</label>
              <Input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileChange} disabled={cargando} />
              <p className="mt-1 text-xs text-muted-foreground">{archivo ? `📁 ${archivo.name}` : 'Seleccioná un archivo'}</p>
            </div>

            <div className="flex gap-2">
              <Button size="lg" onClick={handleCargar} disabled={!archivo || cargando}>
                {cargando ? <Loader2 className="animate-spin" /> : <Upload />} {cargando ? 'Cargando...' : 'Cargar archivo'}
              </Button>
              <Button size="lg" variant="outline" onClick={descargarEjemplo}>
                <Download /> Descargar ejemplo
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="text-sm font-semibold">Tipos de afiliación</CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <div><strong>ID 1:</strong> Particular/Autónomo</div>
              <div><strong>ID 2:</strong> Con recibo de sueldo</div>
              <div><strong>ID 3:</strong> Monotributista</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="text-sm font-semibold">Columnas del CSV</CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div>
                <Badge variant="destructive">Obligatorio</Badge>
                <p className="mt-1 text-muted-foreground">nombre, apellido, edad, numero_contacto, correo, localidad</p>
              </div>
              <div>
                <Badge variant="warning">Opcional</Badge>
                <p className="mt-1 text-muted-foreground">tipo_afiliacion_id (default 1), sueldo_bruto, categoria_monotributo, comentario</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {resultado && (
        <Card>
          <CardHeader className="text-sm font-semibold">Resultado de la carga</CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-2xl font-bold text-emerald-600">
                  <Check className="size-5" /> {resultado.resultados.exitosos.length}
                </div>
                <p className="text-xs text-muted-foreground">Asignados a vendedor</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">{resultado.resultados.exitosos.filter((e) => !e.esDuplicado).length}</div>
                <p className="text-xs text-muted-foreground">Nuevos ingresados</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-amber-600">{resultado.resultados.exitosos.filter((e) => e.esDuplicado).length}</div>
                <p className="text-xs text-muted-foreground">Reasignados</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-2xl font-bold text-destructive">
                  <X className="size-5" /> {resultado.resultados.errores.length}
                </div>
                <p className="text-xs text-muted-foreground">Errores / omitidos</p>
              </div>
            </div>

            {resultado.resultados.exitosos.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-semibold">Refritos cargados</h4>
                <div className="space-y-1.5">
                  {resultado.resultados.exitosos.slice(0, 5).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm">
                      <div>
                        <strong>{item.nombre} {item.apellido}</strong>
                        <div className="text-xs text-muted-foreground">
                          Prospecto #{item.prospectoId} → {item.vendedorAsignado}
                        </div>
                      </div>
                      <Badge variant="success">OK</Badge>
                    </div>
                  ))}
                </div>
                {resultado.resultados.exitosos.length > 5 && (
                  <p className="mt-2 text-xs text-muted-foreground">+{resultado.resultados.exitosos.length - 5} más...</p>
                )}
              </div>
            )}

            {resultado.resultados.errores.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-semibold">Errores detectados</h4>
                <div className="space-y-1.5">
                  {resultado.resultados.errores.slice(0, 5).map((item, idx) => (
                    <div key={idx} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs">
                      <strong>Fila {item.fila}:</strong> {item.nombre ?? 'Sin nombre'}
                      <br />
                      {Array.isArray(item.errores) ? item.errores.join(', ') : item.error}
                    </div>
                  ))}
                </div>
                {resultado.resultados.errores.length > 5 && (
                  <p className="mt-2 text-xs text-muted-foreground">+{resultado.resultados.errores.length - 5} más...</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
