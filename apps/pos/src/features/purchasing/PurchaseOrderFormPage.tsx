import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { purchaseOrderSchema, type PurchaseOrderInput } from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { useSuppliers } from './queries'
import { useProducts, useReferenceData } from '@/features/catalog/queries'
import { useCreatePurchaseOrder, usePurchaseOrder, usePurchaseOrderItems, useUpdatePurchaseOrder } from './queries'

const emptyPurchaseOrder: PurchaseOrderInput = {
  supplierId: '',
  supplierReference: undefined,
  notes: undefined,
  items: [
    {
      productId: '',
      quantityOrdered: 1,
      unitCost: 0,
    },
  ],
}

const nullify = (value: string | null | undefined): string | undefined =>
  value == null || value === '' ? undefined : value

export function PurchaseOrderFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { data: suppliers } = useSuppliers()
  const { data: products } = useProducts()
  const { data: referenceData } = useReferenceData()
  const purchaseOrderQuery = usePurchaseOrder(id)
  const purchaseOrderItemsQuery = usePurchaseOrderItems(id)
  const createPurchaseOrder = useCreatePurchaseOrder()
  const updatePurchaseOrder = useUpdatePurchaseOrder(id)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<PurchaseOrderInput>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: emptyPurchaseOrder,
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  const purchaseOrder = purchaseOrderQuery.data
  const purchaseOrderItems = purchaseOrderItemsQuery.data

  useEffect(() => {
    if (!purchaseOrder || !purchaseOrderItems) return
    reset({
      supplierId: purchaseOrder.supplier_id,
      supplierReference: purchaseOrder.supplier_reference ?? undefined,
      notes: purchaseOrder.notes ?? undefined,
      items: purchaseOrderItems.map((item) => ({
        productId: item.product_id,
        quantityOrdered: item.quantity_ordered,
        unitCost: item.unit_cost,
      })),
    })
  }, [purchaseOrder, purchaseOrderItems, reset])

  if (isEdit && purchaseOrderQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (isEdit && !purchaseOrderQuery.isLoading && !purchaseOrder) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('purchases.notFound')}</p>
        <Link to="/purchases">
          <Button variant="outline">{t('purchases.back')}</Button>
        </Link>
      </div>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    const payload: PurchaseOrderInput = {
      supplierId: values.supplierId,
      supplierReference: nullify(values.supplierReference),
      notes: nullify(values.notes),
      items: values.items.map((item) => ({
        productId: item.productId,
        quantityOrdered: item.quantityOrdered,
        unitCost: item.unitCost,
      })),
    }

    try {
      if (isEdit && id) {
        await updatePurchaseOrder.mutateAsync(payload)
        navigate(`/purchases/${id as string}`)
      } else {
        const createdId = await createPurchaseOrder.mutateAsync(payload)
        navigate(`/purchases/${createdId}`)
      }
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('purchases.error.save'),
      })
    }
  })

  const watchItems = watch('items')
  const units = referenceData?.units ?? []
  const quantityStepFor = (productId: string | undefined) => {
    const selectedProduct = products?.find((product) => product.id === productId)
    const selectedUnit = units.find((unit) => unit.id === selectedProduct?.unit_id)
    return selectedUnit?.allows_fraction ? '0.001' : '1'
  }

  // Calculate line totals
  const lineTotals = watchItems.map((item) => {
    const qty = item.quantityOrdered ?? 0
    const cost = item.unitCost ?? 0
    return qty * cost
  })

  const grandTotal = lineTotals.reduce((sum, total) => sum + total, 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="COMPRAS / ORDEN"
        title={isEdit ? t('purchases.editTitle') : t('purchases.newTitle')}
        subtitle={t('purchases.subtitle')}
        actions={
          <>
            <Link to={isEdit && id ? `/purchases/${id}` : '/purchases'}>
              <Button variant="outline" type="button">
                {t('common.cancel')}
              </Button>
            </Link>
            <Button type="submit" form="purchase-order-form" disabled={isSubmitting}>
              {isSubmitting
                ? t('purchases.saving')
                : isEdit
                  ? t('purchases.saveChanges')
                  : t('purchases.saveDraft')}
            </Button>
          </>
        }
      />

      <Card>
        <CardContent>
          <form id="purchase-order-form" className="space-y-4" onSubmit={onSubmit} noValidate>
            {/* Supplier and Reference */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="supplierId">{t('purchases.supplier')} <span className="text-danger-text">*</span></Label>
                <Select id="supplierId" {...register('supplierId')}>
                  <option value="">{t('purchases.supplier')}</option>
                  {(suppliers ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                {errors.supplierId ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.supplierId.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="supplierReference">{t('purchases.supplierReference')}</Label>
                <Input id="supplierReference" {...register('supplierReference')} placeholder={t('purchases.referencePlaceholder')} />
                {errors.supplierReference ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.supplierReference.message}</p>
                ) : null}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <Label htmlFor="notes">{t('purchases.notes')}</Label>
              <Textarea id="notes" {...register('notes')} placeholder="Observaciones..." rows={3} />
              {errors.notes ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.notes.message}</p>
              ) : null}
            </div>

            {/* Items */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>{t('purchases.items')}</Label>
                <Button type="button" variant="outline" size="sm" onClick={() => append({ productId: '', quantityOrdered: 1, unitCost: 0 })}>
                  {t('purchases.addItem')}
                </Button>
              </div>

              <div className="space-y-2">
                {fields.map((field, index) => (
                  <div key={field.id} className="grid gap-4 p-4 bg-surface-subtle rounded-lg border border-line">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink">{t('purchases.items')} {index + 1}</span>
                      {fields.length > 1 && (
                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </Button>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-4">
                      {/* Product */}
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor={`items.${index}.productId`}>{t('purchases.product')} <span className="text-danger-text">*</span></Label>
                        <Select id={`items.${index}.productId`} {...register(`items.${index}.productId`)}>
                          <option value="">{t('purchases.selectProduct')}</option>
                          {(products ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </Select>
                        {errors.items?.[index]?.productId ? (
                          <p className="text-[12px] font-medium text-danger-text">{errors.items[index].productId.message}</p>
                        ) : null}
                      </div>

                      {/* Quantity */}
                      <div className="space-y-1">
                        <Label htmlFor={`items.${index}.quantityOrdered`}>{t('purchases.quantityOrdered')} <span className="text-danger-text">*</span></Label>
                        <Input
                          id={`items.${index}.quantityOrdered`}
                          type="number"
                          step={quantityStepFor(watchItems[index]?.productId)}
                          min={quantityStepFor(watchItems[index]?.productId)}
                          className="font-numeric"
                          {...register(`items.${index}.quantityOrdered`, { valueAsNumber: true })}
                        />
                        {errors.items?.[index]?.quantityOrdered ? (
                          <p className="text-[12px] font-medium text-danger-text">{errors.items[index].quantityOrdered.message}</p>
                        ) : null}
                      </div>

                      {/* Unit Cost */}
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
                    </div>

                    {/* Line Total */}
                    <div className="pt-2 border-t border-line">
                      <span className="text-[12px] font-medium text-ink-tertiary">
                        {t('purchases.lineTotal')}: <span className="font-numeric text-ink">{lineTotals[index]?.toFixed(2) || '0.00'}</span> Bs
                      </span>
                    </div>
                  </div>
                ))}

                {fields.length === 0 && (
                  <p className="text-center text-[13px] text-ink-secondary py-8">{t('purchases.addItem')}</p>
                )}
              </div>
            </div>

            {/* Grand Total */}
            <div className="pt-4 border-t border-line">
              <div className="flex justify-end">
                <div className="text-right">
                  <p className="text-[12px] text-ink-tertiary">{t('purchases.total')}</p>
                  <p className="text-[24px] font-bold font-numeric text-ink">{grandTotal.toFixed(2)} Bs</p>
                </div>
              </div>
            </div>

            {errors.root ? (
              <p className="text-[12px] font-medium text-danger-text">{errors.root.message}</p>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
