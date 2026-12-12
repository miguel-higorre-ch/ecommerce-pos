import { Link, useParams } from 'react-router-dom'
import { can } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useCustomer } from './queries'

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { role } = useAuth()
  const customerQuery = useCustomer(id)
  const canWrite = can(role, 'customers.write')

  const customer = customerQuery.data

  if (customerQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!customer) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('customers.notFound')}</p>
        <Link to="/customers">
          <Button variant="outline">{t('customers.back')}</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CLIENTES / DETALLE"
        title={customer.name}
        subtitle={
          customer.doc_type ? `${customer.doc_type}: ${customer.doc_number}` : 'Sin documento'
        }
        actions={
          <>
            <Link to="/customers">
              <Button variant="outline">{t('customers.back')}</Button>
            </Link>
            {canWrite && (
              <Link to={`/customers/${customer.id}/edit`}>
                <Button>{t('customers.editTitle')}</Button>
              </Link>
            )}
          </>
        }
      />

      {/* Customer Info Card */}
      <Card>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.name')}
              </dt>
              <dd className="text-[13px] font-semibold text-ink">{customer.name}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.docType')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.doc_type ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.docNumber')}
              </dt>
              <dd className="font-numeric text-[13px] text-ink">{customer.doc_number ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.email')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.phone')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.phone ?? '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.address')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.address ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('customers.active')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.is_active ? t('catalog.status.active') : t('catalog.status.inactive')}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.table.created_at')}
              </dt>
              <dd className="text-[13px] text-ink">{customer.created_at?.substring(0, 10) ?? '—'}</dd>
            </div>
            {customer.notes ? (
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                  {t('customers.notes')}
                </dt>
                <dd className="whitespace-pre-line text-[13px] text-ink-tertiary">{customer.notes}</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}