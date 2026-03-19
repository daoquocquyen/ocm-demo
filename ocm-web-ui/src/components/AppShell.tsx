import {
  Alert,
  Button,
  Card,
  CardBody,
  Flex,
  FlexItem,
  Title,
} from '@patternfly/react-core'
import { BarsIcon, ConnectedIcon, CubesIcon, MonitoringIcon, OutlinedClockIcon, ShieldAltIcon } from '@patternfly/react-icons'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'

import { useConnection } from '../hooks/useConnection'
import { ThemeToggle } from './ThemeToggle'

const navItems = [
  { to: '/', label: 'Overview', icon: <MonitoringIcon /> },
  { to: '/clusters', label: 'Managed Clusters', icon: <CubesIcon /> },
  { to: '/clustersets', label: 'ClusterSets', icon: <ConnectedIcon /> },
  { to: '/placements', label: 'Placements', icon: <ConnectedIcon /> },
  { to: '/policies', label: 'Policies', icon: <ShieldAltIcon /> },
  { to: '/workloads', label: 'Workloads', icon: <OutlinedClockIcon /> },
  { to: '/topology', label: 'Topology', icon: <ConnectedIcon /> },
]

export function AppShell() {
  const location = useLocation()
  const { activeConnection, disconnect } = useConnection()
  const [isSidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div className="app-shell">
      <header className="app-masthead">
        <div className="app-masthead-main">
          <Button
            aria-label="Toggle navigation"
            variant="plain"
            onClick={() => setSidebarOpen((current) => !current)}
          >
            <BarsIcon />
          </Button>
          <div>
            <Title headingLevel="h1" size="lg">
              OCM Demo Console
            </Title>
            <p className="masthead-subtitle">
              Visualize hub, clusters, placement, policy, and workload delivery from a single view.
            </p>
          </div>
        </div>
        <Flex alignItems={{ default: 'alignItemsCenter' }} gap={{ default: 'gapMd' }}>
          <FlexItem>
            <ThemeToggle />
          </FlexItem>
          <FlexItem>
            <Card isCompact className="connection-pill">
              <CardBody>
                <strong>{activeConnection?.name ?? 'No hub selected'}</strong>
                <span>{activeConnection?.mode === 'proxy' ? 'Proxy access' : 'Direct access'}</span>
              </CardBody>
            </Card>
          </FlexItem>
          <FlexItem>
            <NavLink to="/connect" className="header-link">
              Switch hub
            </NavLink>
          </FlexItem>
          <FlexItem>
            <Button variant="plain" onClick={disconnect}>
              Disconnect
            </Button>
          </FlexItem>
        </Flex>
      </header>
      <div className="app-body">
        <aside className={isSidebarOpen ? 'app-sidebar open' : 'app-sidebar'}>
          <nav className="app-nav" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="app-main" data-route={location.pathname}>
          <section className="app-banner">
        <Alert
          isInline
          variant="info"
          title="This console is read-only. For local kind clusters, run kubectl proxy --context kind-hub and connect with the default proxy path /k8s-api."
        />
          </section>
          <section className="app-content">
            <Outlet />
          </section>
        </main>
      </div>
    </div>
  )
}
