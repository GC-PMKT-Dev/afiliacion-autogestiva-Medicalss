'use client'

import { useEffect, useState } from 'react'
import { BarChart3, History, Upload } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { CargarRefritos } from './cargar-refritos'
import { EstadisticasRefritosTab } from './estadisticas-refritos'
import { HistoricoRefritosTab } from './historico-refritos'
import type { EstadisticasRefritos } from './types'

export default function RefritosAdminPage() {
  const [estadisticas, setEstadisticas] = useState<EstadisticasRefritos | null>(null)
  const [refreshStats, setRefreshStats] = useState(0)

  useEffect(() => {
    api
      .get(`${API_URL}/admin/refritos/estadisticas`)
      .then((r) => setEstadisticas(r.data.estadisticas))
      .catch(() => {})
  }, [refreshStats])

  const handleRefreshStats = () => setRefreshStats((prev) => prev + 1)

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Cargá y distribuí prospectos reciclados entre vendedores. Los refritos se reasignan automáticamente cuando se marcan como "No contesta".
      </p>

      {estadisticas && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="text-center">
              <div className="text-xs text-muted-foreground">Total refritos</div>
              <div className="text-2xl font-bold text-primary">{estadisticas.total_refritos}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <div className="text-xs text-muted-foreground">Pendientes</div>
              <div className="text-2xl font-bold text-amber-600">{estadisticas.pendientes}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <div className="text-xs text-muted-foreground">Contactados</div>
              <div className="text-2xl font-bold text-sky-600">{estadisticas.contactados}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="text-center">
              <div className="text-xs text-muted-foreground">Ventas</div>
              <div className="text-2xl font-bold text-emerald-600">{estadisticas.ventas}</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="cargar">
        <TabsList>
          <TabsTrigger value="cargar">
            <Upload className="size-4" /> Cargar archivo
          </TabsTrigger>
          <TabsTrigger value="estadisticas">
            <BarChart3 className="size-4" /> Estadísticas
          </TabsTrigger>
          <TabsTrigger value="historico">
            <History className="size-4" /> Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cargar" className="mt-4">
          <CargarRefritos onSuccess={handleRefreshStats} />
        </TabsContent>
        <TabsContent value="estadisticas" className="mt-4">
          <EstadisticasRefritosTab refreshTrigger={refreshStats} />
        </TabsContent>
        <TabsContent value="historico" className="mt-4">
          <HistoricoRefritosTab refreshTrigger={refreshStats} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
