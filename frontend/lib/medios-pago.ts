// Medios de pago de la afiliación online. El catálogo (value + label) es fijo;
// qué medios se ofrecen y con qué descuento lo define la DB (tabla promociones)
// y llega por GET /clientes/medios-pago — ver useMediosPagoDisponibles. El
// backend tiene su espejo en backend/config/mediosPagoAutogestion.js — mantener
// los labels en sync.

import { useEffect, useState } from 'react'
import apiCliente from './api-cliente'
import { ENDPOINTS } from './config'

export interface MedioPago {
  value: string
  label: string
}

export interface MedioPagoConDescuento extends MedioPago {
  /** Fracción de descuento sobre el total (0.20 = 20%). */
  descuento: number
}

export const MEDIOS_PAGO: MedioPago[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia bancaria' },
  { value: 'debito_cbu', label: 'Débito automático en cuenta (CBU)' },
  { value: 'debito_tarjeta', label: 'Débito automático de tarjeta de crédito | Mercado Pago' },
]

/** "Débito automático en cuenta (CBU) — 35% OFF" */
export function labelConDescuento(m: MedioPagoConDescuento): string {
  return `${m.label} — ${Math.round(m.descuento * 100)}% OFF`
}

/** Medios con promo activa en la DB. `cargando` hasta que responde el backend. */
export function useMediosPagoDisponibles() {
  const [medios, setMedios] = useState<MedioPagoConDescuento[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    apiCliente
      .get<{ medios_pago: MedioPagoConDescuento[] }>(`${ENDPOINTS.CLIENTES}/medios-pago`)
      .then(({ data }) => setMedios(Array.isArray(data?.medios_pago) ? data.medios_pago : []))
      .catch(() => setMedios([]))
      .finally(() => setCargando(false))
  }, [])

  return { medios, cargando }
}
