import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  FileUpload,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  Grid,
  GridItem,
  HelperText,
  HelperTextItem,
  Label,
  TextInput,
  Title,
} from '@patternfly/react-core'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { parseKubeconfig, selectPreferredContext } from '../lib/kubeconfig'
import { testConnection } from '../lib/k8s'
import { useConnection } from '../hooks/useConnection'
import { ThemeToggle } from '../components/ThemeToggle'
import type { ConnectionConfig, ParsedKubeContext } from '../types'

function createConnectionId() {
  return Math.random().toString(36).slice(2, 10)
}

export function ConnectPage() {
  const navigate = useNavigate()
  const { connect, savedConnections, removeConnection } = useConnection()
  const [connectionName, setConnectionName] = useState('kind-hub')
  const [proxyUrl, setProxyUrl] = useState('/k8s-api')
  const [server, setServer] = useState('')
  const [bearerToken, setBearerToken] = useState('')
  const [kubeconfigText, setKubeconfigText] = useState('')
  const [kubeconfigContexts, setKubeconfigContexts] = useState<ParsedKubeContext[]>([])
  const [connectionError, setConnectionError] = useState<string>()
  const [isTestingProxy, setTestingProxy] = useState(false)
  const [isTestingDirect, setTestingDirect] = useState(false)

  const preferredContext = useMemo(
    () => selectPreferredContext(kubeconfigContexts),
    [kubeconfigContexts],
  )

  async function connectAndStore(connection: ConnectionConfig, setBusy: (value: boolean) => void) {
    setConnectionError(undefined)
    setBusy(true)

    try {
      await testConnection(connection)
      connect(connection)
      navigate('/')
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : 'Unable to connect')
    } finally {
      setBusy(false)
    }
  }

  function handleKubeconfigChange(value: string) {
    setKubeconfigText(value)
    try {
      const contexts = parseKubeconfig(value)
      setKubeconfigContexts(contexts)

      const preferred = selectPreferredContext(contexts)
      if (preferred) {
        setConnectionName(preferred.name)
        setServer(preferred.server ?? '')
      }
      setConnectionError(undefined)
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : 'Invalid kubeconfig')
    }
  }

  return (
    <div className="connect-page">
      <div className="connect-toolbar">
        <ThemeToggle />
      </div>
      <section className="connect-hero">
        <div>
          <Label color="blue">ACM-style OCM console</Label>
          <Title headingLevel="h1" size="3xl">
            Connect the hub and visualize the full demo.
          </Title>
          <p>
            For local kind clusters, run <code>kubectl proxy --context kind-hub</code> and let this app use its
            own same-origin dev proxy at <code>/k8s-api</code>. Direct browser access is only for hubs that
            already expose trusted HTTPS plus CORS.
          </p>
        </div>
      </section>

      {connectionError ? (
        <Alert isInline variant="danger" title="Connection attempt failed">
          {connectionError}
        </Alert>
      ) : null}

      <Grid hasGutter className="connect-grid">
        <GridItem span={12} lg={7}>
          <Card className="connect-card">
            <CardHeader>
              <Title headingLevel="h2" size="xl">
                Proxy connection
              </Title>
            </CardHeader>
            <CardBody>
              <Form>
                <FormGroup label="Connection name" fieldId="proxy-name">
                  <TextInput id="proxy-name" value={connectionName} onChange={(_, value) => setConnectionName(value)} />
                </FormGroup>
                <FormGroup label="kubectl proxy URL" fieldId="proxy-url">
                  <TextInput id="proxy-url" value={proxyUrl} onChange={(_, value) => setProxyUrl(value)} />
                  <HelperText>
                    <HelperTextItem>
                      Recommended for local kind-hub: run <code>kubectl proxy --context kind-hub</code>, then keep
                      the default value <code>/k8s-api</code>. Do not enter <code>http://127.0.0.1:8001</code>
                      directly in the browser app because that path is cross-origin and will be blocked.
                    </HelperTextItem>
                  </HelperText>
                </FormGroup>
                <Button
                  isLoading={isTestingProxy}
                  onClick={() =>
                    connectAndStore(
                      {
                        id: createConnectionId(),
                        name: connectionName,
                        mode: 'proxy',
                        proxyUrl,
                      },
                      setTestingProxy,
                    )
                  }
                >
                  Connect via proxy
                </Button>
              </Form>
            </CardBody>
          </Card>
        </GridItem>

        <GridItem span={12} lg={5}>
          <Card className="connect-card">
            <CardHeader>
              <Title headingLevel="h2" size="xl">
                Kubeconfig helper
              </Title>
            </CardHeader>
            <CardBody>
              <FileUpload
                id="kubeconfig-upload"
                type="text"
                value={kubeconfigText}
                filenamePlaceholder="Paste or load kubeconfig"
                onTextChange={(_, value) => handleKubeconfigChange(value)}
                onDataChange={(_, value) => handleKubeconfigChange(value)}
                browseButtonText="Load kubeconfig"
              />
              {preferredContext ? (
                <div className="context-summary">
                  <p>
                    Preferred context: <strong>{preferredContext.name}</strong>
                  </p>
                  <Flex gap={{ default: 'gapSm' }} flexWrap={{ default: 'wrap' }}>
                    <FlexItem>
                      <Label>{preferredContext.authType}</Label>
                    </FlexItem>
                    {preferredContext.server ? (
                      <FlexItem>
                        <Label color="blue">{preferredContext.server}</Label>
                      </FlexItem>
                    ) : null}
                  </Flex>
                  {preferredContext.authType === 'clientCertificate' ? (
                    <Alert
                      isInline
                      variant="info"
                      title="kind kubeconfigs use client certificates"
                    >
                      Browsers cannot present this auth directly. Use Proxy mode for local kind-hub access.
                    </Alert>
                  ) : null}
                </div>
              ) : (
                <HelperText>
                  <HelperTextItem>Upload kubeconfig to prefill the hub name and inspect auth type.</HelperTextItem>
                </HelperText>
              )}
            </CardBody>
          </Card>
        </GridItem>

        <GridItem span={12}>
          <Card className="connect-card">
            <CardHeader>
              <Title headingLevel="h2" size="xl">
                Direct connection
              </Title>
            </CardHeader>
            <CardBody>
              <Form>
                <Grid hasGutter>
                  <GridItem span={12} md={4}>
                    <FormGroup label="Connection name" fieldId="direct-name">
                      <TextInput id="direct-name" value={connectionName} onChange={(_, value) => setConnectionName(value)} />
                    </FormGroup>
                  </GridItem>
                  <GridItem span={12} md={4}>
                    <FormGroup label="Hub API server" fieldId="hub-server">
                      <TextInput id="hub-server" value={server} onChange={(_, value) => setServer(value)} />
                    </FormGroup>
                  </GridItem>
                  <GridItem span={12} md={4}>
                    <FormGroup label="Bearer token" fieldId="hub-token">
                      <TextInput
                        id="hub-token"
                        type="password"
                        value={bearerToken}
                        onChange={(_, value) => setBearerToken(value)}
                      />
                    </FormGroup>
                  </GridItem>
                </Grid>
                <HelperText>
                  <HelperTextItem>
                    Use Direct only if the hub endpoint is already browser-accessible over trusted HTTPS and allows cross-origin requests.
                  </HelperTextItem>
                </HelperText>
                <Button
                  isLoading={isTestingDirect}
                  variant="secondary"
                  onClick={() =>
                    connectAndStore(
                      {
                        id: createConnectionId(),
                        name: connectionName,
                        mode: 'direct',
                        server,
                        bearerToken,
                      },
                      setTestingDirect,
                    )
                  }
                >
                  Connect directly
                </Button>
              </Form>
            </CardBody>
          </Card>
        </GridItem>
      </Grid>

      <section className="saved-connections">
        <Title headingLevel="h2" size="xl">
          Saved hubs
        </Title>
        {savedConnections.length === 0 ? (
          <Alert isInline variant="info" title="No saved hubs yet">
            Your recent hub connections will appear here for one-click reconnect.
          </Alert>
        ) : (
          <div className="saved-connection-list">
            {savedConnections.map((connection) => (
              <Card key={connection.id} isCompact className="saved-connection-card">
                <CardBody>
                  <div>
                    <strong>{connection.name}</strong>
                    <span>{connection.mode === 'proxy' ? connection.proxyUrl : connection.server}</span>
                  </div>
                  <Flex gap={{ default: 'gapSm' }}>
                    <FlexItem>
                      <Button
                        size="sm"
                        onClick={() => {
                          connect(connection)
                          navigate('/')
                        }}
                      >
                        Reconnect
                      </Button>
                    </FlexItem>
                    <FlexItem>
                      <Button size="sm" variant="link" onClick={() => removeConnection(connection.id)}>
                        Remove
                      </Button>
                    </FlexItem>
                  </Flex>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
