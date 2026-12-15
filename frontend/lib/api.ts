import axios from 'axios'
import { toast } from 'sonner'
import { API_URL, BASE_PATH } from './config'
import { clearAuthData, getToken } from './auth-storage'
import sessionExpiredManager from './session-expired-manager'

export const api = axios.create({
  baseURL: API_URL,
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

function handleSessionExpired() {
  clearAuthData()
  if (typeof window !== 'undefined') {
    window.location.href = `${BASE_PATH}/login`
  }
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message

    if (
      (status === 401 || status === 403) &&
      (message === 'Token no proporcionado' || message === 'Token inválido')
    ) {
      const shouldShow = sessionExpiredManager.handleExpired('Interceptor Axios')
      if (shouldShow) {
        toast.warning('Sesión expirada', {
          description: 'Tu sesión ha finalizado. Por favor, inicia sesión nuevamente.',
        })
        handleSessionExpired()
      }
    }

    return Promise.reject(error)
  },
)

export default api
