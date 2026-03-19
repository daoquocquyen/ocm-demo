import { Alert, Label } from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { ResourceTableCard } from '../components/ResourceTableCard'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch, getClusterSetName } from '../lib/format'

export function ClusterSetsPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const clusterCounts = data.managedClusters.reduce<Record<string, number>>((accumulator, cluster) => {
    const clusterSet = getClusterSetName(cluster)
    accumulator[clusterSet] = (accumulator[clusterSet] ?? 0) + 1
    return accumulator
  }, {})

  const boundNamespaces = data.managedClusterSetBindings.reduce<Record<string, string[]>>(
    (accumulator, binding) => {
      const clusterSet = String(binding.spec?.clusterSet ?? '')
      if (!clusterSet) {
        return accumulator
      }
      accumulator[clusterSet] = [...(accumulator[clusterSet] ?? []), binding.metadata.namespace ?? 'default']
      return accumulator
    },
    {},
  )

  return (
    <div className="page-stack">
      <PageHeader
        title="ClusterSets"
        subtitle="See fleet segmentation, namespace access boundaries, and where clusters are assigned."
      />
      <ResourceTableCard
        title="ClusterSet inventory"
        searchPlaceholder="Search ClusterSet or namespace binding"
        rows={data.managedClusterSets}
        filterValue={(resource) =>
          `${resource.metadata.name} ${(boundNamespaces[resource.metadata.name] ?? []).join(' ')}`
        }
        columns={['ClusterSet', 'Clusters', 'Bound namespaces', 'Details']}
        emptyState={
          <Alert isInline variant="info" title="No ClusterSets created yet">
            Create ClusterSets from the README flow to organize clusters by environment.
          </Alert>
        }
        renderRow={(resource) => (
          <tr key={resource.metadata.name}>
            <td>{resource.metadata.name}</td>
            <td>{clusterCounts[resource.metadata.name] ?? 0}</td>
            <td>
              <div className="label-list">
                {(boundNamespaces[resource.metadata.name] ?? []).map((namespace) => (
                  <Label key={namespace} isCompact color="yellow">
                    {namespace}
                  </Label>
                ))}
              </div>
            </td>
            <td>
              <Link
                to={`/resource?${buildResourceSearch({
                  version: 'v1beta2',
                  group: 'cluster.open-cluster-management.io',
                  plural: 'managedclustersets',
                  kind: 'ManagedClusterSet',
                  name: resource.metadata.name,
                })}`}
              >
                Open YAML
              </Link>
            </td>
          </tr>
        )}
      />
    </div>
  )
}
