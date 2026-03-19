import { Alert, Button, Card, CardBody, CardHeader, Flex, FlexItem, Title } from '@patternfly/react-core'
import { useMemo, useState } from 'react'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { useOcmData } from '../hooks/useOcmData'
import { getClusterSetName } from '../lib/format'
import {
  getPlacementBindingPlacementName,
  getPlacementBindingSubjects,
  getPlacementDecisionClusters,
  isRootPolicy,
} from '../lib/policy'

type GraphTone =
  | 'hub'
  | 'group'
  | 'namespace'
  | 'binding'
  | 'placement'
  | 'cluster'
  | 'policy'
  | 'work'

interface GraphNode {
  id: string
  title: string
  kindLabel: string
  column: number
  row: number
  tone: GraphTone
}

interface GraphEdge {
  from: string
  to: string
}

interface GraphSpec {
  title: string
  subtitle: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  viewBox: string
  minWidth: number
  height: number
}

const NODE_WIDTH = 220
const NODE_HEIGHT = 88

function wrapNodeText(text: string, maxLineLength = 24, maxLines = 3) {
  const normalized = text.replaceAll('/', '/ ').replaceAll('.', '. ')
  const words = normalized.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= maxLineLength) {
      current = candidate
      return
    }

    if (current) {
      lines.push(current)
      current = word
      return
    }

    lines.push(word.slice(0, maxLineLength))
    current = word.slice(maxLineLength)
  })

  if (current) {
    lines.push(current)
  }

  const trimmed = lines.slice(0, maxLines)
  if (lines.length > maxLines) {
    trimmed[maxLines - 1] = `${trimmed[maxLines - 1].slice(0, Math.max(0, maxLineLength - 1))}…`
  }

  return trimmed.map((line) => line.replaceAll('/ ', '/').replaceAll('. ', '.'))
}

const legendItems: Array<{ tone: GraphTone; label: string }> = [
  { tone: 'hub', label: 'Hub' },
  { tone: 'group', label: 'ClusterSet' },
  { tone: 'namespace', label: 'Namespace' },
  { tone: 'binding', label: 'PlacementBinding' },
  { tone: 'placement', label: 'Placement' },
  { tone: 'policy', label: 'Policy' },
  { tone: 'cluster', label: 'ManagedCluster' },
  { tone: 'work', label: 'ManifestWork' },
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

export function TopologyPage() {
  const { data, isLoading, error } = useOcmData()
  const [activeView, setActiveView] = useState<'fleet' | 'governance'>('fleet')

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const rootPolicies = data.policies.filter(isRootPolicy)

  const fleetGraph = useMemo(() => {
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

    const edges: GraphEdge[] = []

    clusterSetNodes.forEach((node) => {
      edges.push({ from: 'hub', to: node.id })
    })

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
  }, [data.managedClusterSets, data.managedClusters])

  const governanceGraph = useMemo(() => {
    const namespaces = [...new Set([
      ...data.managedClusterSetBindings.map((resource) => resource.metadata.namespace).filter(Boolean),
      ...data.placements.map((resource) => resource.metadata.namespace).filter(Boolean),
      ...data.placementBindings.map((resource) => resource.metadata.namespace).filter(Boolean),
      ...rootPolicies.map((resource) => resource.metadata.namespace).filter(Boolean),
      ...data.manifestWorks.map((resource) => resource.metadata.namespace).filter(Boolean),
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

    const placementNodes = data.placements.map<GraphNode>((resource, index) => ({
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

    const workNodes = data.manifestWorks.slice(0, 10).map<GraphNode>((resource, index) => ({
      id: `work:${resource.metadata.namespace}/${resource.metadata.name}`,
      title: resource.metadata.name,
      kindLabel: 'ManifestWork',
      column: 6,
      row: index,
      tone: 'work',
    }))

    const nodes: GraphNode[] = [
      ...namespaceNodes,
      ...clusterSetNodes,
      ...bindingNodes,
      ...placementNodes,
      ...policyNodes,
      ...clusterNodes,
      ...workNodes,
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

    const boundPlacementKeys = new Set(
      data.placementBindings.flatMap((binding) => {
        const namespace = binding.metadata.namespace
        const placementName = getPlacementBindingPlacementName(binding)
        return namespace && placementName ? [`${namespace}/${placementName}`] : []
      }),
    )

    data.placements.forEach((placement) => {
      const placementKey = `${placement.metadata.namespace}/${placement.metadata.name}`

      if (!boundPlacementKeys.has(placementKey) && placement.metadata.namespace) {
        edges.push({
          from: `namespace:${placement.metadata.namespace}`,
          to: `placement:${placementKey}`,
        })
      }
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
      const placementName =
        decision.metadata.labels?.['cluster.open-cluster-management.io/placement'] ??
        decision.metadata.labels?.['cluster.open-cluster-management.io/placement-name']

      if (!placementName || !decision.metadata.namespace) {
        return
      }

      getPlacementDecisionClusters(decision).forEach((clusterName) => {
        edges.push({
          from: `placement:${decision.metadata.namespace}/${placementName}`,
          to: `cluster:${clusterName}`,
        })
      })
    })

    data.manifestWorks.slice(0, 10).forEach((work) => {
      edges.push({
        from: `cluster:${work.metadata.namespace}`,
        to: `work:${work.metadata.namespace}/${work.metadata.name}`,
      })
    })

    const graph = buildGraph(nodes, edges, 1760, 940)
    graph.title = 'Governance topology'
    graph.subtitle =
      'How namespaces bind ClusterSets, attach policy/placement bindings, and reach target clusters.'
    return graph
  }, [
    data.managedClusterSetBindings,
    data.placements,
    data.placementBindings,
    data.managedClusters,
    data.manifestWorks,
    rootPolicies,
  ])

  const graph = activeView === 'fleet' ? fleetGraph : governanceGraph
  const positionMap = new Map(
    graph.nodes.map((node) => {
      const x = 80 + node.column * 240
      const y = 80 + node.row * 96
      return [node.id, { x, y }]
    }),
  )

  return (
    <div className="page-stack">
      <PageHeader
        title="Topology"
        subtitle="Two focused topology views: fleet structure and governance flow."
      >
        <Flex gap={{ default: 'gapSm' }}>
          <FlexItem>
            <Button
              variant={activeView === 'fleet' ? 'primary' : 'secondary'}
              onClick={() => setActiveView('fleet')}
            >
              Fleet View
            </Button>
          </FlexItem>
          <FlexItem>
            <Button
              variant={activeView === 'governance' ? 'primary' : 'secondary'}
              onClick={() => setActiveView('governance')}
            >
              Governance View
            </Button>
          </FlexItem>
        </Flex>
      </PageHeader>
      {graph.nodes.length === 0 ? (
        <Alert isInline variant="info" title="No topology data yet">
          As you progress through the README demo, the topology views will fill in automatically.
        </Alert>
      ) : null}
      <Card className="resource-card">
        <CardHeader>
          <Flex
            justifyContent={{ default: 'justifyContentSpaceBetween' }}
            alignItems={{ default: 'alignItemsFlexStart' }}
            gap={{ default: 'gapMd' }}
            width="100%"
            flexWrap={{ default: 'wrap' }}
          >
            <FlexItem>
              <Title headingLevel="h3" size="lg">
                {graph.title}
              </Title>
              <p className="page-subtitle">{graph.subtitle}</p>
            </FlexItem>
            <FlexItem>
              <div className="topology-legend">
                {legendItems
                  .filter((item) => graph.nodes.some((node) => node.tone === item.tone))
                  .map((item) => (
                    <div key={item.label} className="topology-legend-item">
                      <span className={`topology-swatch topology-${item.tone}`}></span>
                      <span>{item.label}</span>
                    </div>
                  ))}
              </div>
            </FlexItem>
          </Flex>
        </CardHeader>
        <CardBody>
          <div className="topology-scroll">
            <svg
              className="topology-canvas"
              viewBox={graph.viewBox}
              style={{ minWidth: `${graph.minWidth}px`, height: `${graph.height}px` }}
              role="img"
              aria-label={`${graph.title} graph`}
            >
              {graph.edges.map((edge, index) => {
                const from = positionMap.get(edge.from)
                const to = positionMap.get(edge.to)
                if (!from || !to) {
                  return null
                }

                return (
                  <path
                    key={`${edge.from}-${edge.to}-${index}`}
                    d={`M ${from.x + NODE_WIDTH} ${from.y + NODE_HEIGHT / 2} C ${from.x + NODE_WIDTH + 45} ${from.y + NODE_HEIGHT / 2}, ${to.x - 45} ${to.y + NODE_HEIGHT / 2}, ${to.x} ${to.y + NODE_HEIGHT / 2}`}
                    className="topology-edge"
                  />
                )
              })}
              {graph.nodes.map((node) => {
                const point = positionMap.get(node.id)
                if (!point) {
                  return null
                }

                const titleLines = wrapNodeText(node.title)

                return (
                  <g key={node.id} transform={`translate(${point.x}, ${point.y})`}>
                    <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="18" className={`topology-node topology-${node.tone}`} />
                    <text x={NODE_WIDTH / 2} y="22" textAnchor="middle" className="topology-node-kind">
                      {node.kindLabel}
                    </text>
                    <text x={NODE_WIDTH / 2} y="42" textAnchor="middle" className="topology-node-title">
                      {titleLines.map((line, index) => (
                        <tspan
                          key={`${node.id}-${line}-${index}`}
                          x={NODE_WIDTH / 2}
                          dy={index === 0 ? 0 : 16}
                        >
                          {line}
                        </tspan>
                      ))}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
