import assert from 'node:assert/strict'

import {
  buildFleetGraph,
  buildPolicyGraph,
  buildWorkloadGraph,
  type GraphSpec,
} from '../src/lib/topology'
import type { KubernetesResource, OcmSnapshot } from '../src/types'

function buildSnapshot(overrides: Partial<OcmSnapshot> = {}): OcmSnapshot {
  return {
    discovery: {
      groups: [],
    },
    namespaces: [],
    managedClusters: [
      {
        apiVersion: 'cluster.open-cluster-management.io/v1',
        kind: 'ManagedCluster',
        metadata: {
          name: 'managed-cluster-1',
          labels: {
            'cluster.open-cluster-management.io/clusterset': 'clusterset-dev',
          },
        },
      },
      {
        apiVersion: 'cluster.open-cluster-management.io/v1',
        kind: 'ManagedCluster',
        metadata: {
          name: 'managed-cluster-2',
          labels: {
            'cluster.open-cluster-management.io/clusterset': 'clusterset-prod',
          },
        },
      },
    ],
    managedClusterSets: [
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta2',
        kind: 'ManagedClusterSet',
        metadata: {
          name: 'clusterset-dev',
        },
      },
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta2',
        kind: 'ManagedClusterSet',
        metadata: {
          name: 'clusterset-prod',
        },
      },
    ],
    managedClusterSetBindings: [],
    placements: [],
    placementDecisions: [],
    policies: [],
    placementBindings: [],
    manifestWorks: [],
    gitOpsClusters: [],
    ...overrides,
  }
}

function edgeExists(graph: GraphSpec, from: string, to: string) {
  return graph.edges.some((edge) => edge.from === from && edge.to === to)
}

function nodeExists(graph: GraphSpec, nodeId: string) {
  return graph.nodes.some((node) => node.id === nodeId)
}

{
  const graph = buildFleetGraph(buildSnapshot())

  assert.equal(edgeExists(graph, 'hub', 'clusterset:clusterset-dev'), true)
  assert.equal(edgeExists(graph, 'hub', 'clusterset:clusterset-prod'), true)
  assert.equal(edgeExists(graph, 'clusterset:clusterset-dev', 'cluster:managed-cluster-1'), true)
  assert.equal(edgeExists(graph, 'clusterset:clusterset-prod', 'cluster:managed-cluster-2'), true)
}

const rootPolicy: KubernetesResource = {
  apiVersion: 'policy.open-cluster-management.io/v1',
  kind: 'Policy',
  metadata: {
    name: 'require-priorityclass',
    namespace: 'env-dev',
  },
}

const policyBinding: KubernetesResource = {
  apiVersion: 'policy.open-cluster-management.io/v1',
  kind: 'PlacementBinding',
  metadata: {
    name: 'bind-policy-to-dev-placement',
    namespace: 'env-dev',
  },
  spec: {
    placementRef: {
      name: 'dev-placement',
    },
    subjects: [
      {
        name: 'require-priorityclass',
      },
    ],
  },
}

const workloadPlacement: KubernetesResource = {
  apiVersion: 'cluster.open-cluster-management.io/v1beta1',
  kind: 'Placement',
  metadata: {
    name: 'prod-placement',
    namespace: 'env-prod',
  },
}

const policyPlacement: KubernetesResource = {
  apiVersion: 'cluster.open-cluster-management.io/v1beta1',
  kind: 'Placement',
  metadata: {
    name: 'dev-placement',
    namespace: 'env-dev',
  },
}

{
  const graph = buildPolicyGraph(buildSnapshot({
    managedClusterSetBindings: [
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta2',
        kind: 'ManagedClusterSetBinding',
        metadata: {
          name: 'clusterset-dev',
          namespace: 'env-dev',
        },
        spec: {
          clusterSet: 'clusterset-dev',
        },
      },
    ],
    placements: [policyPlacement],
    placementDecisions: [
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta1',
        kind: 'PlacementDecision',
        metadata: {
          name: 'decision-1',
          namespace: 'env-dev',
          labels: {
            'cluster.open-cluster-management.io/placement': 'dev-placement',
          },
        },
        status: {
          decisions: [
            {
              clusterName: 'managed-cluster-1',
            },
          ],
        },
      },
    ],
    policies: [rootPolicy],
    placementBindings: [policyBinding],
    manifestWorks: [
      {
        apiVersion: 'work.open-cluster-management.io/v1',
        kind: 'ManifestWork',
        metadata: {
          name: 'policy-propagated-work',
          namespace: 'managed-cluster-1',
          labels: {
            'policy.open-cluster-management.io/root-policy': 'env-dev.require-priorityclass',
          },
        },
      },
    ],
  }))

  assert.equal(edgeExists(graph, 'namespace:env-dev', 'clusterset:clusterset-dev'), true)
  assert.equal(edgeExists(graph, 'namespace:env-dev', 'binding:env-dev/bind-policy-to-dev-placement'), true)
  assert.equal(
    edgeExists(graph, 'binding:env-dev/bind-policy-to-dev-placement', 'placement:env-dev/dev-placement'),
    true,
  )
  assert.equal(
    edgeExists(graph, 'binding:env-dev/bind-policy-to-dev-placement', 'policy:env-dev/require-priorityclass'),
    true,
  )
  assert.equal(edgeExists(graph, 'placement:env-dev/dev-placement', 'cluster:managed-cluster-1'), true)
  assert.equal(nodeExists(graph, 'work:managed-cluster-1/policy-propagated-work'), false)
}

{
  const graph = buildWorkloadGraph(buildSnapshot({
    placements: [policyPlacement, workloadPlacement],
    placementDecisions: [
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta1',
        kind: 'PlacementDecision',
        metadata: {
          name: 'decision-1',
          namespace: 'env-dev',
          labels: {
            'cluster.open-cluster-management.io/placement': 'dev-placement',
          },
        },
        status: {
          decisions: [
            {
              clusterName: 'managed-cluster-1',
            },
          ],
        },
      },
      {
        apiVersion: 'cluster.open-cluster-management.io/v1beta1',
        kind: 'PlacementDecision',
        metadata: {
          name: 'decision-2',
          namespace: 'env-prod',
          labels: {
            'cluster.open-cluster-management.io/placement': 'prod-placement',
          },
        },
        status: {
          decisions: [
            {
              clusterName: 'managed-cluster-2',
            },
          ],
        },
      },
    ],
    policies: [rootPolicy],
    placementBindings: [policyBinding],
    manifestWorks: [
      {
        apiVersion: 'work.open-cluster-management.io/v1',
        kind: 'ManifestWork',
        metadata: {
          name: 'policy-propagated-work',
          namespace: 'managed-cluster-1',
          labels: {
            'policy.open-cluster-management.io/root-policy': 'env-dev.require-priorityclass',
          },
        },
      },
      {
        apiVersion: 'work.open-cluster-management.io/v1',
        kind: 'ManifestWork',
        metadata: {
          name: 'nginx-work',
          namespace: 'managed-cluster-2',
        },
      },
    ],
  }))

  assert.equal(edgeExists(graph, 'namespace:env-prod', 'placement:env-prod/prod-placement'), true)
  assert.equal(edgeExists(graph, 'placement:env-prod/prod-placement', 'cluster:managed-cluster-2'), true)
  assert.equal(edgeExists(graph, 'cluster:managed-cluster-2', 'work:managed-cluster-2/nginx-work'), true)
  assert.equal(edgeExists(graph, 'namespace:managed-cluster-2', 'work:managed-cluster-2/nginx-work'), false)
  assert.equal(nodeExists(graph, 'placement:env-dev/dev-placement'), false)
  assert.equal(nodeExists(graph, 'work:managed-cluster-1/policy-propagated-work'), false)
}

console.log('topology tests passed')
