import { Alert } from '@patternfly/react-core'
import { Link } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { ResourceTableCard } from '../components/ResourceTableCard'
import { StatusBadge } from '../components/StatusBadge'
import { useOcmData } from '../hooks/useOcmData'
import { buildResourceSearch } from '../lib/format'
import {
  getPlacementBindingPlacementName,
  getPlacementBindingSubjects,
  getPlacementDecisionClusters,
  getPolicyComplianceByCluster,
  isRootPolicy,
} from '../lib/policy'

export function PoliciesPage() {
  const { data, isLoading, error } = useOcmData()

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  const placementClustersMap = data.placementDecisions.reduce<Record<string, string[]>>(
    (accumulator, decision) => {
      const placementName =
        decision.metadata.labels?.['cluster.open-cluster-management.io/placement'] ??
        decision.metadata.labels?.['cluster.open-cluster-management.io/placement-name']

      if (!placementName || !decision.metadata.namespace) {
        return accumulator
      }

      accumulator[`${decision.metadata.namespace}/${placementName}`] = getPlacementDecisionClusters(decision)
      return accumulator
    },
    {},
  )

  const policyBindingMap = data.placementBindings.reduce<
    Record<string, Array<{ bindingName: string; placementName: string }>>
  >(
    (accumulator, binding) => {
      const subjects = getPlacementBindingSubjects(binding)
      const placementName = getPlacementBindingPlacementName(binding)
      const namespace = binding.metadata.namespace ?? ''
      const bindingName = binding.metadata.name

      if (!namespace || !placementName || !bindingName) {
        return accumulator
      }

      subjects.forEach((subject) => {
        const key = `${namespace}/${subject}`
        accumulator[key] = [
          ...(accumulator[key] ?? []),
          { bindingName, placementName },
        ]
      })

      return accumulator
    },
    {},
  )
  const policyApiInstalled = data.discovery.groups.some(
    (group) => group.name === 'policy.open-cluster-management.io',
  )
  const rootPolicies = data.policies.filter(isRootPolicy)

  return (
    <div className="page-stack">
      <PageHeader
        title="Policies"
        subtitle="Governance visibility with automatic capability-aware empty states if the policy framework is not installed."
      />
      <ResourceTableCard
        title="Policy posture"
        searchPlaceholder="Search policy or placement"
        rows={rootPolicies}
        filterValue={(policy) => `${policy.metadata.namespace} ${policy.metadata.name}`}
        columns={['Policy', 'Namespace', 'Remediation', 'Binding', 'Placement', 'Compliance', 'Detail']}
        emptyState={
          policyApiInstalled ? (
            <Alert isInline variant="info" title="Policy framework is installed, but no Policy resources exist yet">
              The hub now exposes policy APIs. Create or apply Policy and PlacementBinding objects and they will appear here.
            </Alert>
          ) : (
            <Alert isInline variant="info" title="Policy framework not detected">
              The current hub does not expose policy resources yet. Install the policy framework or connect to a hub where it is already enabled.
            </Alert>
          )
        }
        renderRow={(policy) => {
          const policyKey = `${policy.metadata.namespace}/${policy.metadata.name}`
          const bindings = policyBindingMap[policyKey] ?? []
          const placements = [...new Set(bindings.map((binding) => binding.placementName))]
          const targetClusters = [...new Set(
            placements.flatMap((placement) =>
              placementClustersMap[`${policy.metadata.namespace}/${placement}`] ?? [],
            ),
          )]
          const complianceByCluster = getPolicyComplianceByCluster(policy)
          const complianceMap = new Map(
            complianceByCluster.map((entry) => [entry.clusterName, entry.status]),
          )
          const complianceTargets = targetClusters.length > 0
            ? targetClusters
            : complianceByCluster.map((entry) => entry.clusterName)

          return (
            <tr key={policyKey}>
              <td>{policy.metadata.name}</td>
              <td>{policy.metadata.namespace}</td>
              <td>{String(policy.spec?.remediationAction ?? 'inform')}</td>
              <td>{bindings.map((binding) => binding.bindingName).join(', ') || 'Not bound'}</td>
              <td>{placements.join(', ') || 'Not bound'}</td>
              <td>
                {complianceTargets.length > 0 ? (
                  <div className="policy-status-list">
                    {complianceTargets.map((clusterName) => (
                      <div key={clusterName} className="policy-status-item">
                        <span>{clusterName}</span>
                        <StatusBadge
                          status={complianceMap.get(clusterName) ?? 'pending'}
                          children={
                            complianceMap.get(clusterName)
                              ? undefined
                              : 'Awaiting status'
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <StatusBadge status="unknown">No target clusters</StatusBadge>
                )}
              </td>
              <td>
                <Link
                  to={`/resource?${buildResourceSearch({
                    version: 'v1',
                    group: 'policy.open-cluster-management.io',
                    plural: 'policies',
                    kind: 'Policy',
                    namespace: policy.metadata.namespace,
                    name: policy.metadata.name,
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
