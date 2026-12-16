import { isValidElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Column {
  /** Column key for identification */
  key: string
  /** Column header text */
  header: string
  /** Alignment: 'left' | 'center' | 'right' */
  align?: 'left' | 'center' | 'right'
  /** Width class (optional) */
  width?: string
  /** Additional className for th/td cells */
  className?: string
  /** Whether column is hidden */
  hidden?: boolean
  /** Whether column is sortable */
  sortable?: boolean
}

interface TableWrapperProps {
  /** Column definitions */
  columns: Column[]
  /** Table body content */
  children: ReactNode
  /** Loading state */
  isLoading?: boolean
  /** Error state */
  error?: Error | null
  /** Empty state message */
  emptyMessage?: string
  /** Skeleton header label */
  skeletonHeaderLabel?: string
  /** Number of skeleton rows */
  skeletonRows?: number
  /** Additional className for table wrapper */
  className?: string
  /** Additional className for table element */
  tableClassName?: string
  /** Show row count footer */
  showRowCount?: boolean
  /** Row count text (if showRowCount is true) */
  rowCount?: number
  /** Custom footer content */
  footer?: ReactNode
}

/**
 * Unified TableWrapper component for consistent table styling across all pages.
 * Standardizes:
 * - Header: bg-surface-table-head, text-[10px], font-bold, uppercase, text-ink-secondary, px-3 py-2.5
 * - Body: divide-y divide-line, hover:bg-surface-hover
 * - Cells: px-3 py-2.5, text-[12px]
 * - Container: overflow-x-auto rounded-[8px] border border-line
 */
export function TableWrapper({
  columns,
  children,
  isLoading,
  error,
  emptyMessage: _emptyMessage = 'No hay datos para mostrar',
  skeletonHeaderLabel: _skeletonHeaderLabel = 'TABLA',
  skeletonRows = 5,
  className,
  tableClassName,
  showRowCount = false,
  rowCount = 0,
  footer,
}: TableWrapperProps) {
  const bodyChildren =
    isValidElement<{ children?: ReactNode }>(children) && children.type === 'tbody'
      ? children.props.children
      : children

  const Container = ({ children }: { children: ReactNode }) => (
    <div className={cn('overflow-x-auto rounded-[8px] border border-line', className)}>
      {children}
    </div>
  )

  const Table = ({ children }: { children: ReactNode }) => (
    <table className={cn('w-full text-left text-[12px]', tableClassName)}>
      {children}
    </table>
  )

  const Thead = ({ children }: { children: ReactNode }) => (
    <thead className="sticky top-0 z-10 border-b border-line bg-surface-table-head text-[10px] font-bold uppercase text-ink-secondary">
      {children}
    </thead>
  )

  const Tbody = ({ children }: { children: ReactNode }) => (
    <tbody className="divide-y divide-line">
      {children}
    </tbody>
  )

  const Th = ({ children, align = 'left', width, className, hidden }: { children: ReactNode; align?: 'left' | 'center' | 'right'; width?: string; className?: string; hidden?: boolean }) => (
    <th className={cn('px-3 py-2', width, align === 'right' && 'text-right', align === 'center' && 'text-center', className, hidden && 'hidden')}>
      {children}
    </th>
  )

  const Tr = ({ className, children }: { className?: string; children: ReactNode }) => (
    <tr className={cn('transition-colors hover:bg-surface-hover', className)}>
      {children}
    </tr>
  )

  const Td = ({ children, align = 'left', className, hidden }: { children: ReactNode; align?: 'left' | 'center' | 'right'; className?: string; hidden?: boolean }) => (
    <td className={cn('px-3 py-2', align === 'right' && 'text-right', align === 'center' && 'text-center', className, hidden && 'hidden')}>
      {children}
    </td>
  )

  // Loading skeleton
  if (isLoading) {
    return (
      <Container>
        <Table>
          <Thead>
            <tr>
              {columns.map((col) => (
                <Th key={col.key} align={col.align} width={col.width} className={col.className} hidden={col.hidden}>
                  {col.header}
                </Th>
              ))}
            </tr>
          </Thead>
          <Tbody>
            {Array.from({ length: skeletonRows }).map((_, i) => (
              <Tr key={i}>
                {columns.map((col) => (
                  <Td key={col.key} align={col.align} className={col.className} hidden={col.hidden}>
                    <div className="h-4 bg-surface-subtle animate-pulse rounded w-3/4" />
                  </Td>
                ))}
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Container>
    )
  }

  // Error state
  if (error) {
    return (
      <Container>
        <div className="p-4 text-center">
          <p className="text-[13px] text-danger-text">{error.message}</p>
        </div>
      </Container>
    )
  }

  return (
    <Container>
      <Table>
        <Thead>
          <tr>
            {columns.map((col) => (
              <Th key={col.key} align={col.align} width={col.width} className={col.className} hidden={col.hidden}>
                {col.header}
              </Th>
            ))}
          </tr>
        </Thead>
        <Tbody>{bodyChildren}</Tbody>
      </Table>
      {(showRowCount || footer) && (
        <div
          className={cn(
            'flex h-[41px] items-center justify-between border-t border-line px-3.5 text-[11px] text-ink-secondary',
          )}
        >
          {showRowCount && (
            <span>
              Mostrando {rowCount} elemento{rowCount === 1 ? '' : 's'}
            </span>
          )}
          {footer}
        </div>
      )}
    </Container>
  )
}

/**
 * Helper to create standard column definitions
 */
export function createColumn(key: string, header: string, options?: Partial<Column>): Column {
  return { key, header, ...options }
}

/**
 * Common column presets
 */
export const TableColumns = {
  actions: (key = 'actions', header = 'Acciones'): Column =>
    createColumn(key, header, { align: 'right', width: 'w-[120px]' }),

  badge: (key: string, header: string): Column =>
    createColumn(key, header, { align: 'center', width: 'w-[100px]' }),

  numeric: (key: string, header: string, width?: string): Column =>
    createColumn(key, header, { align: 'right', className: 'font-numeric', width }),

  text: (key: string, header: string, width?: string): Column =>
    createColumn(key, header, { align: 'left', width }),

  code: (key: string, header: string): Column =>
    createColumn(key, header, { align: 'left', className: 'font-code', width: 'w-[100px]' }),

  date: (key: string, header: string): Column =>
    createColumn(key, header, { align: 'left', width: 'w-[160px]' }),
}
