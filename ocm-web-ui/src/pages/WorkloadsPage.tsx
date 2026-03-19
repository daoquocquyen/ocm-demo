import { Alert } from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { ResourceTableCard } from '../components/ResourceTableCard'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch } from '../lib/format'

export function WorkloadsPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Workloads"
        subtitle="ManifestWork delivery, cluster namespace fanout, and GitOps capability hints."
      />
      {data.gitOpsClusters.length === 0 ? (
        <Alert isInline variant="info" title="GitOpsCluster API not detected">
          You can still inspect ManifestWorks here. If you install the OCM GitOps add-on later, this page will automatically light up with GitOps resources as well.
        </Alert>
      ) : null}
      <ResourceTableCard
        title="ManifestWorks"
        searchPlaceholder="Search work name or cluster namespace"
        rows={data.manifestWorks}
        filterValue={(work) => `${work.metadata.namespace} ${work.metadata.name}`}
        columns={['ManifestWork', 'Target cluster namespace', 'Applied manifests', 'Detail']}
        emptyState={
          <Alert isInline variant="info" title="No manifestworks found">
            Workload delivery artifacts will appear here when OCM pushes content to managed clusters.
          </Alert>
        }
        renderRow={(work) => (
          <tr key={`${work.metadata.namespace}/${work.metadata.name}`}>
            <td>{work.metadata.name}</td>
            <td>{work.metadata.namespace}</td>
            <td>
              {Array.isArray(
                (work.spec as { workload?: { manifests?: unknown[] } } | undefined)?.workload?.manifests,
              )
                ? ((work.spec as { workload?: { manifests?: unknown[] } }).workload?.manifests ?? []).length
                : 0}
            </td>
            <td>
              <Link
                to={`/resource?${buildResourceSearch({
                  version: 'v1',
                  group: 'work.open-cluster-management.io',
                  plural: 'manifestworks',
                  kind: 'ManifestWork',
                  namespace: work.metadata.namespace,
                  name: work.metadata.name,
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
