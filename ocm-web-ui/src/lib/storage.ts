import type { ConnectionConfig } from '../types'

const CONNECTIONS_KEY = 'ocm-web-ui.connections'
const ACTIVE_CONNECTION_KEY = 'ocm-web-ui.active-connection'

export function loadSavedConnections(): ConnectionConfig[] {
  const raw = window.localStorage.getItem(CONNECTIONS_KEY)
  if (!raw) {
    return []
  }

  try {
    return JSON.parse(raw) as ConnectionConfig[]
  } catch {
    return []
  }
}

export function saveConnections(connections: ConnectionConfig[]) {
  window.localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(connections))
}

export function loadActiveConnectionId() {
  return window.localStorage.getItem(ACTIVE_CONNECTION_KEY)
}

export function saveActiveConnectionId(id?: string) {
  if (!id) {
    window.localStorage.removeItem(ACTIVE_CONNECTION_KEY)
    return
  }

  window.localStorage.setItem(ACTIVE_CONNECTION_KEY, id)
}
