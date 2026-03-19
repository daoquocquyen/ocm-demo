import { Alert, Label } from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { ResourceTableCard } from '../components/ResourceTableCard'
import { StatusBadge } from '../components/StatusBadge'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch, formatDate, getClusterSetName, getManagedClusterHealth } from '../lib/format'

export function ClustersPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Managed Clusters"
        subtitle="Registration status, placement eligibility, and cluster grouping from the hub."
      />
      <ResourceTableCard
        title="Fleet"
        searchPlaceholder="Search cluster name or ClusterSet"
        rows={data.managedClusters}
        filterValue={(cluster) => `${cluster.metadata.name} ${getClusterSetName(cluster)}`}
        columns={['Cluster', 'ClusterSet', 'Status', 'Created', 'Labels']}
        emptyState={
          <Alert isInline variant="info" title="No managed clusters found">
            Register clusters from the README join flow, then return here.
          </Alert>
        }
        renderRow={(cluster) => (
          <tr key={cluster.metadata.name}>
            <td>
              <Link
                to={`/resource?${buildResourceSearch({
                  version: 'v1',
                  group: 'cluster.open-cluster-management.io',
                  plural: 'managedclusters',
                  kind: 'ManagedCluster',
                  name: cluster.metadata.name,
                })}`}
              >
                {cluster.metadata.name}
              </Link>
            </td>
            <td>{getClusterSetName(cluster)}</td>
            <td>
              <StatusBadge status={getManagedClusterHealth(cluster)} />
            </td>
            <td>{formatDate(cluster.metadata.creationTimestamp)}</td>
            <td>
              <div className="label-list">
                {Object.entries(cluster.metadata.labels ?? {}).slice(0, 4).map(([key, value]) => (
                  <Label key={key} isCompact color="blue">
                    {key}={value}
                  </Label>
                ))}
              </div>
            </td>
          </tr>
        )}
      />
    </div>
  )
}
