import type { KubernetesResource, OcmSnapshot } from '../types'
import { getClusterSetName } from './format'
import {
  getPlacementBindingPlacementName,
  getPlacementBindingSubjects,
  getPlacementDecisionClusters,
  isRootPolicy,
} from './policy'

export type GraphTone =
  | 'hub'
  | 'group'
  | 'namespace'
  | 'binding'
  | 'placement'
  | 'cluster'
  | 'policy'
  | 'work'

export interface GraphNode {
  id: string
  title: string
  kindLabel: string
  column: number
  row: number
  tone: GraphTone
}

export interface GraphEdge {
  from: string
  to: string
}

export interface GraphSpec {
  title: string
  subtitle: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  viewBox: string
  minWidth: number
  height: number
}

const MANIFEST_WORK_POLICY_REF_KEYS = [
  'policy.open-cluster-management.io/root-policy',
  'policy.open-cluster-management.io/policy',
]

function buildGraph(nodes: GraphNode[], edges: GraphEdge[], width: number, height: number): GraphSpec {
  const dedupedEdges = Array.from(
    new Map(edges.map((edge) => [`${edge.from}->${edge.to}`, edge])).values(),
  )

  return {
    title: '',
    subtitle: '',
    nodes,
    edges: dedupedEdges,
    viewBox: `0 0 ${width} ${height}`,
    minWidth: width,
    height,
  }
}

function buildPolicyReferenceAliases(rootPolicies: KubernetesResource[]) {
  return rootPolicies.reduce<Map<string, string>>((aliases, policy) => {
    const namespace = policy.metadata.namespace
    const name = policy.metadata.name
    if (!namespace || !name) {
      return aliases
    }

    const key = `${namespace}/${name}`
    aliases.set(key, key)
    aliases.set(`${namespace}.${name}`, key)
    return aliases
  }, new Map<string, string>())
}

function isPolicyRelatedManifestWork(
  work: KubernetesResource,
  policyAliases: Map<string, string>,
): boolean {
  for (const metadataKey of MANIFEST_WORK_POLICY_REF_KEYS) {
    const candidate =
      work.metadata.labels?.[metadataKey]?.trim() ??
      work.metadata.annotations?.[metadataKey]?.trim()

    if (!candidate) {
      continue
    }

    if (policyAliases.has(candidate)) {
      return true
    }
  }

  return false
}

function getPlacementKey(resource: KubernetesResource) {
  const namespace = resource.metadata.namespace
  return namespace ? `${namespace}/${resource.metadata.name}` : ''
}

function getPlacementKeyFromDecision(resource: KubernetesResource) {
  const placementName =
    resource.metadata.labels?.['cluster.open-cluster-management.io/placement'] ??
    resource.metadata.labels?.['cluster.open-cluster-management.io/placement-name']

  return placementName && resource.metadata.namespace
    ? `${resource.metadata.namespace}/${placementName}`
    : ''
}

export function buildFleetGraph(data: OcmSnapshot): GraphSpec {
  const clusterSetNodes = data.managedClusterSets.map<GraphNode>((resource, index) => ({
    id: `clusterset:${resource.metadata.name}`,
    title: resource.metadata.name,
    kindLabel: 'ClusterSet',
    column: 1,
    row: index,
    tone: 'group',
  }))

  const clusterNodes = data.managedClusters.map<GraphNode>((resource, index) => ({
    id: `cluster:${resource.metadata.name}`,
    title: resource.metadata.name,
    kindLabel: 'ManagedCluster',
    column: 2,
    row: index,
    tone: 'cluster',
  }))

  const nodes: GraphNode[] = [
    {
      id: 'hub',
      title: 'kind-hub',
      kindLabel: 'Hub',
      column: 0,
      row: 0,
      tone: 'hub',
    },
    ...clusterSetNodes,
    ...clusterNodes,
  ]

  const edges: GraphEdge[] = clusterSetNodes.map((node) => ({
    from: 'hub',
    to: node.id,
  }))

  data.managedClusters.forEach((cluster) => {
    const clusterSet = getClusterSetName(cluster)
    if (clusterSet !== 'unassigned') {
      edges.push({
        from: `clusterset:${clusterSet}`,
        to: `cluster:${cluster.metadata.name}`,
      })
    }
  })

  const graph = buildGraph(nodes, edges, 980, 560)
  graph.title = 'Fleet topology'
  graph.subtitle = 'How the hub organizes ClusterSets and assigns managed clusters.'
  return graph
}

export function buildPolicyGraph(data: OcmSnapshot): GraphSpec {
  const rootPolicies = data.policies.filter(isRootPolicy)
  const policyPlacementKeys = new Set(
    data.placementBindings.flatMap((binding) => {
      const namespace = binding.metadata.namespace
      const placementName = getPlacementBindingPlacementName(binding)
      return namespace && placementName ? [`${namespace}/${placementName}`] : []
    }),
  )

  const policyPlacements = data.placements.filter((placement) => {
    const placementKey = getPlacementKey(placement)
    return placementKey && policyPlacementKeys.has(placementKey)
  })

  const namespaces = [...new Set([
    ...data.managedClusterSetBindings.map((resource) => resource.metadata.namespace).filter(Boolean),
    ...data.placementBindings.map((resource) => resource.metadata.namespace).filter(Boolean),
    ...rootPolicies.map((resource) => resource.metadata.namespace).filter(Boolean),
  ])] as string[]

  const namespaceNodes = namespaces.map<GraphNode>((namespace, index) => ({
    id: `namespace:${namespace}`,
    title: namespace,
    kindLabel: 'Namespace',
    column: 0,
    row: index,
    tone: 'namespace',
  }))

  const clusterSetNodes = [...new Set(
    data.managedClusterSetBindings
      .map((binding) => String(binding.spec?.clusterSet ?? ''))
      .filter(Boolean),
  )].map<GraphNode>((clusterSet, index) => ({
    id: `clusterset:${clusterSet}`,
    title: clusterSet,
    kindLabel: 'Bound ClusterSet',
    column: 1,
    row: index,
    tone: 'group',
  }))

  const bindingNodes = data.placementBindings.map<GraphNode>((resource, index) => ({
    id: `binding:${resource.metadata.namespace}/${resource.metadata.name}`,
    title: resource.metadata.name,
    kindLabel: 'PlacementBinding',
    column: 2,
    row: index,
    tone: 'binding',
  }))

  const placementNodes = policyPlacements.map<GraphNode>((resource, index) => ({
    id: `placement:${resource.metadata.namespace}/${resource.metadata.name}`,
    title: `${resource.metadata.namespace}/${resource.metadata.name}`,
    kindLabel: 'Placement',
    column: 3,
    row: index,
    tone: 'placement',
  }))

  const policyNodes = rootPolicies.map<GraphNode>((resource, index) => ({
    id: `policy:${resource.metadata.namespace}/${resource.metadata.name}`,
    title: `${resource.metadata.namespace}/${resource.metadata.name}`,
    kindLabel: 'Policy',
    column: 4,
    row: index,
    tone: 'policy',
  }))

  const clusterNodes = data.managedClusters.map<GraphNode>((resource, index) => ({
    id: `cluster:${resource.metadata.name}`,
    title: resource.metadata.name,
    kindLabel: 'ManagedCluster',
    column: 5,
    row: index,
    tone: 'cluster',
  }))

  const nodes: GraphNode[] = [
    ...namespaceNodes,
    ...clusterSetNodes,
    ...bindingNodes,
    ...placementNodes,
    ...policyNodes,
    ...clusterNodes,
  ]

  const edges: GraphEdge[] = []

  data.managedClusterSetBindings.forEach((binding) => {
    const namespace = binding.metadata.namespace
    const clusterSet = String(binding.spec?.clusterSet ?? '')

    if (namespace && clusterSet) {
      edges.push({
        from: `namespace:${namespace}`,
        to: `clusterset:${clusterSet}`,
      })
    }
  })

  data.placementBindings.forEach((binding) => {
    const namespace = binding.metadata.namespace
    const bindingName = binding.metadata.name
    const placementName = getPlacementBindingPlacementName(binding)
    const subjects = getPlacementBindingSubjects(binding)

    if (!namespace || !bindingName) {
      return
    }

    edges.push({
      from: `namespace:${namespace}`,
      to: `binding:${namespace}/${bindingName}`,
    })

    if (placementName) {
      edges.push({
        from: `binding:${namespace}/${bindingName}`,
        to: `placement:${namespace}/${placementName}`,
      })
    }

    subjects.forEach((subjectName) => {
      if (
        rootPolicies.some(
          (policy) =>
            policy.metadata.namespace === namespace && policy.metadata.name === subjectName,
        )
      ) {
        edges.push({
          from: `binding:${namespace}/${bindingName}`,
          to: `policy:${namespace}/${subjectName}`,
        })
      }
    })
  })

  const boundPolicyKeys = new Set(
    data.placementBindings.flatMap((binding) => {
      const namespace = binding.metadata.namespace
      return namespace
        ? getPlacementBindingSubjects(binding).map((subjectName) => `${namespace}/${subjectName}`)
        : []
    }),
  )

  rootPolicies.forEach((policy) => {
    const policyKey = `${policy.metadata.namespace}/${policy.metadata.name}`

    if (!boundPolicyKeys.has(policyKey) && policy.metadata.namespace) {
      edges.push({
        from: `namespace:${policy.metadata.namespace}`,
        to: `policy:${policyKey}`,
      })
    }
  })

  data.placementDecisions.forEach((decision) => {
    const placementKey = getPlacementKeyFromDecision(decision)
    if (!placementKey || !policyPlacementKeys.has(placementKey)) {
      return
    }

    getPlacementDecisionClusters(decision).forEach((clusterName) => {
      edges.push({
        from: `placement:${placementKey}`,
        to: `cluster:${clusterName}`,
      })
    })
  })

  const graph = buildGraph(nodes, edges, 1520, 940)
  graph.title = 'Policy topology'
  graph.subtitle =
    'How namespaces bind ClusterSets, connect policies to placements, and target managed clusters.'
  return graph
}

export function buildWorkloadGraph(data: OcmSnapshot): GraphSpec {
  const rootPolicies = data.policies.filter(isRootPolicy)
  const policyAliases = buildPolicyReferenceAliases(rootPolicies)
  const policyPlacementKeys = new Set(
    data.placementBindings.flatMap((binding) => {
      const namespace = binding.metadata.namespace
      const placementName = getPlacementBindingPlacementName(binding)
      return namespace && placementName ? [`${namespace}/${placementName}`] : []
    }),
  )

  const workloadPlacements = data.placements.filter((placement) => {
    const placementKey = getPlacementKey(placement)
    return placementKey && !policyPlacementKeys.has(placementKey)
  })

  const visibleManifestWorks = data.manifestWorks
    .filter((work) => !isPolicyRelatedManifestWork(work, policyAliases))
    .slice(0, 10)

  const namespaces = [...new Set(
    workloadPlacements.map((placement) => placement.metadata.namespace).filter(Boolean),
  )] as string[]

  const placementKeys = new Set(workloadPlacements.map((placement) => getPlacementKey(placement)))
  const clusterNames = new Set<string>()

  data.placementDecisions.forEach((decision) => {
    const placementKey = getPlacementKeyFromDecision(decision)
    if (!placementKey || !placementKeys.has(placementKey)) {
      return
    }

    getPlacementDecisionClusters(decision).forEach((clusterName) => {
      clusterNames.add(clusterName)
    })
  })

  visibleManifestWorks.forEach((work) => {
    if (work.metadata.namespace) {
      clusterNames.add(work.metadata.namespace)
    }
  })

  const namespaceNodes = namespaces.map<GraphNode>((namespace, index) => ({
    id: `namespace:${namespace}`,
    title: namespace,
    kindLabel: 'Namespace',
    column: 0,
    row: index,
    tone: 'namespace',
  }))

  const placementNodes = workloadPlacements.map<GraphNode>((resource, index) => ({
    id: `placement:${resource.metadata.namespace}/${resource.metadata.name}`,
    title: `${resource.metadata.namespace}/${resource.metadata.name}`,
    kindLabel: 'Placement',
    column: 1,
    row: index,
    tone: 'placement',
  }))

  const clusterNodes = Array.from(clusterNames).map<GraphNode>((clusterName, index) => ({
    id: `cluster:${clusterName}`,
    title: clusterName,
    kindLabel: 'ManagedCluster',
    column: 2,
    row: index,
    tone: 'cluster',
  }))

  const workNodes = visibleManifestWorks.map<GraphNode>((resource, index) => ({
    id: `work:${resource.metadata.namespace}/${resource.metadata.name}`,
    title: resource.metadata.name,
    kindLabel: 'ManifestWork',
    column: 3,
    row: index,
    tone: 'work',
  }))

  const nodes: GraphNode[] = [...namespaceNodes, ...placementNodes, ...clusterNodes, ...workNodes]
  const edges: GraphEdge[] = []

  workloadPlacements.forEach((placement) => {
    if (!placement.metadata.namespace) {
      return
    }

    edges.push({
      from: `namespace:${placement.metadata.namespace}`,
      to: `placement:${placement.metadata.namespace}/${placement.metadata.name}`,
    })
  })

  data.placementDecisions.forEach((decision) => {
    const placementKey = getPlacementKeyFromDecision(decision)
    if (!placementKey || !placementKeys.has(placementKey)) {
      return
    }

    getPlacementDecisionClusters(decision).forEach((clusterName) => {
      edges.push({
        from: `placement:${placementKey}`,
        to: `cluster:${clusterName}`,
      })
    })
  })

  visibleManifestWorks.forEach((work) => {
    if (!work.metadata.namespace) {
      return
    }

    edges.push({
      from: `cluster:${work.metadata.namespace}`,
      to: `work:${work.metadata.namespace}/${work.metadata.name}`,
    })
  })

  const graph = buildGraph(nodes, edges, 1280, 940)
  graph.title = 'Workload topology'
  graph.subtitle =
    'How hub namespaces use placements to target clusters and deliver ManifestWorks.'
  return graph
}

export function buildGovernanceGraph(data: OcmSnapshot, _rootPolicies?: KubernetesResource[]): GraphSpec {
  return buildPolicyGraph(data)
}
