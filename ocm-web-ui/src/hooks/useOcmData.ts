import { useQuery } from '@tanstack/react-query'

import { fetchOcmSnapshot, fetchResource } from '../lib/k8s'
import { useConnection } from './useConnection'
import type { ResourceRef } from '../types'

export function useOcmData() {
  const { activeConnection } = useConnection()

  return useQuery({
    queryKey: ['ocm-snapshot', activeConnection],
    queryFn: () => {
      if (!activeConnection) {
        throw new Error('No active connection')
      }
      return fetchOcmSnapshot(activeConnection)
    },
    enabled: Boolean(activeConnection),
    staleTime: 15_000,
    refetchInterval: 30_000,
  })
}

export function useResource(ref?: ResourceRef) {
  const { activeConnection } = useConnection()

  return useQuery({
    queryKey: ['resource', activeConnection, ref],
    queryFn: () => {
      if (!activeConnection || !ref) {
        throw new Error('Missing resource reference')
      }
      return fetchResource(activeConnection, ref)
    },
    enabled: Boolean(activeConnection && ref),
  })
}
