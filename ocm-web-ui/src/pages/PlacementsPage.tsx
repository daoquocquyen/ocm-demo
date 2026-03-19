import { Alert } from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { ResourceTableCard } from '../components/ResourceTableCard'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch, getPlacementDecisionClusters } from '../lib/format'

export function PlacementsPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const decisionMap = data.placementDecisions.reduce<Record<string, string[]>>((accumulator, decision) => {
    const placementName =
      decision.metadata.labels?.['cluster.open-cluster-management.io/placement'] ??
      decision.metadata.labels?.['cluster.open-cluster-management.io/placement-name']

    if (!placementName || !decision.metadata.namespace) {
      return accumulator
    }

    const key = `${decision.metadata.namespace}/${placementName}`
    accumulator[key] = [...(accumulator[key] ?? []), ...getPlacementDecisionClusters(decision)]
    return accumulator
  }, {})

  return (
    <div className="page-stack">
      <PageHeader
        title="Placements"
        subtitle="Track namespace-scoped cluster targeting and the resolved cluster decisions."
      />
      <ResourceTableCard
        title="Placement targeting"
        searchPlaceholder="Search placement or namespace"
        rows={data.placements}
        filterValue={(placement) => `${placement.metadata.namespace} ${placement.metadata.name}`}
        columns={['Placement', 'Namespace', 'Selected clusters', 'Detail']}
        emptyState={
          <Alert isInline variant="info" title="No placements found">
            Apply the demo placement manifests to see cluster targeting here.
          </Alert>
        }
        renderRow={(placement) => {
          const key = `${placement.metadata.namespace}/${placement.metadata.name}`
          const selectedClusters = decisionMap[key] ?? []
          return (
            <tr key={key}>
              <td>{placement.metadata.name}</td>
              <td>{placement.metadata.namespace}</td>
              <td>{selectedClusters.length > 0 ? selectedClusters.join(', ') : 'Awaiting decisions'}</td>
              <td>
                <Link
                  to={`/resource?${buildResourceSearch({
                    version: 'v1beta1',
                    group: 'cluster.open-cluster-management.io',
                    plural: 'placements',
                    kind: 'Placement',
                    namespace: placement.metadata.namespace,
                    name: placement.metadata.name,
                  })}`}
                >
                  Open YAML
                </Link>
              </td>
            </tr>
          )
        }}
      />
    </div>
  )
}
