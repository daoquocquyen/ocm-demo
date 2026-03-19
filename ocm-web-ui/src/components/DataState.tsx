import { Alert, Bullseye, EmptyState, EmptyStateBody, EmptyStateFooter, Spinner, Title } from '@patternfly/react-core'

interface DataStateProps {
  isLoading: boolean
  error?: unknown
}

export function DataState({ isLoading, error }: DataStateProps) {
  if (isLoading) {
    return (
      <Bullseye className="loading-state">
        <Spinner size="xl" />
      </Bullseye>
    )
  }

  if (!error) {
    return null
  }

  const message = error instanceof Error ? error.message : 'Failed to load data from the hub.'

  return (
    <EmptyState>
      <Title headingLevel="h3" size="xl">
        Unable to load the hub
      </Title>
      <EmptyStateBody>{message}</EmptyStateBody>
      <EmptyStateFooter>
        <Alert
          isInline
          variant="warning"
          title="If you are using kind-hub locally, start kubectl proxy --context kind-hub and connect in Proxy mode with /k8s-api."
        />
      </EmptyStateFooter>
    </EmptyState>
  )
}
