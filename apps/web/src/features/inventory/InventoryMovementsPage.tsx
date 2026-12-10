import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProduct, useReferenceData } from '@/features/catalog/queries'
import { t, type MessageKey } from '@/lib/i18n'
import {
  useAdjustStock,
  useInventoryBalances,
  useInventoryMovements,
  useRecordOpeningStock,
} from './queries'
import type { InventoryMovementType } from './types'
import { formatDelta, isLowStock } from './utils'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

const MOVEMENT_LABEL: Record<InventoryMovementType, MessageKey> = {
  OPENING: 'inventory.movement.OPENING',
  PURCHASE: 'inventory.movement.PURCHASE',
  SALE: 'inventory.movement.SALE',
  RETURN: 'inventory.movement.RETURN',
  ADJUSTMENT: 'inventory.movement.ADJUSTMENT',
  DAMAGE: 'inventory.movement.DAMAGE',
  REVERSAL: 'inventory.movement.REVERSAL',
}

function AdjustStockForm({
  productId,
  currentQuantity,
  unitAbbreviation,
}: {
  productId: string
  currentQuantity: number
  unitAbbreviation: string
}) {
  const adjust = useAdjustStock(productId)
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('inventory.adjust.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            const newQuantity = Number(quantity)
            if (Number.isNaN(newQuantity)) return
            adjust.mutate(
              { newQuantity, reason },
              {
                onSuccess: () => {
                  setQuantity('')
                  setReason('')
                },
              },
            )
          }}
        >
          <p className="text-[13px] text-ink-secondary">
            {t('inventory.currentBalance')}:{' '}
            <span className="font-numeric font-medium text-ink">
              {formatQuantity(currentQuantity)} {unitAbbreviation}
            </span>
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="adjust-quantity">{t('inventory.adjust.newQuantity')}</Label>
              <Input
                id="adjust-quantity"
                type="number"
                step="0.001"
                min="0"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="adjust-reason">{t('inventory.adjust.reason')}</Label>
              <Textarea
                id="adjust-reason"
                required
                value={reason}
                placeholder={t('inventory.adjust.reasonPlaceholder')}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          </div>
          {adjust.error ? (
            <p className="text-[12px] font-medium text-danger-text">{adjust.error.message}</p>
          ) : null}
          {adjust.isSuccess ? (
            <p className="text-[12px] font-medium text-success-text">
              {t('inventory.adjust.success')}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" disabled={adjust.isPending}>
              {adjust.isPending ? t('inventory.adjust.saving') : t('inventory.adjust.submit')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function OpeningStockForm({
  productId,
  unitAbbreviation,
  defaultUnitCost,
}: {
  productId: string
  unitAbbreviation: string
  defaultUnitCost: number
}) {
  const opening = useRecordOpeningStock(productId)
  const [quantity, setQuantity] = useState('')
  const [unitCost, setUnitCost] = useState(String(defaultUnitCost))
  const [reason, setReason] = useState('Carga inicial')

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('inventory.opening.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            const value = Number(quantity)
            if (Number.isNaN(value)) return
            opening.mutate(
              {
                quantity: value,
                reason,
                unitCost: unitCost.trim() === '' ? undefined : Number(unitCost),
              },
              {
                onSuccess: () => {
                  setQuantity('')
                  setUnitCost(String(defaultUnitCost))
                  setReason('Carga inicial')
                },
              },
            )
          }}
        >
          <p className="text-[13px] text-ink-secondary">{t('inventory.opening.help')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="opening-quantity">
                {t('inventory.opening.quantity')} ({unitAbbreviation})
              </Label>
              <Input
                id="opening-quantity"
                type="number"
                step="0.001"
                min="0.001"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="opening-cost">{t('inventory.opening.unitCost')}</Label>
              <Input
                id="opening-cost"
                type="number"
                step="0.000001"
                min="0"
                value={unitCost}
                onChange={(event) => setUnitCost(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="opening-reason">{t('inventory.adjust.reason')}</Label>
              <Input
                id="opening-reason"
                required
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          </div>
          {opening.error ? (
            <p className="text-[12px] font-medium text-danger-text">{opening.error.message}</p>
          ) : null}
          {opening.isSuccess ? (
            <p className="text-[12px] font-medium text-success-text">
              {t('inventory.opening.success')}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" disabled={opening.isPending}>
              {opening.isPending ? t('inventory.adjust.saving') : t('inventory.opening.submit')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function InventoryMovementsPage() {
  const { productId } = useParams<{ productId: string }>()
  const { role } = useAuth()
  const productQuery = useProduct(productId)
  const reference = useReferenceData()
  const balances = useInventoryBalances()
  const movements = useInventoryMovements(productId)

  const product = productQuery.data
  const balance = balances.data?.find((item) => item.product_id === productId)
  const quantity = balance?.quantity_on_hand ?? 0
  const unit = reference.data?.units.find((item) => item.id === product?.unit_id)
  const unitAbbreviation = unit?.abbreviation ?? ''
  const canAdjust = can(role, 'inventory.adjust')
  const low = product ? isLowStock(quantity, product.minimum_stock) : false

  if (productQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('catalog.detail.notFound')}</p>
        <Link to="/inventory">
          <Button variant="outline">{t('inventory.back')}</Button>
        </Link>
      </div>
    )
  }

  const hasMovements = (movements.data ?? []).length > 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">KARDEX / EXISTENCIAS</p>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
            {product.name}
          </h1>
          <p className="font-numeric text-[12px] text-ink-secondary">{product.sku}</p>
        </div>
        <Link to="/inventory">
          <Button variant="outline">{t('inventory.back')}</Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-[11px] font-semibold uppercase text-ink-secondary">
              {t('inventory.balance')}
            </p>
            <p className="font-numeric mt-1 text-[24px] font-medium text-ink">
              {formatQuantity(quantity)} <span className="text-[13px]">{unitAbbreviation}</span>
            </p>
            <p className="font-numeric mt-1 text-[11px] text-ink-secondary">
              CPP: {formatCurrency(balance?.average_cost ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-[11px] font-semibold uppercase text-ink-secondary">
              {t('inventory.minimum')}
            </p>
            <p className="font-numeric mt-1 text-[24px] font-medium text-ink">
              {formatQuantity(product.minimum_stock)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-[11px] font-semibold uppercase text-ink-secondary">
              {t('inventory.status')}
            </p>
            <p
              className={
                low
                  ? 'mt-1 text-[18px] font-bold text-danger-text'
                  : 'mt-1 text-[18px] font-bold text-success-text'
              }
            >
              {low ? t('inventory.statusLow') : t('inventory.statusOk')}
            </p>
          </CardContent>
        </Card>
      </div>

      {canAdjust ? (
        hasMovements ? (
          <AdjustStockForm
            productId={product.id}
            currentQuantity={quantity}
            unitAbbreviation={unitAbbreviation}
          />
        ) : (
          <OpeningStockForm
            productId={product.id}
            unitAbbreviation={unitAbbreviation}
            defaultUnitCost={product.cost_price}
          />
        )
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t('inventory.movements.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {movements.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : movements.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : !hasMovements ? (
            <p className="text-[13px] text-ink-secondary">{t('inventory.movements.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('inventory.movements.date')}</th>
                    <th className="px-2.5 py-2.5">{t('inventory.movements.type')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.movements.delta')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.movements.unitCost')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.movements.totalCost')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.movements.before')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('inventory.movements.after')}</th>
                    <th className="px-2.5 py-2.5">{t('inventory.movements.reason')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(movements.data ?? []).map((movement) => (
                    <tr key={movement.id} className="hover:bg-canvas">
                      <td className="px-2.5 py-2.5 text-ink-secondary">
                        {dateFormatter.format(new Date(movement.created_at))}
                      </td>
                      <td className="px-2.5 py-2.5 font-medium text-ink">
                        {t(MOVEMENT_LABEL[movement.movement_type])}
                      </td>
                      <td
                        className={
                          movement.quantity_delta >= 0
                            ? 'font-numeric px-2.5 py-2.5 text-right font-medium text-success-text'
                            : 'font-numeric px-2.5 py-2.5 text-right font-medium text-danger-text'
                        }
                      >
                        {formatDelta(movement.quantity_delta)}
                      </td>
                      <td className="font-numeric px-2.5 py-2.5 text-right text-ink-secondary">
                        {movement.unit_cost === null ? '—' : formatCurrency(movement.unit_cost)}
                      </td>
                      <td className="font-numeric px-2.5 py-2.5 text-right text-ink-secondary">
                        {movement.total_cost === null ? '—' : formatCurrency(movement.total_cost)}
                      </td>
                      <td className="font-numeric px-2.5 py-2.5 text-right text-ink-secondary">
                        {formatQuantity(movement.balance_before)}
                      </td>
                      <td className="font-numeric px-2.5 py-2.5 text-right font-medium text-ink">
                        {formatQuantity(movement.balance_after)}
                      </td>
                      <td className="px-2.5 py-2.5 text-ink-secondary">{movement.reason ?? '—'}</td>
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
