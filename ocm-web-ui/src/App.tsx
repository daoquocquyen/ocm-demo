import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@patternfly/react-core/dist/styles/base.css'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useState } from 'react'

import { AppShell } from './components/AppShell'
import { ConnectionProvider, useConnection } from './hooks/useConnection'
import { ThemeProvider } from './hooks/useTheme'
import { ConnectPage } from './pages/ConnectPage'
import { OverviewPage } from './pages/OverviewPage'
import { ClustersPage } from './pages/ClustersPage'
import { ClusterSetsPage } from './pages/ClusterSetsPage'
import { PlacementsPage } from './pages/PlacementsPage'
import { PoliciesPage } from './pages/PoliciesPage'
import { WorkloadsPage } from './pages/WorkloadsPage'
import { TopologyPage } from './pages/TopologyPage'
import { ResourcePage } from './pages/ResourcePage'

const queryClient = new QueryClient()

function ProtectedRoutes() {
  const { activeConnection } = useConnection()

  if (!activeConnection) {
    return <Navigate to="/connect" replace />
  }

  return <AppShell />
}

export default function App() {
  const [queryClientInstance] = useState(() => queryClient)

  return (
    <QueryClientProvider client={queryClientInstance}>
      <ThemeProvider>
        <ConnectionProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/connect" element={<ConnectPage />} />
              <Route path="/" element={<ProtectedRoutes />}>
                <Route index element={<OverviewPage />} />
                <Route path="clusters" element={<ClustersPage />} />
                <Route path="clustersets" element={<ClusterSetsPage />} />
                <Route path="placements" element={<PlacementsPage />} />
                <Route path="policies" element={<PoliciesPage />} />
                <Route path="workloads" element={<WorkloadsPage />} />
                <Route path="topology" element={<TopologyPage />} />
                <Route path="resource" element={<ResourcePage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ConnectionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
