import { load } from 'js-yaml'

import type { ParsedKubeContext } from '../types'

interface RawKubeconfig {
  clusters?: Array<{
    name: string
    cluster?: {
      server?: string
    }
  }>
  users?: Array<{
    name: string
    user?: {
      token?: string
      exec?: unknown
      'client-certificate-data'?: string
      'client-key-data'?: string
    }
  }>
  contexts?: Array<{
    name: string
    context?: {
      cluster?: string
      user?: string
    }
  }>
}

export function parseKubeconfig(text: string): ParsedKubeContext[] {
  const parsed = load(text) as RawKubeconfig | undefined
  const clusters = new Map(
    (parsed?.clusters ?? []).map((entry) => [entry.name, entry.cluster]),
  )
  const users = new Map((parsed?.users ?? []).map((entry) => [entry.name, entry.user]))

  return (parsed?.contexts ?? []).map((context) => {
    const cluster = clusters.get(context.context?.cluster ?? '')
    const user = users.get(context.context?.user ?? '')
    const hasClientCertificate = Boolean(
      user?.['client-certificate-data'] && user?.['client-key-data'],
    )

    let authType: ParsedKubeContext['authType'] = 'unknown'

    if (user?.token) {
      authType = 'token'
    } else if (hasClientCertificate) {
      authType = 'clientCertificate'
    } else if (user?.exec) {
      authType = 'exec'
    }

    return {
      name: context.name,
      clusterName: context.context?.cluster ?? '',
      userName: context.context?.user ?? '',
      server: cluster?.server,
      authType,
      token: user?.token,
    }
  })
}

export function selectPreferredContext(contexts: ParsedKubeContext[]) {
  return (
    contexts.find((context) => context.name === 'kind-hub') ??
    contexts.find((context) => context.name.includes('hub')) ??
    contexts[0]
  )
}
