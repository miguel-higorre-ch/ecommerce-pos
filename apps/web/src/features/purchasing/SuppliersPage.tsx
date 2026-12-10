import { useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { t } from '@/lib/i18n'
import { useSuppliers } from './queries'

export function SuppliersPage() {
  const { data: suppliers, isLoading } = useSuppliers()

  useEffect(() => {
    // Suppliers loaded via query
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMPRAS / DIRECTORIO"
        title={t('suppliers.title')}
        subtitle={t('suppliers.subtitle')}
      />

      <Card>
        <CardContent>
          {isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : !suppliers || suppliers.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('suppliers.empty')}</p>
          ) : (
            <div className="divide-y divide-line">
              {suppliers.map((supplier) => (
                <div key={supplier.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[13px]">
                  <span className="font-semibold text-ink">{supplier.name}</span>
                  <span className="text-[12px] text-ink-secondary">
                    {supplier.contact_name || '—'}
                  </span>
                  <span className="font-numeric text-[12px] text-ink-secondary">
                    {supplier.tax_id || '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
