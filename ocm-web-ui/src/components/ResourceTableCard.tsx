import { Card, CardBody, CardHeader, Flex, FlexItem, SearchInput, Title } from '@patternfly/react-core'
import { useMemo, useState, type ReactNode } from 'react'

interface ResourceTableCardProps<T> {
  title: string
  searchPlaceholder: string
  rows: T[]
  filterValue: (row: T) => string
  columns: string[]
  emptyState: ReactNode
  renderRow: (row: T) => ReactNode
}

export function ResourceTableCard<T>({
  title,
  searchPlaceholder,
  rows,
  filterValue,
  columns,
  emptyState,
  renderRow,
}: ResourceTableCardProps<T>) {
  const [search, setSearch] = useState('')

  const filteredRows = useMemo(() => {
    const value = search.trim().toLowerCase()
    if (!value) {
      return rows
    }

    return rows.filter((row) => filterValue(row).toLowerCase().includes(value))
  }, [filterValue, rows, search])

  return (
    <Card className="resource-card">
      <CardHeader>
        <Flex
          justifyContent={{ default: 'justifyContentSpaceBetween' }}
          alignItems={{ default: 'alignItemsCenter' }}
          width="100%"
          gap={{ default: 'gapMd' }}
          flexWrap={{ default: 'wrap' }}
        >
          <FlexItem>
            <Title headingLevel="h2" size="lg">
              {title}
            </Title>
          </FlexItem>
          <FlexItem>
            <SearchInput
              value={search}
              onChange={(_, value) => setSearch(value)}
              onClear={() => setSearch('')}
              placeholder={searchPlaceholder}
            />
          </FlexItem>
        </Flex>
      </CardHeader>
      <CardBody>
        {filteredRows.length === 0 ? (
          emptyState
        ) : (
          <div className="table-scroll">
            <table className="resource-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{filteredRows.map((row) => renderRow(row))}</tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  )
}
