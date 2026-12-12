import { useMemo, useState } from 'react'
import { formatCurrency } from '@storeops/shared'
import {
  checkoutSchema,
  type CheckoutItemInput,
  type PaymentMethodInput,
} from '@storeops/validation'
import arrowRightIcon from '@/assets/icons/arrow-right.svg'
import cardIcon from '@/assets/icons/card.svg'
import cashIcon from '@/assets/icons/cash.svg'
import closeIcon from '@/assets/icons/close.svg'
import qrIcon from '@/assets/icons/qr.svg'
import receiptIcon from '@/assets/icons/receipt.svg'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { PAYMENT_LABEL } from './labels'
import { usePostSale } from './queries'
import { changeFor } from './utils'

interface PaymentRow {
  id: string
  method: PaymentMethodInput
  amount: string
  reference: string
}

function newRow(amount = ''): PaymentRow {
  return { id: crypto.randomUUID(), method: 'CASH', amount, reference: '' }
}

const QUICK_METHODS: { method: PaymentMethodInput; icon: string }[] = [
  { method: 'CASH', icon: cashIcon },
  { method: 'QR', icon: qrIcon },
  { method: 'CARD', icon: cardIcon },
]

export function PaymentDialog({
  total,
  idempotencyKey,
  items,
  discountTotal,
  notes,
  onClose,
  onCompleted,
}: {
  total: number
  idempotencyKey: string
  items: CheckoutItemInput[]
  discountTotal: number
  notes?: string
  onClose: () => void
  onCompleted: (saleId: string) => void
}) {
  const postSale = usePostSale()
  const [rows, setRows] = useState<PaymentRow[]>([newRow(total.toFixed(2))])
  const [error, setError] = useState<string | null>(null)

  const paid = useMemo(() => rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0), [rows])
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
  const change = changeFor(paid, total)

  const updateRow = (id: string, patch: Partial<PaymentRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  const handleSubmit = async () => {
    setError(null)
    const parsed = checkoutSchema.safeParse({
      idempotencyKey,
      items,
      payments: rows.map((row) => ({
        method: row.method,
        amount: Number(row.amount),
        reference: row.reference.trim() === '' ? undefined : row.reference.trim(),
      })),
      discountTotal,
      notes,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t('pos.payment.invalid'))
      return
    }

    try {
      const saleId = await postSale.mutateAsync(parsed.data)
      onCompleted(saleId)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('pos.payment.invalid'))
    }
  }

  const primaryMethod = rows[0]?.method

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/35">
      <div className="flex h-full w-full max-w-[406px] flex-col justify-between overflow-y-auto border-l border-line bg-surface px-5 py-6 shadow-[var(--shadow-drawer)]">
        <div className="flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <p className="eyebrow">CAJA / COBRO</p>
              <h2 className="text-[26px] font-bold leading-tight text-ink">
                {t('pos.payment.title')}
              </h2>
              <p className="text-[12px] text-ink-secondary">
                {items.length} artículo{items.length === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('pos.payment.cancel')}
              onClick={onClose}
              disabled={postSale.isPending}
              className="flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-line bg-surface hover:bg-canvas disabled:opacity-50"
            >
              <img alt="" className="size-[17px]" src={closeIcon} />
            </button>
          </div>

          <div className="flex flex-col gap-1 rounded-[9px] border border-accent-border-warm bg-accent-tint px-3.5 py-3.5">
            <p className="text-[10px] font-bold uppercase text-accent-text">
              {t('pos.payment.total')} / BOB
            </p>
            <p className="font-numeric text-[31px] font-medium leading-tight text-ink">
              {formatCurrency(total)}
            </p>
          </div>

          {rows.length === 1 ? (
            <div className="flex flex-col gap-2">
              <p className="text-[14px] font-bold text-ink">{t('pos.payment.method')}</p>
              <div className="grid grid-cols-3 gap-2">
                {QUICK_METHODS.map(({ method, icon }) => {
                  const active = primaryMethod === method
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => updateRow(rows[0].id, { method })}
                      className={cn(
                        'flex cursor-pointer flex-col items-center gap-1.5 rounded-[7px] border py-2.5 text-[11px] font-semibold transition-colors',
                        active
                          ? 'border-accent-border-strong bg-accent-tint text-accent-text'
                          : 'border-line bg-surface text-ink-tertiary hover:bg-canvas',
                      )}
                    >
                      <img alt="" className="size-[19px]" src={icon} />
                      <span>{t(PAYMENT_LABEL[method])}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-3">
            {rows.map((row, index) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-2 rounded-[8px] border border-line bg-canvas p-2.5"
              >
                <div className="col-span-4 space-y-1">
                  <Label htmlFor={`method-${row.id}`}>{t('pos.payment.method')}</Label>
                  <Select
                    id={`method-${row.id}`}
                    value={row.method}
                    onChange={(event) =>
                      updateRow(row.id, { method: event.target.value as PaymentMethodInput })
                    }
                  >
                    {(Object.keys(PAYMENT_LABEL) as PaymentMethodInput[]).map((method) => (
                      <option key={method} value={method}>
                        {t(PAYMENT_LABEL[method])}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-4 space-y-1">
                  <Label htmlFor={`amount-${row.id}`}>{t('pos.payment.amount')}</Label>
                  <Input
                    id={`amount-${row.id}`}
                    className="font-numeric"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={row.amount}
                    onChange={(event) => updateRow(row.id, { amount: event.target.value })}
                  />
                </div>
                <div className="col-span-4 space-y-1">
                  <Label htmlFor={`reference-${row.id}`}>{t('pos.payment.reference')}</Label>
                  <div className="flex gap-1">
                    <Input
                      id={`reference-${row.id}`}
                      value={row.reference}
                      onChange={(event) => updateRow(row.id, { reference: event.target.value })}
                    />
                    {rows.length > 1 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setRows((current) => current.filter((item) => item.id !== row.id))
                        }
                      >
                        ×
                      </Button>
                    ) : null}
                  </div>
                </div>
                {index === rows.length - 1 ? (
                  <div className="col-span-12 flex justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRows((current) => [...current, newRow(remaining.toFixed(2))])}
                    >
                      {t('pos.payment.add')}
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-[7px] border border-line bg-canvas p-3 text-[12px]">
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink-secondary">{t('pos.payment.paid')}</span>
              <span className="font-numeric font-medium text-ink">{formatCurrency(paid)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink-secondary">{t('pos.payment.remaining')}</span>
              <span
                className={cn(
                  'font-numeric font-medium',
                  remaining > 0 ? 'text-danger-text' : 'text-ink',
                )}
              >
                {formatCurrency(remaining)}
              </span>
            </div>
            <div className="h-px w-full bg-line" />
            <div className="flex items-center justify-between">
              <span className="font-bold text-ink">{t('pos.payment.change')}</span>
              <span className="font-numeric text-[17px] font-medium text-success-text">
                {formatCurrency(change)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-[6px] bg-surface-notice px-2.5 py-2 text-[11px] font-semibold text-ink-tertiary">
            <img alt="" className="size-[15px]" src={receiptIcon} />
            <span>Sin factura · Recibo interno</span>
          </div>

          {error ? (
            <div className="rounded-[6px] bg-danger-bg px-3 py-2 text-[12px] font-medium text-danger-text">
              {error}
            </div>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <Button
            className="h-[42px] w-full justify-between px-3 text-[13px] font-bold"
            onClick={() => void handleSubmit()}
            disabled={postSale.isPending || remaining > 0}
          >
            <span>{postSale.isPending ? t('pos.payment.saving') : t('pos.payment.confirm')}</span>
            <img alt="" className="size-[16px]" src={arrowRightIcon} />
          </Button>
          <Button
            variant="outline"
            className="h-[42px] w-full"
            onClick={onClose}
            disabled={postSale.isPending}
          >
            {t('pos.payment.cancel')}
          </Button>
        </div>
      </div>
    </div>
  )
}
