import type {
  ApiDiscovery,
  ConnectionConfig,
  KubernetesList,
  KubernetesResource,
  OcmSnapshot,
  ResourceRef,
} from '../types'

function normalizeBaseUrl(value: string) {
  return value.endsWith('/') ? value.slice(0, -1) : value
}

function buildBaseUrl(connection: ConnectionConfig) {
  if (connection.mode === 'proxy') {
    return normalizeBaseUrl(connection.proxyUrl ?? 'http://127.0.0.1:8001')
  }

  return normalizeBaseUrl(connection.server ?? '')
}

function buildHeaders(connection: ConnectionConfig) {
  const headers = new Headers({
    Accept: 'application/json',
  })

  if (connection.mode === 'direct' && connection.bearerToken) {
    headers.set('Authorization', `Bearer ${connection.bearerToken}`)
  }

  return headers
}

async function fetchJson<T>(connection: ConnectionConfig, path: string): Promise<T> {
  const response = await fetch(`${buildBaseUrl(connection)}${path}`, {
    headers: buildHeaders(connection),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(message || `Request failed with status ${response.status}`)
  }

  return (await response.json()) as T
}

async function fetchList(
  connection: ConnectionConfig,
  path: string,
): Promise<KubernetesResource[]> {
  try {
    const response = await fetchJson<KubernetesList>(connection, path)
    return response.items ?? []
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes('404') || message.includes('NotFound')) {
      return []
    }
    throw error
  }
}

export async function testConnection(connection: ConnectionConfig) {
  return fetchJson<{ gitVersion?: string }>(connection, '/version')
}

export async function fetchDiscovery(connection: ConnectionConfig): Promise<ApiDiscovery> {
  const [version, apis] = await Promise.all([
    fetchJson<{ gitVersion?: string }>(connection, '/version').catch(
      () => ({ gitVersion: undefined }) as { gitVersion?: string },
    ),
    fetchJson<{
      groups?: Array<{
        name: string
        versions?: Array<{ groupVersion: string; version: string }>
        preferredVersion?: { version?: string }
      }>
    }>(connection, '/apis'),
  ])

  return {
    version: version.gitVersion,
    groups:
      apis.groups?.map((group) => ({
        name: group.name,
        versions: (group.versions ?? []).map((entry) => entry.version),
        preferredVersion: group.preferredVersion?.version,
      })) ?? [],
  }
}

function hasGroupVersion(discovery: ApiDiscovery, groupName: string, version: string) {
  return discovery.groups.some(
    (group) => group.name === groupName && group.versions.includes(version),
  )
}

export async function fetchOcmSnapshot(connection: ConnectionConfig): Promise<OcmSnapshot> {
  const discovery = await fetchDiscovery(connection)

  const [
    namespaces,
    managedClusters,
    managedClusterSets,
    managedClusterSetBindings,
    placements,
    placementDecisions,
    policies,
    placementBindings,
    manifestWorks,
    gitOpsClusters,
  ] = await Promise.all([
    fetchList(connection, '/api/v1/namespaces'),
    hasGroupVersion(discovery, 'cluster.open-cluster-management.io', 'v1')
      ? fetchList(connection, '/apis/cluster.open-cluster-management.io/v1/managedclusters')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'cluster.open-cluster-management.io', 'v1beta2')
      ? fetchList(connection, '/apis/cluster.open-cluster-management.io/v1beta2/managedclustersets')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'cluster.open-cluster-management.io', 'v1beta2')
      ? fetchList(
          connection,
          '/apis/cluster.open-cluster-management.io/v1beta2/managedclustersetbindings',
        )
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'cluster.open-cluster-management.io', 'v1beta1')
      ? fetchList(connection, '/apis/cluster.open-cluster-management.io/v1beta1/placements')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'cluster.open-cluster-management.io', 'v1beta1')
      ? fetchList(
          connection,
          '/apis/cluster.open-cluster-management.io/v1beta1/placementdecisions',
        )
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'policy.open-cluster-management.io', 'v1')
      ? fetchList(connection, '/apis/policy.open-cluster-management.io/v1/policies')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'policy.open-cluster-management.io', 'v1')
      ? fetchList(connection, '/apis/policy.open-cluster-management.io/v1/placementbindings')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'work.open-cluster-management.io', 'v1')
      ? fetchList(connection, '/apis/work.open-cluster-management.io/v1/manifestworks')
      : Promise.resolve([]),
    hasGroupVersion(discovery, 'apps.open-cluster-management.io', 'v1alpha1')
      ? fetchList(connection, '/apis/apps.open-cluster-management.io/v1alpha1/gitopsclusters')
      : Promise.resolve([]),
  ])

  return {
    discovery,
    namespaces,
    managedClusters,
    managedClusterSets,
    managedClusterSetBindings,
    placements,
    placementDecisions,
    policies,
    placementBindings,
    manifestWorks,
    gitOpsClusters,
  }
}

export async function fetchResource(
  connection: ConnectionConfig,
  ref: ResourceRef,
): Promise<KubernetesResource> {
  const base = ref.group ? `/apis/${ref.group}/${ref.version}` : `/api/${ref.version}`
  const path = ref.namespace
    ? `${base}/namespaces/${ref.namespace}/${ref.plural}/${ref.name}`
    : `${base}/${ref.plural}/${ref.name}`

  return fetchJson<KubernetesResource>(connection, path)
}
