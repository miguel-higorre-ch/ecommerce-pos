import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { CheckoutFormValues } from '@storeops/validation'
import { formatCurrency } from '@storeops/shared'
import { useCart } from '../hooks/useCart'
import CheckoutForm from '../features/checkout/CheckoutForm'
import { fetchCurrentProducts } from '../features/checkout/api'
import { cartIssuesToCheckoutError, validateCartItems } from '../features/checkout/cartValidation'
import { toCheckoutError, type CheckoutError } from '../features/checkout/errors'
import { buildCreateOrderPayload } from '../features/checkout/models'
import { createIdempotencyKey } from '../features/checkout/paymentMethods'
import { useCheckoutSettings } from '../features/checkout/useCheckoutSettings'
import { useCreateOrder } from '../features/checkout/useCreateOrder'
import { useSeoMetadata } from '../hooks/useSeoMetadata'

export default function CheckoutPage() {
  useSeoMetadata('Finalizar pedido | Ferro Norte', 'Completa tus datos de contacto, entrega y pago manual para enviar tu pedido a Ferro Norte.')
  const { cart, totals, clearCart, isEmpty } = useCart()
  const settings = useCheckoutSettings()
  const createOrder = useCreateOrder()
  const navigate = useNavigate()
  const idempotencyKey = useRef(createIdempotencyKey())
  const submittingRef = useRef(false)
  const [submitError, setSubmitError] = useState<CheckoutError | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = useState(0)

  const handleSubmit = async (values: CheckoutFormValues) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitError(null)

    try {
      const products = await fetchCurrentProducts(cart.items.map((item) => item.productId))
      const issues = validateCartItems(cart.items, products)

      if (issues.length > 0) {
        setSubmitError(cartIssuesToCheckoutError(issues))
        return
      }

      const result = await createOrder.mutateAsync({
        payload: buildCreateOrderPayload(values, cart.items),
        idempotencyKey: idempotencyKey.current,
      })

      clearCart()
      navigate(`/pedido/${result.public_token}`)
    } catch (error) {
      setSubmitError(toCheckoutError(error))
      // Captcha tokens are single-use; a failed attempt needs a fresh widget.
      setCaptchaResetKey((key) => key + 1)
    } finally {
      submittingRef.current = false
    }
  }

  if (isEmpty) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900">Finalizar pedido</h1>
        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p className="text-lg font-medium text-gray-900">Tu carrito está vacío</p>
          <p className="mt-2 text-sm text-gray-500">
            Agrega productos al carrito para poder crear un pedido.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-11 items-center rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition hover:bg-brand-hover"
          >
            Ver catálogo
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Finalizar pedido</h1>
          <p className="mt-1 text-gray-600">
            Completa tus datos y confirma el pedido. No necesitas crear una cuenta.
          </p>
        </div>
        <p className="text-sm text-gray-500">
          {formatCurrency(totals.subtotal)} estimado · {cart.items.length}{' '}
          {cart.items.length === 1 ? 'producto' : 'productos'}
        </p>
      </div>

      <div className="mt-8">
        <CheckoutForm
          items={cart.items}
          totals={totals}
          paymentMethods={settings.data?.paymentMethods ?? []}
          pickupAddress={settings.data?.pickupAddress ?? ''}
          issues={submitError?.issues ?? []}
          submitError={submitError}
          settingsLoading={settings.isLoading}
          settingsError={settings.isError}
          captchaResetKey={captchaResetKey}
          onRetrySettings={() => {
            void settings.refetch()
          }}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  )
}
