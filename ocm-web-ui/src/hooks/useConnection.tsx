import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'

import { loadActiveConnectionId, loadSavedConnections, saveActiveConnectionId, saveConnections } from '../lib/storage'
import type { ConnectionConfig } from '../types'

interface ConnectionContextValue {
  activeConnection?: ConnectionConfig
  savedConnections: ConnectionConfig[]
  connect: (connection: ConnectionConfig) => void
  removeConnection: (id: string) => void
  disconnect: () => void
}

const ConnectionContext = createContext<ConnectionContextValue | undefined>(undefined)

export function ConnectionProvider({ children }: PropsWithChildren) {
  const [savedConnections, setSavedConnections] = useState<ConnectionConfig[]>([])
  const [activeConnectionId, setActiveConnectionId] = useState<string | undefined>()

  useEffect(() => {
    const connections = loadSavedConnections()
    const activeId = loadActiveConnectionId() ?? connections[0]?.id
    setSavedConnections(connections)
    setActiveConnectionId(activeId ?? undefined)
  }, [])

  const value = useMemo<ConnectionContextValue>(() => {
    const activeConnection = savedConnections.find(
      (connection) => connection.id === activeConnectionId,
    )

    return {
      activeConnection,
      savedConnections,
      connect(connection) {
        setSavedConnections((current) => {
          const next = [...current.filter((entry) => entry.id !== connection.id), connection]
          saveConnections(next)
          return next
        })
        setActiveConnectionId(connection.id)
        saveActiveConnectionId(connection.id)
      },
      removeConnection(id) {
        setSavedConnections((current) => {
          const next = current.filter((entry) => entry.id !== id)
          saveConnections(next)
          return next
        })
        if (activeConnectionId === id) {
          setActiveConnectionId(undefined)
          saveActiveConnectionId(undefined)
        }
      },
      disconnect() {
        setActiveConnectionId(undefined)
        saveActiveConnectionId(undefined)
      },
    }
  }, [activeConnectionId, savedConnections])

  return <ConnectionContext.Provider value={value}>{children}</ConnectionContext.Provider>
}

export function useConnection() {
  const context = useContext(ConnectionContext)
  if (!context) {
    throw new Error('useConnection must be used within a ConnectionProvider')
  }
  return context
}
