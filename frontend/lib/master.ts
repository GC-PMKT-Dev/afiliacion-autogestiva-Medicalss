'use client'

import { useAuth } from './auth-context'

// Usuarios master: los únicos que ven la pestaña «Mapa de calor» del admin.
// Esto sólo oculta el menú y la página: la API la protege el backend con su
// propia lista (MASTER_EMAILS en docker-compose).
const MASTER_EMAILS = (process.env.NEXT_PUBLIC_ANALYTICS_MASTER_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

export const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID

export function useEsMaster() {
  const { user } = useAuth()
  return !!user?.email && MASTER_EMAILS.includes(user.email.toLowerCase())
}
