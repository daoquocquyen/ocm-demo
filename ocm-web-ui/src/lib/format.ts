import type { KubernetesResource, ResourceRef } from '../types'

export function formatDate(value?: string) {
  if (!value) {
    return 'n/a'
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function pluralize(count: number, label: string) {
  return `${count} ${label}${count === 1 ? '' : 's'}`
}

export function getAgeFromTimestamp(value?: string) {
  if (!value) {
    return 'n/a'
  }

  const created = new Date(value).getTime()
  const diff = Date.now() - created
  const minutes = Math.floor(diff / 60000)

  if (minutes < 60) {
    return `${minutes}m`
  }

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours}h`
  }

  const days = Math.floor(hours / 24)
  return `${days}d`
}

export function getClusterSetName(resource: KubernetesResource) {
  return (
    resource.metadata.labels?.['cluster.open-cluster-management.io/clusterset'] ?? 'unassigned'
  )
}

export function getConditionStatus(resource: KubernetesResource, conditionType: string) {
  const conditions = ((resource.status?.conditions ?? []) as Array<{
    type?: string
    status?: string
  }>)

  return conditions.find((condition) => condition.type === conditionType)?.status
}

export function getManagedClusterHealth(resource: KubernetesResource) {
  const available = getConditionStatus(resource, 'ManagedClusterConditionAvailable')
  if (available === 'True') {
    return 'healthy'
  }
  if (available === 'False') {
    return 'degraded'
  }
  return 'unknown'
}

export function getPlacementDecisionClusters(resource: KubernetesResource) {
  return ((resource.status?.decisions ?? []) as Array<{ clusterName?: string }>)
    .map((decision) => decision.clusterName)
    .filter(Boolean) as string[]
}

export function formatApiVersion(group: string | undefined, version: string) {
  return group ? `${group}/${version}` : version
}

export function buildResourceSearch(resource: ResourceRef) {
  const params = new URLSearchParams({
    version: resource.version,
    plural: resource.plural,
    kind: resource.kind,
    name: resource.name,
  })

  if (resource.group) {
    params.set('group', resource.group)
  }
  if (resource.namespace) {
    params.set('namespace', resource.namespace)
  }

  return params.toString()
}
