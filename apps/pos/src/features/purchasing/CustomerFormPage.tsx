import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { customerSchema, type CustomerInput } from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { useCreateCustomer, useCustomer, useUpdateCustomer } from './queries'

const emptyCustomer: CustomerInput = {
  name: '',
  docType: 'CI',
  docNumber: undefined,
  email: undefined,
  phone: undefined,
  address: undefined,
  notes: undefined,
  isActive: true,
}

const nullify = (value: string | null | undefined): string | undefined =>
  value == null || value === '' ? undefined : value

export function CustomerFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const customerQuery = useCustomer(id)
  const createCustomer = useCreateCustomer()
  const updateCustomer = useUpdateCustomer(id)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: emptyCustomer,
  })

  const customer = customerQuery.data
  useEffect(() => {
    if (!customer) return
    reset({
      name: customer.name,
      docType: customer.doc_type ?? undefined,
      docNumber: customer.doc_number ?? undefined,
      email: customer.email ?? undefined,
      phone: customer.phone ?? undefined,
      address: customer.address ?? undefined,
      notes: customer.notes ?? undefined,
      isActive: customer.is_active,
    })
  }, [customer, reset])

  if (isEdit && customerQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (isEdit && !customerQuery.isLoading && !customer) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('customers.notFound')}</p>
        <Link to="/customers">
          <Button variant="outline">{t('customers.back')}</Button>
        </Link>
      </div>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    const payload: CustomerInput = {
      name: values.name,
      docType: nullify(values.docType),
      docNumber: nullify(values.docNumber),
      email: nullify(values.email),
      phone: nullify(values.phone),
      address: nullify(values.address),
      notes: nullify(values.notes),
      isActive: values.isActive,
    }

    try {
      if (isEdit && id) {
        await updateCustomer.mutateAsync(payload)
        navigate(`/customers/${id}`)
      } else {
        const created = await createCustomer.mutateAsync(payload)
        navigate(`/customers/${created.id}`)
      }
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('customers.error.save'),
      })
    }
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="CLIENTES / CLIENTE"
        title={isEdit ? t('customers.editTitle') : t('customers.new')}
        subtitle={t('customers.subtitle')}
        actions={
          <>
            <Link to={isEdit && id ? `/customers/${id}` : '/customers'}>
              <Button variant="outline" type="button">
                {t('common.cancel')}
              </Button>
            </Link>
            <Button type="submit" form="customer-form" disabled={isSubmitting}>
              {isSubmitting ? t('customers.saving') : (isEdit ? t('customers.save') : t('customers.save'))}
            </Button>
          </>
        }
      />

      <Card>
        <CardContent>
          <form id="customer-form" className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-1">
              <Label htmlFor="name">{t('customers.name')} <span className="text-danger-text">*</span></Label>
              <Input id="name" {...register('name')} placeholder="Juan Pérez" />
              {errors.name ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="docType">{t('customers.docType')}</Label>
                <Select id="docType" {...register('docType')}>
                  <option value="CI">CI</option>
                  <option value="NIT">NIT</option>
                  <option value="PASSPORT">Pasaporte</option>
                  <option value="FOREIGN_ID">Doc. extranjero</option>
                  <option value="OTHER">Otro</option>
                </Select>
                {errors.docType ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.docType.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="docNumber">{t('customers.docNumber')}</Label>
                <Input id="docNumber" {...register('docNumber')} placeholder="12345678" />
                {errors.docNumber ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.docNumber.message}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="email">{t('customers.email')}</Label>
                <Input id="email" type="email" {...register('email')} placeholder="cliente@email.com" />
                {errors.email ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.email.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="phone">{t('customers.phone')}</Label>
                <Input id="phone" {...register('phone')} placeholder="+54 9 11 1234-5678" />
                {errors.phone ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.phone.message}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="address">{t('customers.address')}</Label>
              <Input id="address" {...register('address')} placeholder="Calle Falsa 123" />
              {errors.address ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.address.message}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="notes">{t('customers.notes')}</Label>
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
                {t('customers.active')}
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