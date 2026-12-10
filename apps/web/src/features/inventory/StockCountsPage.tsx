import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { t, type MessageKey } from '@/lib/i18n'
import { useCreateStockCount, useStockCounts } from './queries'
import type { StockCountStatus } from './types'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

const STATUS_LABEL: Record<StockCountStatus, MessageKey> = {
  DRAFT: 'inventory.count.DRAFT',
  CONFIRMED: 'inventory.count.CONFIRMED',
  CANCELLED: 'inventory.count.CANCELLED',
}

export function StockCountsPage() {
  const navigate = useNavigate()
  const counts = useStockCounts()
  const create = useCreateStockCount()
  const [notes, setNotes] = useState('')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">ALMACÉN / CONTEOS</p>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
            {t('inventory.counts.title')}
          </h1>
          <p className="text-[13px] text-ink-secondary">{t('inventory.counts.subtitle')}</p>
        </div>
        <Link to="/inventory">
          <Button variant="outline">{t('inventory.back')}</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('inventory.counts.new')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              create.mutate(notes, {
                onSuccess: (id) => navigate(`/inventory/counts/${id}`),
              })
            }}
          >
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="count-notes">{t('inventory.counts.notes')}</Label>
              <Input
                id="count-notes"
                placeholder={t('inventory.counts.notesPlaceholder')}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? t('inventory.countSheet.creating') : t('inventory.counts.create')}
            </Button>
          </form>
          {create.error ? (
            <p className="mt-2 text-[12px] font-medium text-danger-text">{create.error.message}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          {counts.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : counts.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : (counts.data ?? []).length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('inventory.counts.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('inventory.counts.date')}</th>
                    <th className="px-2.5 py-2.5">{t('inventory.counts.status')}</th>
                    <th className="px-2.5 py-2.5">{t('inventory.counts.notes')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('catalog.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(counts.data ?? []).map((count) => (
                    <tr key={count.id} className="hover:bg-canvas">
                      <td className="px-2.5 py-2.5 text-ink-secondary">
                        {dateFormatter.format(new Date(count.created_at))}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <span
                          className={
                            count.status === 'CONFIRMED'
                              ? 'rounded-[5px] bg-success-bg px-2 py-1 text-[11px] font-semibold text-success-text'
                              : count.status === 'CANCELLED'
                                ? 'rounded-[5px] bg-surface-muted px-2 py-1 text-[11px] font-semibold text-ink-tertiary'
                                : 'rounded-[5px] bg-accent-tint px-2 py-1 text-[11px] font-semibold text-accent-text'
                          }
                        >
                          {t(STATUS_LABEL[count.status])}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 text-ink-secondary">{count.notes ?? '—'}</td>
                      <td className="px-2.5 py-2.5 text-right">
                        <Link to={`/inventory/counts/${count.id}`}>
                          <Button variant="ghost" size="sm">
                            {t('inventory.counts.open')}
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
