import { Flex, FlexItem, Title } from '@patternfly/react-core'
import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  subtitle: string
  children?: ReactNode
}

export function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  return (
    <Flex
      justifyContent={{ default: 'justifyContentSpaceBetween' }}
      alignItems={{ default: 'alignItemsFlexStart' }}
      gap={{ default: 'gapMd' }}
      flexWrap={{ default: 'wrap' }}
      className="page-header"
    >
      <FlexItem>
        <Title headingLevel="h2" size="2xl">
          {title}
        </Title>
        <p className="page-subtitle">{subtitle}</p>
      </FlexItem>
      {children ? <FlexItem>{children}</FlexItem> : null}
    </Flex>
  )
}
