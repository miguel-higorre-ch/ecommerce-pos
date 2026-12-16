import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import {
  CHECKOUT_DOC_TYPES,
  checkoutFormSchema,
  type CheckoutDocType,
  type CheckoutFormValues,
} from '@storeops/validation'
import type { CartItem, CartTotals } from '../../lib/cart'
import CaptchaField from './CaptchaField'
import type { CheckoutError, CheckoutIssue } from './errors'
import { getPaymentMethodDescription, getPaymentMethodLabel } from './paymentMethods'

const DOC_TYPE_LABELS: Record<CheckoutDocType, string> = {
  CI: 'Cédula de identidad',
  NIT: 'NIT',
  PASSPORT: 'Pasaporte',
  FOREIGN_ID: 'Documento de extranjería',
  OTHER: 'Otro documento',
}

const inputClass =
  'block min-h-11 w-full rounded-md border border-line-strong bg-white px-3 py-2 text-ink shadow-sm outline-none transition focus:border-accent-border-strong focus:ring-2 focus:ring-focus/20 aria-[invalid=true]:border-danger'

interface FieldErrorProps {
  id: string
  message?: string
}

function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null

  return (
    <p id={id} className="mt-1 text-sm text-red-600" role="alert">
      {message}
    </p>
  )
}

function issueMatchesItem(issue: CheckoutIssue, item: CartItem): boolean {
  if (issue.productId) return issue.productId === item.productId
  if (issue.sku) return issue.sku === item.skuSnapshot
  return false
}

export interface CheckoutFormProps {
  items: CartItem[]
  totals: CartTotals
  paymentMethods: string[]
  pickupAddress: string
  issues: CheckoutIssue[]
  submitError: CheckoutError | null
  settingsLoading: boolean
  settingsError: boolean
  captchaResetKey: number
  onRetrySettings: () => void
  onSubmit: (values: CheckoutFormValues) => Promise<void>
}

export default function CheckoutForm({
  items,
  totals,
  paymentMethods,
  pickupAddress,
  issues,
  submitError,
  settingsLoading,
  settingsError,
  captchaResetKey,
  onRetrySettings,
  onSubmit,
}: CheckoutFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      customer_name: '',
      customer_phone: '',
      customer_email: '',
      delivery_method: 'pickup',
      delivery_address: '',
      doc_type: '',
      doc_number: '',
      legal_name: '',
      payment_method: paymentMethods[0] ?? '',
      captcha_token: '',
    },
  })

  const deliveryMethod = watch('delivery_method')
  const captchaToken = watch('captcha_token')
  const paymentMethod = watch('payment_method')

  useEffect(() => {
    if (paymentMethods.length === 0) return

    const current = getValues('payment_method')
    if (!current || !paymentMethods.includes(current)) {
      setValue('payment_method', paymentMethods[0], { shouldValidate: false })
    }
  }, [paymentMethods, getValues, setValue])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
  })

  const unmatchedIssues = issues.filter(
    (issue) => !items.some((item) => issueMatchesItem(issue, item)),
  )
  const paymentBlocked = paymentMethods.length === 0 || settingsLoading || settingsError

  return (
    <form
      id="checkout-form"
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"
      onSubmit={submit}
      noValidate
    >
      <div className="space-y-6">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Datos de contacto</h2>
          <p className="mt-1 text-sm text-gray-500">
            Usaremos estos datos solo para coordinar tu pedido.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="customer_name" className="block text-sm font-medium text-gray-700">
                Nombre completo <span className="text-red-600">*</span>
              </label>
              <input
                id="customer_name"
                type="text"
                autoComplete="name"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.customer_name ? true : undefined}
                aria-describedby={errors.customer_name ? 'customer_name-error' : undefined}
                {...register('customer_name')}
              />
              <FieldError id="customer_name-error" message={errors.customer_name?.message} />
            </div>

            <div>
              <label htmlFor="customer_phone" className="block text-sm font-medium text-gray-700">
                Teléfono / WhatsApp <span className="text-red-600">*</span>
              </label>
              <input
                id="customer_phone"
                type="tel"
                autoComplete="tel"
                placeholder="Ej. 71234567"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.customer_phone ? true : undefined}
                aria-describedby={errors.customer_phone ? 'customer_phone-error' : undefined}
                {...register('customer_phone')}
              />
              <FieldError id="customer_phone-error" message={errors.customer_phone?.message} />
            </div>

            <div>
              <label htmlFor="customer_email" className="block text-sm font-medium text-gray-700">
                Correo electrónico <span className="text-gray-400">(opcional)</span>
              </label>
              <input
                id="customer_email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.customer_email ? true : undefined}
                aria-describedby={errors.customer_email ? 'customer_email-error' : undefined}
                {...register('customer_email')}
              />
              <FieldError id="customer_email-error" message={errors.customer_email?.message} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Método de entrega</h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-300 p-3 hover:border-blue-400">
              <input
                type="radio"
                value="pickup"
                className="mt-1 size-4 accent-brand-active focus:ring-focus"
                {...register('delivery_method')}
              />
              <span>
                <span className="block text-sm font-semibold text-gray-900">Retiro en tienda</span>
                <span className="block text-xs text-gray-500">
                  {pickupAddress || 'Coordina el retiro con la tienda.'}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-300 p-3 hover:border-blue-400">
              <input
                type="radio"
                value="delivery"
                className="mt-1 size-4 accent-brand-active focus:ring-focus"
                {...register('delivery_method')}
              />
              <span>
                <span className="block text-sm font-semibold text-gray-900">Envío a domicilio</span>
                <span className="block text-xs text-gray-500">
                  Coordinaremos el costo de envío contigo.
                </span>
              </span>
            </label>
          </div>
          <FieldError id="delivery_method-error" message={errors.delivery_method?.message} />

          {deliveryMethod === 'delivery' ? (
            <div className="mt-4">
              <label htmlFor="delivery_address" className="block text-sm font-medium text-gray-700">
                Dirección de entrega <span className="text-red-600">*</span>
              </label>
              <textarea
                id="delivery_address"
                rows={3}
                autoComplete="street-address"
                placeholder="Calle, número, zona y referencia"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.delivery_address ? true : undefined}
                aria-describedby={errors.delivery_address ? 'delivery_address-error' : undefined}
                {...register('delivery_address')}
              />
              <FieldError id="delivery_address-error" message={errors.delivery_address?.message} />
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Datos fiscales <span className="font-normal text-gray-400">(opcional)</span>
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Complétalos solo si necesitas factura. Puedes dejar esta sección vacía.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="doc_type" className="block text-sm font-medium text-gray-700">
                Tipo de documento
              </label>
              <select
                id="doc_type"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.doc_type ? true : undefined}
                aria-describedby={errors.doc_type ? 'doc_type-error' : undefined}
                {...register('doc_type')}
              >
                <option value="">Sin documento fiscal</option>
                {CHECKOUT_DOC_TYPES.map((docType) => (
                  <option key={docType} value={docType}>
                    {DOC_TYPE_LABELS[docType]}
                  </option>
                ))}
              </select>
              <FieldError id="doc_type-error" message={errors.doc_type?.message} />
            </div>

            <div>
              <label htmlFor="doc_number" className="block text-sm font-medium text-gray-700">
                Número de documento
              </label>
              <input
                id="doc_number"
                type="text"
                inputMode="numeric"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.doc_number ? true : undefined}
                aria-describedby={errors.doc_number ? 'doc_number-error' : undefined}
                {...register('doc_number')}
              />
              <FieldError id="doc_number-error" message={errors.doc_number?.message} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="legal_name" className="block text-sm font-medium text-gray-700">
                Razón social
              </label>
              <input
                id="legal_name"
                type="text"
                className={`${inputClass} mt-1`}
                aria-invalid={errors.legal_name ? true : undefined}
                aria-describedby={errors.legal_name ? 'legal_name-error' : undefined}
                {...register('legal_name')}
              />
              <FieldError id="legal_name-error" message={errors.legal_name?.message} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Método de pago</h2>

          {settingsLoading ? (
            <p className="mt-3 text-sm text-gray-500" role="status">
              Cargando métodos de pago…
            </p>
          ) : null}

          {settingsError ? (
            <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              No pudimos cargar los métodos de pago.
              <button
                type="button"
                onClick={onRetrySettings}
                className="ml-2 font-semibold underline hover:no-underline"
              >
                Reintentar
              </button>
            </div>
          ) : null}

          {!settingsLoading && !settingsError && paymentMethods.length === 0 ? (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="alert">
              La tienda no tiene métodos de pago habilitados por ahora.
            </p>
          ) : null}

          <div className="mt-3 space-y-2">
            {paymentMethods.map((method) => (
              <label
                key={method}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                  paymentMethod === method
                    ? 'border-accent-border-strong bg-accent-tint'
                    : 'border-line-strong hover:border-accent-border-strong'
                }`}
              >
                <input
                  type="radio"
                  value={method}
                  className="mt-1 size-4 accent-brand-active focus:ring-focus"
                  {...register('payment_method')}
                />
                <span>
                  <span className="block text-sm font-semibold text-gray-900">
                    {getPaymentMethodLabel(method)}
                  </span>
                  <span className="block text-xs text-gray-500">
                    {getPaymentMethodDescription(method)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <FieldError id="payment_method-error" message={errors.payment_method?.message} />
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Verificación de seguridad</h2>
          <div className="mt-3">
            <CaptchaField
              token={captchaToken}
              error={errors.captcha_token?.message}
              resetKey={captchaResetKey}
              onChange={(token) =>
                setValue('captcha_token', token, { shouldValidate: true, shouldDirty: true })
              }
            />
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Resumen del pedido</h2>

          <ul className="mt-4 divide-y divide-gray-100">
            {items.map((item) => {
              const itemIssues = issues.filter((issue) => issueMatchesItem(issue, item))

              return (
                <li key={item.productId} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.nameSnapshot}</p>
                      <p className="text-xs text-gray-500">
                        {formatQuantity(item.quantity)} {item.unitAbbreviation} ×{' '}
                        {formatCurrency(item.priceSnapshot)}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-sm font-semibold text-gray-900">
                      {formatCurrency(item.priceSnapshot * item.quantity)}
                    </p>
                  </div>

                  {itemIssues.map((issue) => (
                    <p
                      key={`${issue.type}-${issue.productId ?? issue.sku ?? ''}-${issue.message}`}
                      className="mt-2 rounded-md bg-red-50 px-2 py-1 text-xs text-red-700"
                      role="alert"
                    >
                      {issue.message}
                    </p>
                  ))}
                </li>
              )
            })}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
            <span className="text-sm font-medium text-gray-700">Total estimado</span>
            <span className="text-lg font-bold text-gray-900">
              {formatCurrency(totals.subtotal)}
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            El total final lo calcula el servidor al confirmar el pedido.
          </p>

          {submitError ? (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              <p className="font-medium">{submitError.message}</p>
              {unmatchedIssues.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
                  {unmatchedIssues.map((issue) => (
                    <li key={`${issue.type}-${issue.sku ?? issue.message}`}>{issue.message}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting || paymentBlocked}
            className="mt-4 flex min-h-12 w-full items-center justify-center rounded-md bg-brand px-4 py-3 text-sm font-bold text-brand-ink transition hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-ink-subtle"
          >
            {isSubmitting ? 'Confirmando pedido…' : 'Confirmar pedido'}
          </button>

          <Link
            to="/carrito"
            className="mt-3 block text-center text-sm font-medium text-accent-text hover:text-brand-active"
          >
            Volver al carrito
          </Link>
        </div>
      </aside>
    </form>
  )
}
