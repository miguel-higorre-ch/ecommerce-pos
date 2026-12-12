import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { can } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useSuppliers } from './queries'
import { FilterBar, SearchInput } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

export function SuppliersPage() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const { data: suppliers, isLoading, error } = useSuppliers()
  const [search, setSearch] = useState('')
  const canWrite = can(role, 'suppliers.write')

  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = suppliers ?? []
    if (!query) return list
    return list.filter((s) =>
      [s.name, s.contact_name ?? '', s.phone ?? '', s.tax_id ?? '', s.email ?? ''].some((value) =>
        value.toLowerCase().includes(query),
      ),
    )
  }, [suppliers, search])

  const columns = useMemo(
    () => [
      createColumn('name', t('suppliers.name'), { width: 'w-[200px]' }),
      createColumn('contact', t('suppliers.contact'), { width: 'w-[160px]' }),
      createColumn('taxId', t('suppliers.taxId'), {
        className: 'font-numeric',
        width: 'w-[140px]',
      }),
      createColumn('phone', t('suppliers.phone'), {
        className: 'font-numeric hidden sm:table-cell',
        width: 'w-[140px]',
      }),
      createColumn('email', t('suppliers.email'), {
        className: 'hidden md:table-cell',
        width: 'w-[200px]',
      }),
      createColumn('status', t('catalog.table.status'), { width: 'w-[100px]' }),
      createColumn('actions', t('catalog.table.actions'), {
        align: 'right',
        width: 'w-[140px]',
      }),
    ],
    [t],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMPRAS / DIRECTORIO"
        title={t('suppliers.title')}
        subtitle={t('suppliers.subtitle')}
        actions={
          canWrite ? (
            <Link to="/suppliers/new">
              <Button>{t('suppliers.new')}</Button>
            </Link>
          ) : null
        }
      />

      <Card className="overflow-hidden">
        <FilterBar>
          <SearchInput placeholder={t('suppliers.search')} value={search} onChange={setSearch} />
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-ink-tertiary">
              {t('suppliers.title')}
            </span>
            <Badge variant="neutral">
              {filteredSuppliers.length} {filteredSuppliers.length === 1 ? 'registro' : 'registros'}
            </Badge>
          </div>
        </FilterBar>

        {isLoading ? (
          <TableSkeleton headerLabel="PROVEEDORES" rows={5} className="rounded-none border-0" />
        ) : error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('suppliers.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={error}
            emptyMessage={t('suppliers.empty')}
            showRowCount
            rowCount={filteredSuppliers.length}
          >
            <tbody className="divide-y divide-line">
              {filteredSuppliers.map((supplier) => (
                <tr key={supplier.id} className="transition-colors hover:bg-surface-hover">
                  <td className="px-3 py-2.5 font-semibold text-ink">
                    <Link
                      className="hover:text-accent-text hover:underline"
                      to={`/suppliers/${supplier.id}`}
                    >
                      {supplier.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">{supplier.contact_name || '—'}</td>
                  <td className="font-numeric px-3 py-2.5 text-ink-secondary">
                    {supplier.tax_id || '—'}
                  </td>
                  <td className="font-numeric hidden px-3 py-2.5 text-ink-secondary sm:table-cell">
                    {supplier.phone || '—'}
                  </td>
                  <td className="hidden px-3 py-2.5 text-ink-secondary md:table-cell">
                    {supplier.email || '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={supplier.is_active ? 'success' : 'neutral'}>
                      {supplier.is_active
                        ? t('catalog.status.active')
                        : t('catalog.status.inactive')}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <ActionButtons
                      view={{ href: `/suppliers/${supplier.id}` }}
                      edit={canWrite ? { href: `/suppliers/${supplier.id}/edit` } : undefined}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state with CTA when no data and can write */}
        {!isLoading && !error && filteredSuppliers.length === 0 && canWrite && !search.trim() && (
          <EmptyState
            message={t('suppliers.empty')}
            action={{
              label: t('suppliers.new'),
              onClick: () => navigate('/suppliers/new'),
            }}
          />
        )}
      </Card>
    </div>
  )
}
