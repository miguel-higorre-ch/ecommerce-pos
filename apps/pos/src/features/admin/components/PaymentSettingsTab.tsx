import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import {
  CHECKOUT_PAYMENT_METHODS,
  storefrontPaymentSettingsSchema,
  type CheckoutPaymentMethod,
  type StorefrontPaymentSettingsInput,
} from '@storeops/validation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { t, type MessageKey } from '@/lib/i18n'
import { uploadPaymentQrImage } from '../api'
import { useSaveStorefrontPaymentSettings, useStorefrontPaymentSettings } from '../queries'

const PAYMENT_METHOD_COPY: Record<
  CheckoutPaymentMethod,
  { label: MessageKey; description: MessageKey }
> = {
  manual_qr: {
    label: 'admin.payments.method.manual_qr',
    description: 'admin.payments.method.manual_qrDescription',
  },
  manual_transfer: {
    label: 'admin.payments.method.manual_transfer',
    description: 'admin.payments.method.manual_transferDescription',
  },
  pay_at_store: {
    label: 'admin.payments.method.pay_at_store',
    description: 'admin.payments.method.pay_at_storeDescription',
  },
}

const QR_ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const QR_MAX_FILE_SIZE = 2 * 1024 * 1024

const defaultValues: StorefrontPaymentSettingsInput = {
  paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
  bankAccounts: [],
  qrImagePath: '',
  pickupAddress: '',
  whatsappNumber: '',
}

function arrayErrorMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const record = error as { message?: unknown; root?: { message?: unknown } }
  if (typeof record.root?.message === 'string') return record.root.message
  return typeof record.message === 'string' ? record.message : undefined
}

export function PaymentSettingsTab() {
  const settingsQuery = useStorefrontPaymentSettings()
  const saveSettings = useSaveStorefrontPaymentSettings()
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    clearErrors,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<StorefrontPaymentSettingsInput>({
    resolver: zodResolver(storefrontPaymentSettingsSchema),
    defaultValues,
  })

  const {
    fields: accountFields,
    append: appendAccount,
    remove: removeAccount,
  } = useFieldArray({
    control,
    name: 'bankAccounts',
  })

  const settings = settingsQuery.data
  const qrImagePath = watch('qrImagePath')

  useEffect(() => {
    if (!settings) return
    reset(settings)
  }, [settings, reset])

  if (settingsQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (settingsQuery.error || !settings) {
    return <p className="text-[13px] text-danger-text">{t('admin.payments.error.load')}</p>
  }

  const handleQrFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    setUploadError(null)
    setSavedMessage(null)

    if (!QR_ACCEPTED_TYPES.includes(file.type)) {
      setUploadError(t('admin.payments.qrErrorType'))
      input.value = ''
      return
    }

    if (file.size > QR_MAX_FILE_SIZE) {
      setUploadError(t('admin.payments.qrErrorSize'))
      input.value = ''
      return
    }

    setUploading(true)
    try {
      const url = await uploadPaymentQrImage(file)
      setValue('qrImagePath', url, { shouldDirty: true })
      clearErrors('qrImagePath')
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : t('admin.payments.qrErrorUpload'),
      )
    } finally {
      setUploading(false)
      input.value = ''
    }
  }

  const handleRemoveQr = () => {
    setUploadError(null)
    setSavedMessage(null)
    setValue('qrImagePath', '', { shouldDirty: true })
    clearErrors('qrImagePath')
  }

  const onSubmit = handleSubmit(async (values) => {
    setSavedMessage(null)
    clearErrors('root')
    try {
      await saveSettings.mutateAsync(values)
      setSavedMessage(t('admin.payments.saved'))
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : t('admin.payments.error.save'),
      })
    }
  })

  const methodsError = arrayErrorMessage(errors.paymentMethodsEnabled)
  const bankAccountsError = arrayErrorMessage(errors.bankAccounts)

  return (
    <form className="space-y-6" onSubmit={onSubmit} noValidate>
      {savedMessage ? (
        <div className="rounded-[8px] border border-line bg-success-bg px-4 py-2.5 text-[12px] font-medium text-success-text">
          {savedMessage}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.payments.methodsSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[12px] text-ink-secondary">{t('admin.payments.methodsHint')}</p>
          {CHECKOUT_PAYMENT_METHODS.map((method) => {
            const copy = PAYMENT_METHOD_COPY[method]
            return (
              <label
                key={method}
                className="flex cursor-pointer items-start gap-3 rounded-[8px] border border-line bg-surface px-3.5 py-3"
              >
                <input
                  type="checkbox"
                  value={method}
                  className="mt-0.5 size-4 rounded border-line-control accent-brand"
                  {...register('paymentMethodsEnabled')}
                />
                <span className="space-y-0.5">
                  <span className="block text-[13px] font-semibold text-ink">
                    {t(copy.label)}
                  </span>
                  <span className="block text-[12px] text-ink-secondary">
                    {t(copy.description)}
                  </span>
                </span>
              </label>
            )
          })}
          {methodsError ? (
            <p className="text-[12px] font-medium text-danger-text">{methodsError}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.payments.qrSection')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {qrImagePath ? (
            <div className="flex flex-wrap items-start gap-4">
              <img
                src={qrImagePath}
                alt={t('admin.payments.qrPreviewAlt')}
                className="max-h-56 max-w-full rounded-[8px] border border-line bg-surface object-contain p-2"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRemoveQr}
                disabled={uploading}
              >
                {t('admin.payments.qrRemove')}
              </Button>
            </div>
          ) : (
            <p className="text-[13px] text-ink-secondary">{t('admin.payments.qrEmpty')}</p>
          )}

          <div className="space-y-1">
            <Label htmlFor="qrFile">{t('admin.payments.qrLabel')}</Label>
            <input
              id="qrFile"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(event) => {
                void handleQrFile(event)
              }}
              className="block w-full cursor-pointer rounded-[7px] border border-line bg-surface px-3 py-2 text-[12px] text-ink-secondary file:mr-3 file:cursor-pointer file:rounded-[6px] file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-brand-ink disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="text-[12px] text-ink-tertiary">{t('admin.payments.qrHint')}</p>
            {uploading ? (
              <p className="text-[12px] font-medium text-ink-secondary">
                {t('admin.payments.qrUploading')}
              </p>
            ) : null}
            {uploadError ? (
              <p role="alert" className="text-[12px] font-medium text-danger-text">
                {uploadError}
              </p>
            ) : null}
            {errors.qrImagePath?.message ? (
              <p className="text-[12px] font-medium text-danger-text">
                {errors.qrImagePath.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t('admin.payments.accountsSection')}</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                appendAccount({
                  name: '',
                  accountType: 'checking',
                  accountNumber: '',
                  holderName: '',
                  holderCi: '',
                })
              }
            >
              {t('admin.payments.accountAdd')}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {accountFields.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">
              {t('admin.payments.accountsEmpty')}
            </p>
          ) : null}

          {accountFields.map((field, index) => {
            const fieldErrors = errors.bankAccounts?.[index]
            return (
              <div
                key={field.id}
                className="space-y-3 rounded-[8px] border border-line bg-surface-subtle p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-ink-secondary">
                    {t('admin.payments.accountTitle')} {index + 1}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAccount(index)}
                  >
                    {t('admin.payments.accountRemove')}
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor={`bankAccounts.${index}.name`}>
                      {t('admin.payments.account.name')}{' '}
                      <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id={`bankAccounts.${index}.name`}
                      {...register(`bankAccounts.${index}.name`)}
                    />
                    {fieldErrors?.name?.message ? (
                      <p className="text-[12px] font-medium text-danger-text">
                        {fieldErrors.name.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`bankAccounts.${index}.accountType`}>
                      {t('admin.payments.account.type')}
                    </Label>
                    <Select
                      id={`bankAccounts.${index}.accountType`}
                      {...register(`bankAccounts.${index}.accountType`)}
                    >
                      <option value="checking">
                        {t('admin.payments.account.type.checking')}
                      </option>
                      <option value="savings">
                        {t('admin.payments.account.type.savings')}
                      </option>
                    </Select>
                    {fieldErrors?.accountType?.message ? (
                      <p className="text-[12px] font-medium text-danger-text">
                        {fieldErrors.accountType.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`bankAccounts.${index}.accountNumber`}>
                      {t('admin.payments.account.number')}{' '}
                      <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id={`bankAccounts.${index}.accountNumber`}
                      className="font-numeric"
                      {...register(`bankAccounts.${index}.accountNumber`)}
                    />
                    {fieldErrors?.accountNumber?.message ? (
                      <p className="text-[12px] font-medium text-danger-text">
                        {fieldErrors.accountNumber.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`bankAccounts.${index}.holderName`}>
                      {t('admin.payments.account.holderName')}{' '}
                      <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id={`bankAccounts.${index}.holderName`}
                      {...register(`bankAccounts.${index}.holderName`)}
                    />
                    {fieldErrors?.holderName?.message ? (
                      <p className="text-[12px] font-medium text-danger-text">
                        {fieldErrors.holderName.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`bankAccounts.${index}.holderCi`}>
                      {t('admin.payments.account.holderCi')}{' '}
                      <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id={`bankAccounts.${index}.holderCi`}
                      className="font-numeric"
                      {...register(`bankAccounts.${index}.holderCi`)}
                    />
                    {fieldErrors?.holderCi?.message ? (
                      <p className="text-[12px] font-medium text-danger-text">
                        {fieldErrors.holderCi.message}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            )
          })}

          {bankAccountsError ? (
            <p className="text-[12px] font-medium text-danger-text">{bankAccountsError}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.payments.pickupSection')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="pickupAddress">
              {t('admin.payments.pickupAddress')}{' '}
              <span className="text-danger-text">*</span>
            </Label>
            <Input id="pickupAddress" {...register('pickupAddress')} />
            {errors.pickupAddress?.message ? (
              <p className="text-[12px] font-medium text-danger-text">
                {errors.pickupAddress.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <Label htmlFor="whatsappNumber">{t('admin.payments.whatsappNumber')}</Label>
            <Input
              id="whatsappNumber"
              type="tel"
              placeholder="+59171234567"
              {...register('whatsappNumber')}
            />
            <p className="text-[12px] text-ink-tertiary">{t('admin.payments.whatsappHint')}</p>
            {errors.whatsappNumber?.message ? (
              <p className="text-[12px] font-medium text-danger-text">
                {errors.whatsappNumber.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {errors.root ? (
        <p className="text-[12px] font-medium text-danger-text">{errors.root.message}</p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting || uploading}>
          {isSubmitting ? t('admin.payments.saving') : t('admin.payments.save')}
        </Button>
      </div>
    </form>
  )
}
