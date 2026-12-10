import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatQuantity } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useProducts, useReferenceData } from '@/features/catalog/queries'
import { t, type MessageKey } from '@/lib/i18n'
import {
  useConfirmStockCount,
  useSaveStockCountItems,
  useStockCount,
  useStockCountItems,
} from './queries'
import type { StockCountStatus } from './types'
import { formatDelta } from './utils'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

const STATUS_LABEL: Record<StockCountStatus, MessageKey> = {
  DRAFT: 'inventory.count.DRAFT',
  CONFIRMED: 'inventory.count.CONFIRMED',
  CANCELLED: 'inventory.count.CANCELLED',
}

export function StockCountSheetPage() {
  const { countId } = useParams<{ countId: string }>()
  const countQuery = useStockCount(countId)
  const items = useStockCountItems(countId)
  const products = useProducts()
  const reference = useReferenceData()
  const save = useSaveStockCountItems(countId)
  const confirm = useConfirmStockCount(countId)
  const [counted, setCounted] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!items.data) return
    const next: Record<string, string> = {}
    for (const item of items.data) {
      next[item.product_id] = item.counted_quantity === null ? '' : String(item.counted_quantity)
    }
    setCounted(next)
  }, [items.data])

  const productById = useMemo(
    () => new Map((products.data ?? []).map((product) => [product.id, product])),
    [products.data],
  )
  const unitById = useMemo(
    () => new Map((reference.data?.units ?? []).map((unit) => [unit.id, unit.abbreviation])),
    [reference.data],
  )

  const rows = useMemo(() => {
    return (items.data ?? [])
      .map((item) => {
        const product = productById.get(item.product_id)
        const raw = counted[item.product_id] ?? ''
        const countedValue = raw.trim() === '' ? null : Number(raw)
        return {
          item,
          product,
          countedValue,
          unit: product ? (unitById.get(product.unit_id) ?? '') : '',
          variance:
            countedValue === null || Number.isNaN(countedValue)
              ? null
              : countedValue - item.system_quantity,
        }
      })
      .sort((a, b) => (a.product?.name ?? '').localeCompare(b.product?.name ?? '', 'es'))
  }, [items.data, counted, productById, unitById])

  if (countQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!countQuery.data) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('inventory.countSheet.notFound')}</p>
        <Link to="/inventory/counts">
          <Button variant="outline">{t('inventory.counts.back')}</Button>
        </Link>
      </div>
    )
  }

  const count = countQuery.data
  const canEdit = count.status === 'DRAFT'
  const countedRows = rows.filter(
    (row) => row.countedValue !== null && !Number.isNaN(row.countedValue),
  )
  const varianceRows = rows.filter((row) => row.variance !== null && row.variance !== 0)

  const buildPayload = () =>
    (items.data ?? []).map((item) => {
      const raw = counted[item.product_id] ?? ''
      const parsed = raw.trim() === '' ? null : Number(raw)
      return {
        product_id: item.product_id,
        counted_quantity: parsed === null || Number.isNaN(parsed) ? null : parsed,
      }
    })

  const handleSave = async () => {
    setMessage(null)
    try {
      await save.mutateAsync(buildPayload())
      setMessage(t('inventory.countSheet.saved'))
    } catch {
      // Error shown from the mutation state.
    }
  }

  const handleConfirm = async () => {
    setMessage(null)
    try {
      await save.mutateAsync(buildPayload())
      await confirm.mutateAsync()
      setMessage(t('inventory.countSheet.confirmed'))
    } catch {
      // Error shown from the mutation state.
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">ALMACÉN / CONTEO FÍSICO</p>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
            {t('inventory.countSheet.title')}
          </h1>
          <p className="text-[13px] text-ink-secondary">
            {dateFormatter.format(new Date(count.created_at))}
            {count.notes ? ` · ${count.notes}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              count.status === 'CONFIRMED'
                ? 'rounded-[5px] bg-success-bg px-3 py-1.5 text-[12px] font-semibold text-success-text'
                : count.status === 'CANCELLED'
                  ? 'rounded-[5px] bg-surface-muted px-3 py-1.5 text-[12px] font-semibold text-ink-tertiary'
                  : 'rounded-[5px] bg-accent-tint px-3 py-1.5 text-[12px] font-semibold text-accent-text'
            }
          >
            {t(STATUS_LABEL[count.status])}
          </span>
          <Link to="/inventory/counts">
            <Button variant="outline">{t('inventory.counts.back')}</Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent>
          <p className="text-[13px] text-ink-secondary">
            {t('inventory.countSheet.itemsCounted')}:{' '}
            <span className="font-numeric font-medium text-ink">
              {countedRows.length} / {rows.length}
            </span>{' '}
            · {t('inventory.countSheet.withVariance')}:{' '}
            <span className="font-numeric font-medium text-ink">{varianceRows.length}</span>
          </p>
          {!canEdit ? (
            <p className="mt-2 text-[13px] text-ink-secondary">{t('inventory.countSheet.readonly')}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('inventory.countSheet.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {items.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : items.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : rows.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('inventory.counts.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('catalog.table.sku')}</th>
                    <th className="px-2.5 py-2.5">{t('catalog.table.name')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.countSheet.system')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.countSheet.counted')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.countSheet.variance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ item, product, countedValue, unit, variance }) => (
                    <tr key={item.id} className="hover:bg-canvas">
                      <td className="font-numeric px-2.5 py-2.5 text-[11px] text-ink-secondary">
                        {product?.sku ?? '—'}
                      </td>
                      <td className="px-2.5 py-2.5 font-medium text-ink">
                        {product?.name ?? t('inventory.countSheet.notFound')}
                      </td>
                      <td className="font-numeric px-2.5 py-2.5 text-right text-ink-secondary">
                        {formatQuantity(item.system_quantity)}{' '}
                        <span className="text-[11px]">{unit}</span>
                      </td>
                      <td className="px-2.5 py-2.5 text-right">
                        <Input
                          className="font-numeric ml-auto h-[34px] w-28 text-right"
                          type="number"
                          step="0.001"
                          min="0"
                          disabled={!canEdit}
                          value={counted[item.product_id] ?? ''}
                          onChange={(event) =>
                            setCounted((current) => ({
                              ...current,
                              [item.product_id]: event.target.value,
                            }))
                          }
                        />
                      </td>
                      <td
                        className={
                          variance === null || variance === 0
                            ? 'font-numeric px-2.5 py-2.5 text-right text-ink-secondary'
                            : 'font-numeric px-2.5 py-2.5 text-right font-medium text-accent-text'
                        }
                      >
                        {variance === null
                          ? '—'
                          : countedValue === null
                            ? '—'
                            : formatDelta(variance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {save.error ? (
            <p className="mt-3 text-[12px] font-medium text-danger-text">{save.error.message}</p>
          ) : null}
          {confirm.error ? (
            <p className="mt-3 text-[12px] font-medium text-danger-text">
              {confirm.error.message}
            </p>
          ) : null}
          {message ? (
            <p className="mt-3 text-[12px] font-medium text-success-text">{message}</p>
          ) : null}

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={!canEdit || save.isPending || confirm.isPending}
              onClick={() => void handleSave()}
            >
              {save.isPending ? t('inventory.countSheet.saving') : t('inventory.countSheet.save')}
            </Button>
            <Button
              disabled={!canEdit || save.isPending || confirm.isPending}
              onClick={() => void handleConfirm()}
            >
              {confirm.isPending
                ? t('inventory.countSheet.confirming')
                : t('inventory.countSheet.confirm')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
