# OCM Web UI

Frontend-only ACM-style dashboard for the `ocm-demo` environment.

Important: when running locally, open the UI on the Vite dev server and use the app's same-origin proxy path `/k8s-api`. Do not point the browser directly at `http://127.0.0.1:8001`.

## What it shows

- Hub overview and capability detection
- Managed clusters and ClusterSet membership
- ClusterSets and namespace bindings
- Placements and placement decisions
- Policies and placement bindings when the policy framework is installed
- ManifestWorks and workload delivery
- A relationship topology view
- Generic YAML detail pages for surfaced resources

## Run locally

```bash
cd ocm-web-ui
npm install
npm run dev
```

## Connect to `kind-hub`

For local kind clusters, use a local proxy:

```bash
kubectl proxy --context kind-hub
```

Then open the app and connect with:

- Mode: `Proxy connection`
- URL: `/k8s-api`

Why this works:

- `kubectl proxy` exposes the Kubernetes API on `http://127.0.0.1:8001`
- Vite proxies `/k8s-api/*` to that local endpoint
- The browser talks only to the UI origin, so it avoids the CORS failure you get with direct requests to `127.0.0.1:8001`

## Why proxy mode is recommended

`kind` kubeconfigs normally use client-certificate auth and the Kubernetes API usually is not directly browser-friendly because of TLS and CORS. A local `kubectl proxy` plus the Vite dev proxy avoids those browser limitations while keeping the app itself frontend-first.

## Direct mode

Use Direct mode only if your hub API is already reachable from the browser with:

- Trusted HTTPS
- CORS enabled for the app origin
- A bearer token you can paste into the UI

## Build

```bash
npm run build
```
