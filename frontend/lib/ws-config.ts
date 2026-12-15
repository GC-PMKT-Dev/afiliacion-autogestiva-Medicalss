/**
 * Socket.IO no interpreta la URL que recibe como una URL completa: la parsea
 * como host + namespace. Si se le pasa WS_URL directamente (que acá incluye
 * el subpath de la unidad de negocio), el namespace queda mal armado y el
 * `path` cae en el default, que en la raíz del dominio es otro backend.
 * Por eso hay que separar origin y path: io(`${WS_ORIGIN}/admin`, { path: WS_PATH }).
 */
import { WS_URL } from './config'

const wsUrl = new URL(WS_URL)

export const WS_ORIGIN = wsUrl.origin
export const WS_PATH = `${wsUrl.pathname.replace(/\/$/, '')}/socket.io/`
