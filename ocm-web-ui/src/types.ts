export type ConnectionMode = 'proxy' | 'direct'

export interface ConnectionConfig {
  id: string
  name: string
  mode: ConnectionMode
  proxyUrl?: string
  server?: string
  bearerToken?: string
}

export interface ParsedKubeContext {
  name: string
  clusterName: string
  userName: string
  server?: string
  authType: 'token' | 'clientCertificate' | 'exec' | 'unknown'
  token?: string
}

export interface KubernetesList<T = KubernetesResource> {
  items: T[]
}

export interface KubernetesMetadata {
  name: string
  namespace?: string
  labels?: Record<string, string>
  annotations?: Record<string, string>
  creationTimestamp?: string
}

export interface KubernetesResource {
  apiVersion: string
  kind: string
  metadata: KubernetesMetadata
  spec?: Record<string, unknown>
  status?: Record<string, unknown>
}

export interface ResourceRef {
  group?: string
  version: string
  plural: string
  kind: string
  name: string
  namespace?: string
}

export interface ApiDiscoveryGroup {
  name: string
  versions: string[]
  preferredVersion?: string
}

export interface ApiDiscovery {
  version?: string
  groups: ApiDiscoveryGroup[]
}

export interface OcmSnapshot {
  discovery: ApiDiscovery
  namespaces: KubernetesResource[]
  managedClusters: KubernetesResource[]
  managedClusterSets: KubernetesResource[]
  managedClusterSetBindings: KubernetesResource[]
  placements: KubernetesResource[]
  placementDecisions: KubernetesResource[]
  policies: KubernetesResource[]
  placementBindings: KubernetesResource[]
  manifestWorks: KubernetesResource[]
  gitOpsClusters: KubernetesResource[]
}
