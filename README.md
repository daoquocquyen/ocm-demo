# 🚀 OCM Demo: Multi-Cluster Control, Policy, and GitOps

---

# 🎯 1. Introduction

This demo introduces **Open Cluster Management (OCM)** through three progressive layers:

1. **OCM Core** – Multi-cluster control plane
2. **OCM Policy Framework** – Governance & compliance
3. **OCM + Argo CD** – GitOps-based cluster configuration

---

## 🧠 Learning Objectives

By the end of this demo, you will understand:

* How clusters register and are managed centrally
* How OCM selects clusters using Placement
* How policies enforce compliance across clusters
* How GitOps delivers cluster-level configuration

---

# 🧩 2. High-Level Architecture

This diagram shows the main components and communication paths.

```mermaid
graph TB
    subgraph HUB["Hub Cluster"]
        OCM["OCM Control Plane"]
        POLICY["Policy Framework"]
        ARGO["Argo CD"]
    end

    subgraph MANAGED["Managed Cluster"]
        KLUSTERLET["OCM Agent (Klusterlet)"]
        ARGOAGENT["Argo CD Agent"]
        RES["Cluster Resources"]
    end

    GIT["Git Repository"]

    GIT --> ARGO
    OCM <--> KLUSTERLET
    POLICY --> OCM
    ARGO --> ARGOAGENT
    KLUSTERLET --> RES
    ARGOAGENT --> RES
```

---

# ⚙️ 3. Prerequisites

## System

* WSL2 Ubuntu 24.04
* 8 GB RAM
* Kubernetes 1.34+ (kind/kubectl)
* OCM v1.2.0
* All tools below must match these versions for compatibility

---

## Install tools

```bash
sudo apt update
sudo apt install -y curl wget git docker.io
sudo usermod -aG docker $USER
newgrp docker
```

---

### kubectl (v1.35.2)

```bash
curl -LO https://dl.k8s.io/release/v1.35.2/bin/linux/amd64/kubectl
chmod +x kubectl && sudo mv kubectl /usr/local/bin/
```

---

### kind (v0.21.0)

```bash
curl -Lo ./kind https://kind.sigs.k8s.io/dl/v0.21.0/kind-linux-amd64
chmod +x kind && sudo mv kind /usr/local/bin/
```

---

### clusteradm (v1.2.0)

```bash
curl -L https://raw.githubusercontent.com/open-cluster-management-io/clusteradm/main/install.sh | bash
# After install, verify version:
clusteradm version # Should show v1.2.0
```

---

# 🏗️ 4. Cluster Setup
## Create clusters

```bash
# Create the hub cluster (OCM control plane)
kind create cluster --name hub

# Create the managed cluster 1 (to be registered to hub)
kind create cluster --name managed-cluster-1

# Create the managed cluster 2 (to be registered to hub)
kind create cluster --name managed-cluster-2

# After creation, Kind sets up kubeconfig contexts:
#   kind-hub for the hub cluster
#   kind-managed-cluster-1 for the managed cluster 1
#   kind-managed-cluster-2 for the managed cluster 2
```

---

## Initialize hub

```bash
# On the hub cluster, run this command to set up the OCM control plane.
#
# What this command does:
# - Deploys OCM core components (pods, CRDs, controllers) to the hub cluster.
# - Enables multi-cluster management, policy, and placement features.
# - Generates a join token and hub API server address for managed clusters to connect.
# - By default, deploys multiple cluster-manager pods for high availability (can be scaled down for demo).
clusteradm --context kind-hub init --wait

# Optional: Reduce cluster-manager replicas for demo environments
# kubectl --context kind-hub -n open-cluster-management scale deployment cluster-manager --replicas=1
```

---

# 🧩 5. Use Case 1 — Cluster Registration

## 📘 What it does

Registers managed clusters to the OCM hub.

---

## 🔄 Flow

```mermaid
sequenceDiagram
    participant MC as Managed Cluster
    participant HUB as Hub Cluster

    MC->>HUB: Join request
    HUB->>HUB: Create CSR
    Admin->>HUB: Approve CSR
    HUB->>MC: Certificate issued
    MC->>HUB: Heartbeat
    HUB->>HUB: Cluster Available
```

---

## 🧪 Demo Steps

### Join managed cluster
```bash
# On the managed cluster, run this command to register it with the hub.
# Use the token and hub-api-server from the hub initialization step.
#
# What this command does:
# - Installs the OCM klusterlet agent on the managed cluster.
# - Connects the managed cluster to the hub using the provided token and API server address.
# - Initiates a join request, which creates a Certificate Signing Request (CSR) on the hub.
# - The managed cluster will appear as 'Pending' until the hub admin approves the CSR.
clusteradm --context kind-managed-cluster-1 \
  join \
  --cluster-name managed-cluster-1 \
  --force-internal-endpoint-lookup \
  --hub-token <token> \
  --hub-apiserver <hub-api-server>

# Run the same command on the second managed cluster, replacing the context and cluster name accordingly.
clusteradm --context kind-managed-cluster-2 \
  join \
  --cluster-name managed-cluster-2 \
  --force-internal-endpoint-lookup \
  --hub-token <token> \
  --hub-apiserver <hub-api-server>

# After running the join command, you can check the hub cluster for the new managed clusters registration, which should be in a 'Pending' state until the CSR is approved.
clusteradm --context kind-hub get clusters
```

### Approve CSR
```bash
# On the hub cluster, approve the Certificate Signing Request (CSR) for the managed clusters.
clusteradm --context kind-hub accept --clusters managed-cluster-1 --wait
clusteradm --context kind-hub accept --clusters managed-cluster-2 --wait
```

### Verify registration
```bash
# After approving the CSR, the managed clusters should transition to 'Available' status on the hub.
clusteradm --context kind-hub get clusters
```
or

```bash
kubectl --context kind-hub get managedclusters
kubectl --context kind-hub describe managedcluster managed-cluster-1
kubectl --context kind-hub describe managedcluster managed-cluster-2
```

# ⚖️ 6. Use Case 2 — ClusterSet, Namespace, Placement

## 📘 What it does

This use case demonstrates how OCM organizes clusters into logical groups (ClusterSets), controls access via Namespaces, and selects clusters for workloads using Placement.

**ClusterSet**: A logical grouping of managed clusters, used to organize clusters by environment (e.g., dev, prod) or purpose.

**Namespace**: An access control boundary in Kubernetes, representing a team, environment, or application. Namespaces are bound to ClusterSets to control which clusters they can access.
Namespaces are also the place where you configure the work (such as policies or GitOps resources) to be synchronized to managed clusters.

**Placement**: A resource that selects clusters from a ClusterSet based on criteria, determining where workloads or policies are applied.

The workflow:
- ClusterSets are created to group clusters.
- Namespaces are created and bound to ClusterSets for access control.
- Placement selects clusters from the ClusterSet for workload or policy targeting.

---

## 🔄 Flow

```mermaid
sequenceDiagram
    participant NS as Namespace
    participant CS as ClusterSet
    participant PL as Placement
    participant MC as Managed Cluster

    NS->>CS: Bind access
    PL->>CS: Select clusters
    CS->>MC: Provide clusters
```

---

## 🧪 Demo Steps

### Create ClusterSets

```bash
# Create clusterset for dev clusters
clusteradm --context kind-hub create clusterset clusterset-dev

# Create clusterset for prod clusters
clusteradm --context kind-hub create clusterset clusterset-prod

# Verify ClusterSets
clusteradm --context kind-hub get clustersets
```

---

### Assign clusters

```bash
# Assign managed-cluster-1 to dev clusterset
clusteradm --context kind-hub clusterset set clusterset-dev --clusters managed-cluster-1


# Assign managed-cluster-2 to prod clusterset
clusteradm --context kind-hub clusterset set clusterset-prod --clusters managed-cluster-2

# Verify ClusterSets
clusteradm --context kind-hub get clustersets
```

---

### Create namespaces

```bash
# Create namespace representing dev environment
kubectl --context kind-hub create namespace env-dev

# Create namespace representing prod environment
kubectl --context kind-hub create namespace env-prod
```

---
## 🔹 Bind ClusterSets

```bash
# Allow env-dev namespace to access clusterset-dev
clusteradm --context kind-hub clusterset bind clusterset-dev --namespace env-dev

# Allow env-prod namespace to access clusterset-prod
clusteradm --context kind-hub clusterset bind clusterset-prod --namespace env-prod

# Show the binding result
clusteradm --context kind-hub get clustersets
```

---

## 🔹 Placement
Placement can select clusters using labels, ClusterSet membership, or other filters to match specific criteria.

``` bash
# Create Placement for dev namespace
clusteradm --context kind-hub --namespace env-dev create placement dev-placement --count 1

# Create Placement for prod namespace
clusteradm --context kind-hub --namespace env-prod create placement prod-placement --count 1

# Show created placements
clusteradm --context kind-hub get placements

or

kubectl --context kind-hub get placements --all-namespaces
```

---

# 🛡️ 7. Use Case 3 — Policy

## 📘 What it does

Enforces compliance rules across clusters. Policies require Placement to determine which clusters they are applied to. Placement selects the target clusters, and Policy resources are enforced on those clusters via PlacementBinding.

In this demo, we will create a policy that requires a specific PriorityClass to exist on the managed clusters. The policy will be defined on the hub cluster, and through Placement and PlacementBinding, it will be propagated and enforced on the selected managed clusters.

**Internal Flow:**
1. The Policy resource is created on the hub cluster, defining the compliance rule (e.g., required PriorityClass).
2. Placement determines which managed clusters should receive the policy, based on selection criteria.
3. PlacementBinding links the Policy to the Placement, binding the policy to the selected clusters.
4. The OCM policy controller on the hub propagates the Policy resource to each selected managed cluster.
5. On each managed cluster, the policy agent evaluates the policy and enforces the desired state (e.g., creates the PriorityClass if missing).
6. Compliance status is reported back to the hub, allowing centralized monitoring and remediation.

---
## 🔄 Flow

```mermaid
sequenceDiagram
    participant Admin as Cluster Admin
    participant Hub as Hub Cluster
    participant PolicyCtrl as OCM Policy Controller
    participant Managed as Managed Cluster
    participant Agent as Policy Agent

    Admin->>Hub: Create Policy resource
    Admin->>Hub: Create Placement & PlacementBinding
    Hub->>PolicyCtrl: Propagate Policy to selected clusters
    PolicyCtrl->>Managed: Send Policy resource
    Managed->>Agent: Evaluate & enforce policy
    Agent->>Managed: Enforce desired state
    Managed->>Hub: Report compliance status
```

---

## 🧪 Demo Steps


### Install Policy Framework on hub and enable it on managed cluster
```bash
# Install Policy Framework on the hub cluster (adds policy controllers and CRDs)
clusteradm --context kind-hub install hub-addon --names governance-policy-framework
# Enable Policy Framework on managed cluster 1,2 (adds policy agent)
clusteradm --context kind-hub addon enable --names governance-policy-framework --clusters managed-cluster-1,managed-cluster-2
# Enable Config Policy Controller add-on on managed cluster 1,2 (provides built-in policies and controllers for compliance)
clusteradm --context kind-hub addon enable --names config-policy-controller --clusters managed-cluster-1,managed-cluster-2
```

### Create PriorityClass policy in env-dev namespace

```bash
kubectl --context kind-hub -n env-dev apply -f - <<EOF
apiVersion: policy.open-cluster-management.io/v1
kind: Policy
metadata:
  name: require-priorityclass
  namespace: env-dev
spec:
  remediationAction: enforce
  disabled: false
  policy-templates:
    - objectDefinition:
        apiVersion: policy.open-cluster-management.io/v1
        kind: ConfigurationPolicy
        metadata:
          name: require-priorityclass-config
        spec:
          remediationAction: enforce
          severity: high
          object-templates:
            - complianceType: musthave
              objectDefinition:
                apiVersion: scheduling.k8s.io/v1
                kind: PriorityClass
                metadata:
                  name: demo-priority
                value: 1000000
                globalDefault: false
                description: Demo PriorityClass for policy enforcement
EOF
```

### Create PlacementBinding in env-dev namespace

```bash
kubectl --context kind-hub -n env-dev apply -f - <<EOF
apiVersion: policy.open-cluster-management.io/v1
kind: PlacementBinding
metadata:
  name: bind-policy-to-dev-placement
placementRef:
  apiGroup: cluster.open-cluster-management.io
  kind: Placement
  name: dev-placement
subjects:
  - apiGroup: policy.open-cluster-management.io
    kind: Policy
    name: require-priorityclass
EOF
```

### 🔍 Verify
```bash
# Check policy compliant status on hub
kubectl --context kind-hub -n env-dev get policies
# Check if the PriorityClass is created on the managed-cluster-1 and not on managed-cluster-2 (since dev-placement selects only 1 cluster)
kubectl --context kind-managed-cluster-1 get priorityclass
kubectl --context kind-managed-cluster-2 get priorityclass
```

---

# 🚀 8. Use Case 4 — OCM + Argo CD (GitOps)

## 📘 What it does

Delivers cluster-level configuration using GitOps.

* OCM → decides **where**
* Argo CD → decides **what**

---

## 🔄 Flow

```mermaid
flowchart TD
    Git --> Argo --> Placement --> Agent --> Cluster
```

---

## 🧪 Demo Steps

### Install add-on

```bash
clusteradm install hub-addon --names argocd-agent
```

---

### GitOpsCluster

```yaml
apiVersion: apps.open-cluster-management.io/v1alpha1
kind: GitOpsCluster
metadata:
  name: demo-gitops
  namespace: default
spec:
  argoServer:
    cluster: local-cluster
  placementRef:
    kind: Placement
    name: demo-placement
```

```bash
kubectl apply -f gitopscluster.yaml
```

---

### Example Git Config (RBAC)

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: platform-readonly
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list"]
```

---

## 🔍 Verify

```bash
kubectl --context kind-managed-cluster-1 get clusterrole
```

---

## 🎯 Expected Result

* ClusterRole created on managed cluster via GitOps

---

# 🧠 9. Summary

| Layer     | Responsibility     |
| --------- | ------------------ |
| OCM Core  | Cluster management |
| Placement | Target clusters    |
| Policy    | Governance         |
| Argo CD   | GitOps delivery    |

---

# 🚀 10. Next Steps

* Add more clusters
* Add policy engine (Kyverno / Gatekeeper)
* Expand GitOps repo
* Integrate identity provider

---

# 🧹 11. Cleanup

```bash
kind delete cluster --name hub
kind delete cluster --name managed-cluster-1
kind delete cluster --name managed-cluster-2
```

---

# 🎯 Final Message

> OCM = **control plane**
> Policy = **guardrails**
> Argo CD = **delivery engine**
