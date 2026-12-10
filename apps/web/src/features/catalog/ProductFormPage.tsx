import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { can } from '@storeops/shared'
import { productSchema, type ProductFormInput } from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useCreateProduct, useProduct, useReferenceData, useUpdateProduct } from './queries'
import type { ProductInput } from './types'

const emptyProduct: ProductFormInput = {
  sku: '',
  name: '',
  barcode: undefined,
  description: undefined,
  category_id: null,
  brand_id: null,
  unit_id: '',
  cost_price: 0,
  sale_price: 0,
  minimum_stock: 0,
  is_active: true,
}

const nullify = (value: string | null | undefined): string | null =>
  value === undefined || value === '' ? null : value

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { role } = useAuth()
  const productQuery = useProduct(id)
  const reference = useReferenceData()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct(id ?? '')

  const canEditCost = can(role, 'products.editCost')
  const canDeactivate = can(role, 'products.deactivate')

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormInput>({
    resolver: zodResolver(productSchema),
    defaultValues: emptyProduct,
  })

  const product = productQuery.data
  useEffect(() => {
    if (!product) return
    reset({
      sku: product.sku,
      name: product.name,
      barcode: product.barcode ?? undefined,
      description: product.description ?? undefined,
      category_id: product.category_id,
      brand_id: product.brand_id,
      unit_id: product.unit_id,
      cost_price: product.cost_price,
      sale_price: product.sale_price,
      minimum_stock: product.minimum_stock,
      is_active: product.is_active,
    })
  }, [product, reset])

  if (isEdit && productQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (isEdit && !productQuery.isLoading && !product) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('catalog.detail.notFound')}</p>
        <Link to="/products">
          <Button variant="outline">{t('catalog.detail.back')}</Button>
        </Link>
      </div>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    const payload: ProductInput = {
      sku: values.sku,
      name: values.name,
      barcode: nullify(values.barcode),
      description: nullify(values.description),
      category_id: nullify(values.category_id),
      brand_id: nullify(values.brand_id),
      unit_id: values.unit_id,
      cost_price: canEditCost ? values.cost_price : (product?.cost_price ?? 0),
      sale_price: canEditCost ? values.sale_price : (product?.sale_price ?? 0),
      minimum_stock: values.minimum_stock,
      is_active: canDeactivate ? values.is_active : (product?.is_active ?? true),
    }

    try {
      if (isEdit && id) {
        await updateProduct.mutateAsync(payload)
        navigate(`/products/${id}`)
      } else {
        const created = await createProduct.mutateAsync(payload)
        navigate(`/products/${created.id}`)
      }
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('catalog.error.save'),
      })
    }
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">CATÁLOGO / PRODUCTO</p>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
          {isEdit ? t('catalog.form.editTitle') : t('catalog.form.newTitle')}
        </h1>
        <p className="text-[13px] text-ink-secondary">{t('catalog.products.subtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? t('catalog.form.editTitle') : t('catalog.form.newTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="sku">{t('catalog.form.sku')}</Label>
                <Input id="sku" {...register('sku')} />
                {errors.sku ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.sku.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="barcode">{t('catalog.form.barcode')}</Label>
                <Input id="barcode" {...register('barcode')} />
                {errors.barcode ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.barcode.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="name">{t('catalog.form.name')}</Label>
              <Input id="name" {...register('name')} />
              {errors.name ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="description">{t('catalog.form.description')}</Label>
              <Textarea id="description" {...register('description')} />
              {errors.description ? (
                <p className="text-[12px] font-medium text-danger-text">
                  {errors.description.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="category_id">{t('catalog.form.category')}</Label>
                <Select id="category_id" {...register('category_id')}>
                  <option value="">{t('catalog.form.none')}</option>
                  {(reference.data?.categories ?? []).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="brand_id">{t('catalog.form.brand')}</Label>
                <Select id="brand_id" {...register('brand_id')}>
                  <option value="">{t('catalog.form.none')}</option>
                  {(reference.data?.brands ?? []).map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="unit_id">{t('catalog.form.unit')}</Label>
                <Select id="unit_id" {...register('unit_id')}>
                  <option value="">{t('catalog.form.selectUnit')}</option>
                  {(reference.data?.units ?? []).map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.abbreviation})
                    </option>
                  ))}
                </Select>
                {errors.unit_id ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.unit_id.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="cost_price">{t('catalog.form.costPrice')}</Label>
                <Input
                  id="cost_price"
                  className="font-numeric"
                  type="number"
                  step="0.01"
                  min="0"
                  readOnly={!canEditCost}
                  {...register('cost_price', { valueAsNumber: true })}
                />
                {errors.cost_price ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.cost_price.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="sale_price">{t('catalog.form.salePrice')}</Label>
                <Input
                  id="sale_price"
                  className="font-numeric"
                  type="number"
                  step="0.01"
                  min="0"
                  readOnly={!canEditCost}
                  {...register('sale_price', { valueAsNumber: true })}
                />
                {errors.sale_price ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.sale_price.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="minimum_stock">{t('catalog.form.minimumStock')}</Label>
                <Input
                  id="minimum_stock"
                  className="font-numeric"
                  type="number"
                  step="0.001"
                  min="0"
                  {...register('minimum_stock', { valueAsNumber: true })}
                />
                {errors.minimum_stock ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.minimum_stock.message}
                  </p>
                ) : null}
              </div>
            </div>

            {!canEditCost ? (
              <p className="text-[12px] text-ink-secondary">{t('catalog.form.readonlyPrices')}</p>
            ) : null}

            {canDeactivate ? (
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink-tertiary">
                <input
                  type="checkbox"
                  className="size-4 rounded border-line-control accent-brand"
                  {...register('is_active')}
                />
                {t('catalog.form.active')}
              </label>
            ) : null}

            {errors.root ? (
              <p className="text-[12px] font-medium text-danger-text">{errors.root.message}</p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <Link to={isEdit && id ? `/products/${id}` : '/products'}>
                <Button variant="outline" type="button">
                  {t('catalog.form.cancel')}
                </Button>
              </Link>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('catalog.form.saving') : t('catalog.form.save')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
