import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { formatCurrency } from '@storeops/shared'
import { receivingSchema, type ReceivingInput } from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { usePurchaseOrder, usePurchaseOrderItems, useGoodsReceipts, useGoodsReceiptItems, useReceivePurchaseOrder } from './queries'

const receivingFormSchema = z
  .object({
    idempotencyKey: z.string().trim().min(1),
    supplierReference: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(1000).optional(),
    items: z.array(
      z.object({
        purchaseOrderItemId: z.string().uuid(),
        quantity: z.number().min(0, 'La cantidad no puede ser negativa'),
        unitCost: z.number().min(0, 'El costo no puede ser negativo'),
      }),
    ),
  })
  .refine((val) => val.items.some((item) => item.quantity > 0), {
    message: 'Ingresa al menos una cantidad recibida mayor que cero',
    path: ['root'],
  })

// Generate a simple idempotency key
const generateIdempotencyKey = () => `rcv_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

const emptyReceiving: ReceivingInput = {
  idempotencyKey: generateIdempotencyKey(),
  supplierReference: undefined,
  notes: undefined,
  items: [],
}

const nullify = (value: string | null | undefined): string | undefined =>
  value == null || value === '' ? undefined : value

export function PurchaseOrderReceivePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const orderQuery = usePurchaseOrder(id)
  const itemsQuery = usePurchaseOrderItems(id)
  const receiptsQuery = useGoodsReceipts(id)
  const receiveOrder = useReceivePurchaseOrder(id)

  const order = orderQuery.data
  const items = itemsQuery.data
  const receipts = receiptsQuery.data

  // Load receipt items if there are receipts
  const receiptIds = useMemo(() => receipts?.map((r) => r.id) ?? [], [receipts])
  const receiptItemsQuery = useGoodsReceiptItems(id, receiptIds)
  const receiptItems = receiptItemsQuery.data

  // Compute received quantities per item
  const receivedQuantities = useMemo(() => {
    const map: Record<string, number> = {}
    if (receiptItems) {
      for (const item of receiptItems) {
        map[item.purchase_order_item_id] =
          (map[item.purchase_order_item_id] ?? 0) + Number(item.quantity_received)
      }
    }
    return map
  }, [receiptItems])

  // Calculate remaining quantities
  const remainingQuantities = useMemo(() => {
    const map: Record<string, number> = {}
    if (items) {
      for (const item of items) {
        const ordered = Number(item.quantity_ordered)
        const received = receivedQuantities[item.id] ?? 0
        map[item.id] = Math.max(0, ordered - received)
      }
    }
    return map
  }, [items, receivedQuantities])

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<ReceivingInput>({
    resolver: zodResolver(receivingFormSchema),
    defaultValues: emptyReceiving,
  })

  const { fields } = useFieldArray({ control, name: 'items' })
  const initializedOrderIdRef = useRef<string | null>(null)
  const receiptsReady =
    receiptsQuery.isSuccess && (receiptIds.length === 0 || receiptItemsQuery.isSuccess)

  // Initialize form once when order, items, and existing receipts have loaded
  useEffect(() => {
    if (!items || !order || !receiptsReady) return
    if (initializedOrderIdRef.current === order.id) return

    const itemsWithRemaining = items
      .filter((item) => (remainingQuantities[item.id] ?? 0) > 0)
      .map((item) => ({
        purchaseOrderItemId: item.id,
        quantity: remainingQuantities[item.id] ?? 0,
        unitCost: Number(item.unit_cost),
      }))

    initializedOrderIdRef.current = order.id
    if (itemsWithRemaining.length > 0) {
      reset({
        idempotencyKey: generateIdempotencyKey(),
        supplierReference: order.supplier_reference ?? undefined,
        notes: undefined,
        items: itemsWithRemaining,
      })
    }
  }, [items, order, receiptsReady, remainingQuantities, reset])

  // Check if order is receivable
  const isReceivable = order && (order.status === 'SUBMITTED' || order.status === 'PARTIAL')
  const hasRemainingItems = items?.some((item) => (remainingQuantities[item.id] ?? 0) > 0)

  if (orderQuery.isLoading || itemsQuery.isLoading || !receiptsReady) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('purchases.notFound')}</p>
        <Link to="/purchases">
          <Button variant="outline">{t('purchases.back')}</Button>
        </Link>
      </div>
    )
  }

  if (!isReceivable) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-danger-text">{t('purchases.notReceivable')}</p>
        <Link to={`/purchases/${order.id}`}>
          <Button variant="outline">{t('purchases.backToOrder')}</Button>
        </Link>
      </div>
    )
  }

  if (!hasRemainingItems) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('purchases.receiveEmpty')}</p>
        <Link to={`/purchases/${order.id}`}>
          <Button variant="outline">{t('purchases.backToOrder')}</Button>
        </Link>
      </div>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    const payload = receivingSchema.parse({
      idempotencyKey: values.idempotencyKey,
      supplierReference: nullify(values.supplierReference),
      notes: nullify(values.notes),
      items: values.items
        .filter((item) => item.quantity > 0)
        .map((item) => ({
          purchaseOrderItemId: item.purchaseOrderItemId,
          quantity: item.quantity,
          unitCost: item.unitCost,
        })),
    })

    try {
      await receiveOrder.mutateAsync(payload)
      navigate(`/purchases/${id}`)
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('purchases.error.receive'),
      })
    }
  })

  const watchItems = watch('items')

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="eyebrow">COMPRAS / RECEPCIÓN</p>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
          {t('purchases.receiveTitle')}
        </h1>
        <p className="text-[13px] text-ink-secondary">{t('purchases.receiveSubtitle')}</p>
        <p className="text-[13px] text-ink-tertiary mt-1">{t('purchases.receiveHint')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.receiveTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {/* Order Reference */}
            <div className="bg-surface-subtle rounded-lg p-4 mb-4">
              <p className="text-[12px] font-semibold text-ink">
                {t('purchases.orderNumber')}: {order.order_number}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {t('purchases.supplier')}: {order.supplier_name ?? '—'}
              </p>
            </div>

            {/* Supplier Reference */}
            <div className="space-y-1">
              <Label htmlFor="supplierReference">{t('purchases.supplierReference')}</Label>
              <Input
                id="supplierReference"
                {...register('supplierReference')}
                placeholder={t('purchases.referencePlaceholder')}
              />
              {errors.supplierReference ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.supplierReference.message}</p>
              ) : null}
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <Label htmlFor="notes">{t('purchases.notes')}</Label>
              <Textarea id="notes" {...register('notes')} placeholder="Observaciones..." rows={3} />
              {errors.notes ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.notes.message}</p>
              ) : null}
            </div>

            {/* Items to receive */}
            <div className="space-y-4">
              <Label>{t('purchases.items')}</Label>

              <div className="space-y-2">
                {fields.map((field, index) => {
                  const watchedItem = watchItems[index]
                  const purchaseOrderItemId = watchedItem?.purchaseOrderItemId ?? field.purchaseOrderItemId
                  const remaining = remainingQuantities[purchaseOrderItemId] ?? 0
                  const item = items?.find((i) => i.id === purchaseOrderItemId)

                  return (
                    <div key={field.id} className="grid gap-4 p-4 bg-surface-subtle rounded-lg border border-line">
                      <div className="space-y-1 sm:col-span-2">
                        <Label>{t('purchases.product')}</Label>
                        <Input
                          value={item?.product_name ?? '—'}
                          readOnly
                          className="bg-surface-muted"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label>{t('purchases.quantityOrdered')}</Label>
                        <Input
                          type="number"
                          value={item?.quantity_ordered ?? 0}
                          readOnly
                          className="font-numeric bg-surface-muted"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label>{t('purchases.quantityReceived')}</Label>
                        <Input
                          type="number"
                          value={receivedQuantities[purchaseOrderItemId] ?? 0}
                          readOnly
                          className="font-numeric bg-surface-muted"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label>{t('purchases.remaining')}</Label>
                        <Input
                          type="number"
                          value={remaining}
                          readOnly
                          className="font-numeric font-bold bg-surface-muted text-brand"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`items.${index}.quantity`}>{t('purchases.quantityToReceive')} <span className="text-danger-text">*</span></Label>
                        <Input
                          id={`items.${index}.quantity`}
                          type="number"
                          step="0.001"
                          min="0"
                          max={remaining}
                          className="font-numeric"
                          {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                        />
                        {errors.items?.[index]?.quantity ? (
                          <p className="text-[12px] font-medium text-danger-text">{errors.items[index].quantity.message}</p>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`items.${index}.unitCost`}>{t('purchases.unitCost')} <span className="text-danger-text">*</span></Label>
                        <Input
                          id={`items.${index}.unitCost`}
                          type="number"
                          step="0.01"
                          min="0"
                          className="font-numeric"
                          {...register(`items.${index}.unitCost`, { valueAsNumber: true })}
                        />
                        {errors.items?.[index]?.unitCost ? (
                          <p className="text-[12px] font-medium text-danger-text">{errors.items[index].unitCost.message}</p>
                        ) : null}
                      </div>

                      <div className="pt-2 border-t border-line">
                        <span className="text-[12px] font-medium text-ink-tertiary">
                          {t('purchases.lineTotal')}:{' '}
                          <span className="font-numeric text-ink">
                            {formatCurrency(Number(watchedItem?.quantity ?? 0) * Number(watchedItem?.unitCost ?? 0))}
                          </span>
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Idempotency key (hidden) */}
            <input type="hidden" {...register('idempotencyKey')} />

            {errors.root ? (
              <p className="text-[12px] font-medium text-danger-text">{errors.root.message}</p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <Link to={`/purchases/${id}`}>
                <Button variant="outline" type="button">
                  {t('common.cancel')}
                </Button>
              </Link>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('purchases.receiving') : t('purchases.receiveSubmit')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}