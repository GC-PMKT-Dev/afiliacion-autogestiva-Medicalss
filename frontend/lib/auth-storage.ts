export interface AuthUser {
  id: string
  firstName: string
  lastName: string
  email: string
  role: number
  sessionId: string | null
  loginTime: string | null
}

const KEYS = {
  token: 'token',
  id: 'user_id',
  firstName: 'first_name',
  lastName: 'last_name',
  email: 'user_email',
  role: 'user_role',
  sessionId: 'sessionId',
  loginTime: 'loginTime',
} as const

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(KEYS.token)
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null
  const token = localStorage.getItem(KEYS.token)
  const id = localStorage.getItem(KEYS.id)
  const role = localStorage.getItem(KEYS.role)
  if (!token || !id || !role) return null

  return {
    id,
    firstName: localStorage.getItem(KEYS.firstName) ?? '',
    lastName: localStorage.getItem(KEYS.lastName) ?? '',
    email: localStorage.getItem(KEYS.email) ?? '',
    role: parseInt(role, 10),
    sessionId: localStorage.getItem(KEYS.sessionId),
    loginTime: localStorage.getItem(KEYS.loginTime),
  }
}

export function setAuthData(user: AuthUser, token: string) {
  localStorage.setItem(KEYS.token, token)
  localStorage.setItem(KEYS.id, user.id)
  localStorage.setItem(KEYS.firstName, user.firstName)
  localStorage.setItem(KEYS.lastName, user.lastName)
  localStorage.setItem(KEYS.email, user.email)
  localStorage.setItem(KEYS.role, String(user.role))
  if (user.sessionId) localStorage.setItem(KEYS.sessionId, user.sessionId)
  if (user.loginTime) localStorage.setItem(KEYS.loginTime, user.loginTime)
}

export function clearAuthData() {
  if (typeof window === 'undefined') return
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key))
}
