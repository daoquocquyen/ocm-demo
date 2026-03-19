import type { KubernetesResource } from '../types'

export type PolicyComplianceState =
  | 'compliant'
  | 'noncompliant'
  | 'pending'
  | 'unknown'

export interface PolicyClusterCompliance {
  clusterName: string
  status: PolicyComplianceState
}

interface PlacementBindingShape {
  placementRef?: { name?: string }
  subjects?: Array<{ name?: string }>
  spec?: {
    placementRef?: { name?: string }
    subjects?: Array<{ name?: string }>
  }
}

function normalizeCompliance(value: unknown): PolicyComplianceState {
  if (typeof value !== 'string') {
    return 'unknown'
  }

  const normalized = value.toLowerCase()
  if (normalized.includes('noncompliant')) {
    return 'noncompliant'
  }
  if (normalized.includes('compliant')) {
    return 'compliant'
  }
  if (normalized.includes('pending')) {
    return 'pending'
  }

  return 'unknown'
}

export function getPlacementBindingSubjects(binding: KubernetesResource) {
  const shape = binding as KubernetesResource & PlacementBindingShape
  return (shape.subjects ?? shape.spec?.subjects ?? [])
    .map((subject) => subject.name ?? '')
    .filter(Boolean)
}

export function getPlacementBindingPlacementName(binding: KubernetesResource) {
  const shape = binding as KubernetesResource & PlacementBindingShape
  return shape.placementRef?.name ?? shape.spec?.placementRef?.name ?? ''
}

export function getPlacementDecisionClusters(decision: KubernetesResource) {
  const decisions = ((decision.status?.decisions ?? []) as Array<{
    clusterName?: string
  }>)

  return decisions.map((item) => item.clusterName ?? '').filter(Boolean)
}

export function getPolicyComplianceByCluster(policy: KubernetesResource) {
  const status = (policy.status ?? {}) as {
    status?: Array<{
      clustername?: string
      clusterName?: string
      compliant?: string
      complianceState?: string
    }>
  }

  return (status.status ?? [])
    .map<PolicyClusterCompliance | undefined>((entry) => {
      const clusterName = entry.clustername ?? entry.clusterName
      if (!clusterName) {
        return undefined
      }

      return {
        clusterName,
        status: normalizeCompliance(entry.compliant ?? entry.complianceState),
      }
    })
    .filter(Boolean) as PolicyClusterCompliance[]
}

export function isRootPolicy(policy: KubernetesResource) {
  return !policy.metadata.labels?.['policy.open-cluster-management.io/root-policy']
}
