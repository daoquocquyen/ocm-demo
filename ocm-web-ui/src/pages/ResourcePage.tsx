import { Alert, Card, CardBody, CardHeader, CodeBlock, CodeBlockCode, DescriptionList, DescriptionListDescription, DescriptionListGroup, DescriptionListTerm, Title } from '@patternfly/react-core'
import { dump } from 'js-yaml'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { DataState } from '../components/DataState'
import { PageHeader } from '../components/PageHeader'
import { useResource } from '../hooks/useOcmData'
import { formatApiVersion, formatDate } from '../lib/format'
import type { ResourceRef } from '../types'

export function ResourcePage() {
  const [searchParams] = useSearchParams()

  const ref = useMemo<ResourceRef | undefined>(() => {
    const version = searchParams.get('version')
    const plural = searchParams.get('plural')
    const kind = searchParams.get('kind')
    const name = searchParams.get('name')

    if (!version || !plural || !kind || !name) {
      return undefined
    }

    return {
      group: searchParams.get('group') ?? undefined,
      version,
      plural,
      kind,
      name,
      namespace: searchParams.get('namespace') ?? undefined,
    }
  }, [searchParams])

  const { data, isLoading, error } = useResource(ref)

  if (!ref) {
    return (
      <Alert isInline variant="warning" title="Missing resource reference">
        Open this page from one of the inventory tables so the resource path can be resolved.
      </Alert>
    )
  }

  if (isLoading || error || !data) {
    return <DataState isLoading={isLoading} error={error} />
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={data.metadata.name}
        subtitle={`${data.kind} in ${formatApiVersion(ref.group, ref.version)}`}
      />
      <Card className="resource-card">
        <CardHeader>
          <Title headingLevel="h3" size="lg">
            Summary
          </Title>
        </CardHeader>
        <CardBody>
          <DescriptionList isHorizontal>
            <DescriptionListGroup>
              <DescriptionListTerm>Name</DescriptionListTerm>
              <DescriptionListDescription>{data.metadata.name}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Namespace</DescriptionListTerm>
              <DescriptionListDescription>{data.metadata.namespace ?? 'cluster scoped'}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>Created</DescriptionListTerm>
              <DescriptionListDescription>{formatDate(data.metadata.creationTimestamp)}</DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>API version</DescriptionListTerm>
              <DescriptionListDescription>{data.apiVersion}</DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>
        </CardBody>
      </Card>
      <Card className="resource-card">
        <CardHeader>
          <Title headingLevel="h3" size="lg">
            YAML
          </Title>
        </CardHeader>
        <CardBody>
          <CodeBlock>
            <CodeBlockCode id="resource-yaml">{dump(data, { lineWidth: 120 })}</CodeBlockCode>
          </CodeBlock>
        </CardBody>
      </Card>
    </div>
  )
}
