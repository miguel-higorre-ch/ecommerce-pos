import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supplierSchema, type SupplierInput } from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { useCreateSupplier, useSupplier, useUpdateSupplier } from './queries'

const emptySupplier: SupplierInput = {
  name: '',
  contactName: undefined,
  phone: undefined,
  email: undefined,
  address: undefined,
  taxId: undefined,
  notes: undefined,
  isActive: true,
}

const nullify = (value: string | null | undefined): string | undefined =>
  value == null || value === '' ? undefined : value

export function SupplierFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const supplierQuery = useSupplier(id)
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier(id)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SupplierInput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: emptySupplier,
  })

  const supplier = supplierQuery.data
  useEffect(() => {
    if (!supplier) return
    reset({
      name: supplier.name,
      contactName: supplier.contact_name ?? undefined,
      phone: supplier.phone ?? undefined,
      email: supplier.email ?? undefined,
      address: supplier.address ?? undefined,
      taxId: supplier.tax_id ?? undefined,
      notes: supplier.notes ?? undefined,
      isActive: supplier.is_active,
    })
  }, [supplier, reset])

  if (isEdit && supplierQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (isEdit && !supplierQuery.isLoading && !supplier) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('suppliers.notFound')}</p>
        <Link to="/suppliers">
          <Button variant="outline">{t('suppliers.back')}</Button>
        </Link>
      </div>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    const payload: SupplierInput = {
      name: values.name,
      contactName: nullify(values.contactName),
      phone: nullify(values.phone),
      email: nullify(values.email),
      address: nullify(values.address),
      taxId: nullify(values.taxId),
      notes: nullify(values.notes),
      isActive: values.isActive,
    }

    try {
      if (isEdit && id) {
        await updateSupplier.mutateAsync(payload)
        navigate(`/suppliers/${id}`)
      } else {
        const created = await createSupplier.mutateAsync(payload)
        navigate(`/suppliers/${created.id}`)
      }
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('suppliers.error.save'),
      })
    }
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="COMPRAS / PROVEEDOR"
        title={isEdit ? t('suppliers.editTitle') : t('suppliers.new')}
        subtitle={t('suppliers.subtitle')}
        actions={
          <>
            <Link to={isEdit && id ? `/suppliers/${id}` : '/suppliers'}>
              <Button variant="outline" type="button">
                {t('common.cancel')}
              </Button>
            </Link>
            <Button type="submit" form="supplier-form" disabled={isSubmitting}>
              {isSubmitting ? t('suppliers.saving') : (isEdit ? t('purchases.saveChanges') : t('suppliers.save'))}
            </Button>
          </>
        }
      />

      <Card>
        <CardContent>
          <form id="supplier-form" className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-1">
              <Label htmlFor="name">{t('suppliers.name')} <span className="text-danger-text">*</span></Label>
              <Input id="name" {...register('name')} placeholder="Proveedor S.A." />
              {errors.name ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="contactName">{t('suppliers.contact')}</Label>
                <Input id="contactName" {...register('contactName')} placeholder="Juan Pérez" />
                {errors.contactName ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.contactName.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="phone">{t('suppliers.phone')}</Label>
                <Input id="phone" {...register('phone')} placeholder="+54 9 11 1234-5678" />
                {errors.phone ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.phone.message}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="email">{t('suppliers.email')}</Label>
                <Input id="email" type="email" {...register('email')} placeholder="contacto@proveedor.com" />
                {errors.email ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.email.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="taxId">{t('suppliers.taxId')}</Label>
                <Input id="taxId" {...register('taxId')} placeholder="I-00-0000000-0" />
                {errors.taxId ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.taxId.message}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="address">{t('suppliers.address')}</Label>
              <Input id="address" {...register('address')} placeholder="Calle Falsa 123" />
              {errors.address ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.address.message}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="notes">{t('suppliers.notes')}</Label>
              <Textarea id="notes" {...register('notes')} placeholder="Observaciones..." rows={3} />
              {errors.notes ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.notes.message}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="isActive" className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink-tertiary">
                <input
                  type="checkbox"
                  id="isActive"
                  className="size-4 rounded border-line-control accent-brand"
                  {...register('isActive')}
                />
                {t('suppliers.active')}
              </Label>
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