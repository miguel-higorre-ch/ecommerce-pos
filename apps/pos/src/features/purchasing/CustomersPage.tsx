import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { can } from '@storeops/shared'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { useCustomers } from './queries'
import { FilterBar, SearchInput } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

export function CustomersPage() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: customers, isLoading } = useCustomers()

  // Initialize filters from search params
  const initialFilters = {
    search: searchParams.get('search') ?? '',
  }

  const [filters, setFilters] = useState<typeof initialFilters>(initialFilters)

  // Update search params when filters change
  useEffect(() => {
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    setSearchParams(params, { replace: true })
  }, [filters, setSearchParams])

  const canWrite = can(role, 'customers.write')

  const filteredCustomers = useMemo(() => {
    const query = filters.search.trim().toLowerCase()
    const list = customers ?? []
    if (!query) return list
    return list.filter((c) =>
      [c.name, c.doc_number ?? '', c.phone ?? '', c.email ?? ''].some((value) =>
        value.toLowerCase().includes(query),
      ),
    )
  }, [customers, filters.search])

  const handleNewCustomer = () => {
    navigate('/customers/new')
  }

  const handleFilterChange = (key: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    setSearchParams(params, { replace: true })
  }

  const columns = useMemo(
    () => [
      createColumn('name', t('customers.name'), { width: 'w-[200px]' }),
      createColumn('docType', t('customers.docType'), { width: 'w-[120px]' }),
      createColumn('docNumber', t('customers.docNumber'), {
        className: 'font-numeric',
        width: 'w-[140px]',
      }),
      createColumn('email', t('customers.email'), { width: 'w-[200px]' }),
      createColumn('phone', t('customers.phone'), { width: 'w-[140px]' }),
      createColumn('actions', '', { align: 'right', width: 'w-[60px]' }),
    ],
    [t],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CLIENTES / LISTA"
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        actions={
          canWrite ? <Button onClick={handleNewCustomer}>{t('customers.new')}</Button> : null
        }
      />

      {/* Filters row */}
      <form onSubmit={handleSearch}>
        <FilterBar>
          <SearchInput
            placeholder={t('customers.search')}
            value={filters.search}
            onChange={(value) => handleFilterChange('search', value)}
            className="sm:w-[320px]"
          />
          <Button type="submit" variant="outline" size="sm">
            {t('common.search')}
          </Button>
        </FilterBar>
      </form>

      {/* Customers list */}
      <TableWrapper
        columns={columns}
        isLoading={isLoading}
        emptyMessage={t('customers.empty')}
        showRowCount
        rowCount={filteredCustomers.length}
      >
        <tbody className="divide-y divide-line">
          {filteredCustomers.map((customer) => (
            <tr key={customer.id} className="transition-colors hover:bg-surface-hover">
              <td className="px-3 py-2.5 font-semibold text-ink">{customer.name}</td>
              <td className="px-3 py-2.5 text-ink-secondary">{customer.doc_type ?? '—'}</td>
              <td className="px-3 py-2.5 font-numeric text-ink">{customer.doc_number ?? '—'}</td>
              <td className="px-3 py-2.5 text-ink-secondary">{customer.email ?? '—'}</td>
              <td className="px-3 py-2.5 text-ink-secondary">{customer.phone ?? '—'}</td>
              <td className="px-3 py-2.5 text-right">
                <ActionButtons view={{ href: `/customers/${customer.id}` }} />
              </td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>

      {/* Empty state with CTA when no data and can write */}
      {!isLoading && filteredCustomers.length === 0 && canWrite && !filters.search.trim() && (
        <EmptyState
          message={t('customers.empty')}
          action={{
            label: t('customers.new'),
            onClick: handleNewCustomer,
          }}
        />
      )}
    </div>
  )
}
