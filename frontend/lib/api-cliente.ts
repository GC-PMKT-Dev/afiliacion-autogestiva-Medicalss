// Instancia axios SEPARADA de lib/api.ts a propósito: esa instancia inyecta el
// JWT de *staff* desde localStorage y, ante un 401/403 de "token inválido",
// limpia todo el localStorage y redirige a /login (interno). Si la landing de
// cliente la compartiera, un navegador con sesión de staff abierta mezclaría
// tokens, y un cliente con OTP vencido terminaría en la pantalla de login
// interna en vez de volver a /autogestion.
import axios from 'axios'
import { API_URL, BASE_PATH } from './config'
import { clearClienteSesion, getClienteToken } from './cliente-auth-storage'
import { registrarEvento } from './analytics'

export const apiCliente = axios.create({
  baseURL: API_URL,
})

// Analítica (pestaña «Mapa de calor»): cuánto espera la persona cada respuesta.
// El endpoint va sin ids ni tokens (`clientes.polizas.:id.documentos`).
const inicioPedido = new WeakMap<object, number>()
function registrarEspera(config: { url?: string; method?: string } | undefined, status: number | undefined) {
  if (!config) return
  const inicio = inicioPedido.get(config)
  if (inicio === undefined) return
  const endpoint = (config.url ?? '')
    .replace(API_URL, '')
    .split('?')[0]
    .split('/')
    .filter(Boolean)
    .map((p) => (/^\d+$/.test(p) ? ':id' : p.length > 24 ? ':token' : p))
    .join('.')
    .replace(/[^a-z0-9_:.-]/gi, '')
    .slice(0, 90)
  registrarEvento('espera_api', {
    campo: `${(config.method ?? 'get').toLowerCase()}.${endpoint}`,
    valor: Math.round(performance.now() - inicio),
    motivo: String(status ?? 'red'),
  })
}

apiCliente.interceptors.request.use((config) => {
  const token = getClienteToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  inicioPedido.set(config, performance.now())
  return config
})

apiCliente.interceptors.response.use(
  (response) => {
    registrarEspera(response.config, response.status)
    return response
  },
  (error) => {
    registrarEspera(error.config, error.response?.status)
    const status = error.response?.status
    const code = error.response?.data?.code

    const codigosSesionInvalida = ['CLIENTE_NO_TOKEN', 'CLIENTE_INVALID_TOKEN', 'CLIENTE_DISABLED']
    if ((status === 401 || status === 403) && codigosSesionInvalida.includes(code)) {
      clearClienteSesion()
      if (typeof window !== 'undefined') {
        window.location.href = `${BASE_PATH}/autogestion/iniciar`
      }
    }

    return Promise.reject(error)
  },
)

export default apiCliente
