// Evita mostrar el aviso de "sesión expirada" más de una vez cuando
// varias requests en paralelo devuelven 401 al mismo tiempo.
type Callback = (source: string) => void

class SessionExpiredManager {
  private shown = false
  private callbacks = new Map<string, Callback>()

  registerCallback(source: string, callback: Callback) {
    this.callbacks.set(source, callback)
  }

  unregisterCallback(source: string) {
    this.callbacks.delete(source)
  }

  handleExpired(source = 'unknown') {
    if (this.shown) return false
    this.shown = true
    this.callbacks.forEach((callback, cbSource) => {
      try {
        callback(cbSource)
      } catch (error) {
        console.error(`Error en callback de sesión expirada para ${cbSource}:`, error)
      }
    })
    return true
  }

  reset() {
    this.shown = false
  }
}

const sessionExpiredManager = new SessionExpiredManager()

export default sessionExpiredManager
