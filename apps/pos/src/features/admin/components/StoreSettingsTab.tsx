import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { storeSettingsSchema, type StoreSettingsInput } from '@storeops/validation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useAdminStoreSettings, useUpdateStoreSettings } from '../queries'

const defaultValues: StoreSettingsInput = {
  storeName: 'Ferretería',
  legalName: undefined,
  taxId: undefined,
  address: undefined,
  phone: undefined,
  email: undefined,
  currency: 'BOB',
  timezone: 'America/La_Paz',
  receiptFooter: undefined,
  managerDiscountPercent: 10,
  ivaPercent: 13,
  allowNegativeStock: false,
  billingMode: 'INTERNAL_ONLY',
  tipoComprobanteDefault: 'NOTA_VENTA_INTERNA',
  siatEnvironment: 'TEST',
  storefrontUrl: undefined,
}

export function StoreSettingsTab() {
  const { profile } = useAuth()
  const settingsQuery = useAdminStoreSettings()
  const updateSettings = useUpdateStoreSettings(profile?.id ?? null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StoreSettingsInput>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues,
  })

  const settings = settingsQuery.data
  const billingMode = watch('billingMode')

  useEffect(() => {
    if (!settings) return
    reset({
      storeName: settings.store_name,
      legalName: settings.legal_name ?? undefined,
      taxId: settings.tax_id ?? undefined,
      address: settings.address ?? undefined,
      phone: settings.phone ?? undefined,
      email: settings.email ?? undefined,
      currency: settings.currency,
      timezone: settings.timezone,
      receiptFooter: settings.receipt_footer ?? undefined,
      managerDiscountPercent: Number((Number(settings.manager_discount_limit) * 100).toFixed(2)),
      ivaPercent: Number((Number(settings.iva_rate) * 100).toFixed(2)),
      allowNegativeStock: settings.allow_negative_stock,
      billingMode: settings.billing_mode,
      tipoComprobanteDefault: settings.tipo_comprobante_default,
      siatEnvironment: settings.siat_environment,
      storefrontUrl: settings.storefront_url ?? undefined,
    })
  }, [settings, reset])

  useEffect(() => {
    if (billingMode === 'INTERNAL_ONLY') {
      setValue('tipoComprobanteDefault', 'NOTA_VENTA_INTERNA', { shouldValidate: true })
    }
  }, [billingMode, setValue])

  if (settingsQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (settingsQuery.error || !settings) {
    return <p className="text-[13px] text-danger-text">{t('admin.settings.error.load')}</p>
  }

  const onSubmit = handleSubmit(async (values) => {
    setSavedMessage(null)
    try {
      await updateSettings.mutateAsync(values)
      setSavedMessage(t('admin.settings.saved'))
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('admin.settings.error.save'),
      })
    }
  })

  return (
    <form className="space-y-6" onSubmit={onSubmit} noValidate>
      {savedMessage ? (
        <div className="rounded-[8px] border border-line bg-success-bg px-4 py-2.5 text-[12px] font-medium text-success-text">
          {savedMessage}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.settings.generalSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="storeName">
                {t('admin.settings.storeName')} <span className="text-danger-text">*</span>
              </Label>
              <Input id="storeName" {...register('storeName')} />
              {errors.storeName ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.storeName.message}</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="legalName">{t('admin.settings.legalName')}</Label>
              <Input id="legalName" {...register('legalName')} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="taxId">{t('admin.settings.taxId')}</Label>
              <Input id="taxId" className="font-numeric" {...register('taxId')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="phone">{t('admin.settings.phone')}</Label>
              <Input id="phone" {...register('phone')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">{t('admin.settings.email')}</Label>
              <Input id="email" type="email" {...register('email')} />
              {errors.email ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.email.message}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="address">{t('admin.settings.address')}</Label>
            <Input id="address" {...register('address')} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="receiptFooter">{t('admin.settings.receiptFooter')}</Label>
            <Textarea id="receiptFooter" rows={2} {...register('receiptFooter')} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.settings.storefrontSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="storefrontUrl">
              {t('admin.settings.storefrontUrl')} <span className="text-danger-text">*</span>
            </Label>
            <Input
              id="storefrontUrl"
              type="url"
              placeholder={t('admin.settings.storefrontUrlPlaceholder')}
              {...register('storefrontUrl')}
            />
            {errors.storefrontUrl ? (
              <p className="text-[12px] font-medium text-danger-text">{errors.storefrontUrl.message}</p>
            ) : null}
            <p className="text-[12px] text-ink-tertiary">{t('admin.settings.storefrontUrlHint')}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.settings.operationSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-line bg-surface-subtle px-3.5 py-2.5">
            <span className="text-[12px] font-medium text-ink-secondary">
              {t('admin.settings.valuationLabel')}
            </span>
            <Badge variant="accent">{t('admin.settings.valuationLocked')}</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="currency">{t('admin.settings.currency')}</Label>
              <Input id="currency" className="font-numeric uppercase" {...register('currency')} />
              {errors.currency ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.currency.message}</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="timezone">{t('admin.settings.timezone')}</Label>
              <Input id="timezone" {...register('timezone')} />
              {errors.timezone ? (
                <p className="text-[12px] font-medium text-danger-text">{errors.timezone.message}</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="managerDiscountPercent">
                {t('admin.settings.managerDiscountPercent')}
              </Label>
              <Input
                id="managerDiscountPercent"
                type="number"
                step="0.01"
                min="0"
                max="100"
                className="font-numeric"
                {...register('managerDiscountPercent', { valueAsNumber: true })}
              />
              {errors.managerDiscountPercent ? (
                <p className="text-[12px] font-medium text-danger-text">
                  {errors.managerDiscountPercent.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="ivaPercent">{t('admin.settings.ivaPercent')}</Label>
              <Input
                id="ivaPercent"
                type="number"
                step="0.01"
                min="0"
                max="99.99"
                className="font-numeric"
                {...register('ivaPercent', { valueAsNumber: true })}
              />
              {errors.ivaPercent ? (
                <p className="text-[12px] font-medium text-danger-text">
                  {errors.ivaPercent.message}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <Label
              htmlFor="allowNegativeStock"
              className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink-tertiary"
            >
              <input
                id="allowNegativeStock"
                type="checkbox"
                className="size-4 rounded border-line-control accent-brand"
                {...register('allowNegativeStock')}
              />
              {t('admin.settings.allowNegativeStock')}
            </Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.settings.billingSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="billingMode">{t('admin.settings.billingMode')}</Label>
              <Select id="billingMode" {...register('billingMode')}>
                <option value="INTERNAL_ONLY">
                  {t('admin.settings.billingMode.INTERNAL_ONLY')}
                </option>
                <option value="SIAT">{t('admin.settings.billingMode.SIAT')}</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tipoComprobanteDefault">
                {t('admin.settings.defaultComprobante')}
              </Label>
              <Select
                id="tipoComprobanteDefault"
                disabled={billingMode === 'INTERNAL_ONLY'}
                {...register('tipoComprobanteDefault')}
              >
                <option value="NOTA_VENTA_INTERNA">
                  {t('admin.settings.comprobante.NOTA_VENTA_INTERNA')}
                </option>
                <option value="FACTURA_SIAT">
                  {t('admin.settings.comprobante.FACTURA_SIAT')}
                </option>
              </Select>
              {errors.tipoComprobanteDefault ? (
                <p className="text-[12px] font-medium text-danger-text">
                  {errors.tipoComprobanteDefault.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="siatEnvironment">{t('admin.settings.siatEnvironment')}</Label>
              <Select id="siatEnvironment" {...register('siatEnvironment')}>
                <option value="TEST">{t('admin.settings.siatEnvironment.TEST')}</option>
                <option value="PRODUCTION">
                  {t('admin.settings.siatEnvironment.PRODUCTION')}
                </option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {errors.root ? (
        <p className="text-[12px] font-medium text-danger-text">{errors.root.message}</p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('admin.settings.saving') : t('admin.settings.save')}
        </Button>
      </div>
    </form>
  )
}
