import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Gallery,
  Label,
  Split,
  SplitItem,
  Title,
} from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { StatusBadge } from '../components/StatusBadge'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch, getClusterSetName, getManagedClusterHealth, pluralize } from '../lib/format'

function MetricCard({ title, value, subtitle }: { title: string; value: string | number; subtitle: string }) {
  return (
    <Card className="metric-card">
      <CardBody>
        <span className="metric-label">{title}</span>
        <strong className="metric-value">{value}</strong>
        <span className="metric-subtitle">{subtitle}</span>
      </CardBody>
    </Card>
  )
}

export function OverviewPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const healthyClusters = data.managedClusters.filter(
    (cluster) => getManagedClusterHealth(cluster) === 'healthy',
  ).length
  const policyApiInstalled = data.discovery.groups.some(
    (group) => group.name === 'policy.open-cluster-management.io',
  )
  const gitOpsApiInstalled = data.discovery.groups.some(
    (group) => group.name === 'apps.open-cluster-management.io',
  )

  return (
    <div className="page-stack">
      <PageHeader
        title="Overview"
        subtitle="A single ACM-style control view for the OCM demo layers in the README."
      >
        <Label color="blue">Kubernetes {data.discovery.version ?? 'unknown'}</Label>
      </PageHeader>

      <section className="hero-grid">
        <Card className="hero-card">
          <CardHeader>
            <Title headingLevel="h3" size="xl">
              Hub posture
            </Title>
          </CardHeader>
          <CardBody>
            <p>
              The dashboard is reading live resource state from the connected hub and adapting to whatever OCM
              extensions are actually installed.
            </p>
            <DescriptionList isHorizontal columnModifier={{ default: '2Col' }}>
              <DescriptionListGroup>
                <DescriptionListTerm>Policy APIs</DescriptionListTerm>
                <DescriptionListDescription>
                  {policyApiInstalled ? (
                    <StatusBadge status="active">Installed</StatusBadge>
                  ) : (
                    <StatusBadge status="inactive">Not detected</StatusBadge>
                  )}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>GitOps APIs</DescriptionListTerm>
                <DescriptionListDescription>
                  {gitOpsApiInstalled ? (
                    <StatusBadge status="active">Installed</StatusBadge>
                  ) : (
                    <StatusBadge status="inactive">Not detected</StatusBadge>
                  )}
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
        <Gallery hasGutter minWidths={{ default: '200px' }}>
          <MetricCard title="Managed clusters" value={data.managedClusters.length} subtitle={`${healthyClusters} available`} />
          <MetricCard title="ClusterSets" value={data.managedClusterSets.length} subtitle="logical fleet segmentation" />
          <MetricCard title="Placements" value={data.placements.length} subtitle="workload and policy targeting" />
          <MetricCard title="Policies" value={data.policies.length} subtitle="governance resources detected" />
          <MetricCard title="ManifestWorks" value={data.manifestWorks.length} subtitle="workload delivery to managed clusters" />
        </Gallery>
      </section>

      <Split hasGutter className="insight-grid">
        <SplitItem isFilled>
          <Card className="resource-card">
            <CardHeader>
              <Title headingLevel="h3" size="lg">
                Cluster readiness
              </Title>
            </CardHeader>
            <CardBody>
              {data.managedClusters.length === 0 ? (
                <Alert isInline variant="info" title="No managed clusters are registered yet">
                  Follow the README cluster join steps, then refresh this page.
                </Alert>
              ) : (
                <div className="timeline-list">
                  {data.managedClusters.map((cluster) => (
                    <Link
                      key={cluster.metadata.name}
                      className="timeline-item"
                      to={`/resource?${buildResourceSearch({
                        version: 'v1',
                        group: 'cluster.open-cluster-management.io',
                        plural: 'managedclusters',
                        kind: 'ManagedCluster',
                        name: cluster.metadata.name,
                      })}`}
                    >
                      <div>
                        <strong>{cluster.metadata.name}</strong>
                        <span>{getClusterSetName(cluster)}</span>
                      </div>
                      <StatusBadge status={getManagedClusterHealth(cluster)} />
                    </Link>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </SplitItem>
        <SplitItem isFilled>
          <Card className="resource-card">
            <CardHeader>
              <Title headingLevel="h3" size="lg">
                Relationship snapshot
              </Title>
            </CardHeader>
            <CardBody>
              <div className="timeline-list">
                <div className="timeline-item static">
                  <div>
                    <strong>{pluralize(data.managedClusterSetBindings.length, 'binding')}</strong>
                    <span>namespace access into ClusterSets</span>
                  </div>
                </div>
                <div className="timeline-item static">
                  <div>
                    <strong>{pluralize(data.placementDecisions.length, 'placement decision')}</strong>
                    <span>placement results available on the hub</span>
                  </div>
                </div>
                <div className="timeline-item static">
                  <div>
                    <strong>{pluralize(data.manifestWorks.length, 'manifestwork')}</strong>
                    <span>delivery artifacts fan out to cluster namespaces</span>
                  </div>
                </div>
                <div className="timeline-item static">
                  <div>
                    <strong>{pluralize(data.namespaces.length, 'namespace')}</strong>
                    <span>hub namespaces, including workload and environment spaces</span>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </SplitItem>
      </Split>
    </div>
  )
}
