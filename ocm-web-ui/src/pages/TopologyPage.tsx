import { Alert, Button, Card, CardBody, CardHeader, Flex, FlexItem, Title } from '@patternfly/react-core'
import { useMemo, useState } from 'react'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { useOcmData } from '../hooks/useOcmData'
import {
  buildFleetGraph,
  buildPolicyGraph,
  buildWorkloadGraph,
  type GraphSpec,
  type GraphTone,
} from '../lib/topology'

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

export function TopologyPage() {
  const { data, isLoading, error } = useOcmData()
  const [activeView, setActiveView] = useState<'fleet' | 'policy' | 'workload'>('fleet')

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const fleetGraph = useMemo(() => buildFleetGraph(data), [data])
  const policyGraph = useMemo(() => buildPolicyGraph(data), [data])
  const workloadGraph = useMemo(() => buildWorkloadGraph(data), [data])

  const graph: GraphSpec =
    activeView === 'fleet'
      ? fleetGraph
      : activeView === 'policy'
        ? policyGraph
        : workloadGraph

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
        subtitle="Three focused topology views: fleet structure, policy flow, and workload delivery."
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
              variant={activeView === 'policy' ? 'primary' : 'secondary'}
              onClick={() => setActiveView('policy')}
            >
              Policy View
            </Button>
          </FlexItem>
          <FlexItem>
            <Button
              variant={activeView === 'workload' ? 'primary' : 'secondary'}
              onClick={() => setActiveView('workload')}
            >
              Workload View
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
