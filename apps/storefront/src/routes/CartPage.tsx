import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import CartItemRow from '../components/CartItem'
import { fetchCurrentProducts } from '../features/checkout/api'
import { useCart } from '../hooks/useCart'
import { collectCartIssues } from '../lib/cart'
import { useSeoMetadata } from '../hooks/useSeoMetadata'

export default function CartPage() {
  useSeoMetadata('Mi carrito | Ferro Norte', 'Revisa los productos seleccionados y continúa para crear tu pedido en Ferro Norte.')
  const {
    cart,
    totals,
    isEmpty,
    updateQuantity,
    removeItem,
    clearCart,
    syncWithProducts,
    acceptCurrentPrices,
  } = useCart()
  const [quantityErrors, setQuantityErrors] = useState<Record<string, string>>({})

  const productIds = useMemo(
    () => [...new Set(cart.items.map((item) => item.productId))],
    [cart.items],
  )
  const productIdsKey = [...productIds].sort().join(',')

  const productsQuery = useQuery({
    queryKey: ['cart-products', productIdsKey],
    queryFn: () => fetchCurrentProducts(productIds),
    enabled: productIds.length > 0,
    staleTime: 0,
  })

  // Refresh the cached availability so quantity edits validate against the
  // current stock. Items are never removed here; issues are surfaced instead.
  useEffect(() => {
    if (!productsQuery.data || productsQuery.data.size === 0) return
    syncWithProducts([...productsQuery.data.values()])
  }, [productsQuery.data, syncWithProducts])

  const products = useMemo(
    () => (productsQuery.data ? [...productsQuery.data.values()] : []),
    [productsQuery.data],
  )

  const issues = useMemo(
    () => (productsQuery.data ? collectCartIssues(cart, products) : []),
    [cart, products, productsQuery.data],
  )

  const issueByProduct = useMemo(
    () => new Map(issues.map((issue) => [issue.productId, issue])),
    [issues],
  )

  const hasPriceChanges = issues.some((issue) => issue.type === 'price_changed')
  const hasBlockingIssues = issues.length > 0

  const handleQuantityChange = (productId: string, quantity: number): boolean => {
    const result = updateQuantity(productId, quantity)

    if (result.error) {
      const message = result.error
      setQuantityErrors((previous) => ({ ...previous, [productId]: message }))
      return false
    }

    setQuantityErrors((previous) => {
      if (!(productId in previous)) return previous
      const next = { ...previous }
      delete next[productId]
      return next
    })
    return true
  }

  const handleRemove = (productId: string) => {
    removeItem(productId)
    setQuantityErrors((previous) => {
      if (!(productId in previous)) return previous
      const next = { ...previous }
      delete next[productId]
      return next
    })
  }

  if (isEmpty) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Carrito</h1>
        <p className="text-gray-600 mb-6">Tu carrito está vacío.</p>
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-md bg-brand px-6 py-3 font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          Ver catálogo
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Carrito</h1>
          <p className="text-gray-600 mt-1">
            {formatQuantity(totals.itemCount)}{' '}
            {totals.itemCount === 1 ? 'producto' : 'productos'} en tu carrito
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-sm text-red-600 hover:text-red-700 underline"
        >
          Vaciar carrito
        </button>
      </div>

      {productsQuery.isFetching && (
        <p className="mb-4 text-sm text-gray-500" role="status">
          Verificando disponibilidad y precios...
        </p>
      )}

      {productsQuery.isError && (
        <div
          className="mb-4 rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800"
          role="alert"
        >
          No pudimos verificar el stock actual. Puedes continuar: el pedido se
          valida de nuevo al confirmarlo.
        </div>
      )}

      {hasPriceChanges && (
        <div
          className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
          role="alert"
        >
          <p className="mb-2">
            Algunos precios cambiaron desde que agregaste los productos. El
            total final se calcula con los precios vigentes al confirmar el
            pedido.
          </p>
          <button
            type="button"
            onClick={() => acceptCurrentPrices(products)}
              className="font-semibold text-info-text underline hover:text-accent-text"
          >
            Usar precios actuales
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section
          className="lg:col-span-2 bg-white rounded-lg shadow-sm px-4 sm:px-6"
          aria-label="Productos en el carrito"
        >
          <ul>
            {cart.items.map((item) => {
              const quantityError = quantityErrors[item.productId]
              const issue = issueByProduct.get(item.productId)

              return (
                <li key={item.productId}>
                  <CartItemRow
                    item={item}
                    onQuantityChange={(quantity) =>
                      handleQuantityChange(item.productId, quantity)
                    }
                    onRemove={() => handleRemove(item.productId)}
                    maxQuantity={item.availableQty ?? undefined}
                    validationIssue={
                      quantityError
                        ? { type: 'out_of_stock', message: quantityError }
                        : issue
                          ? { type: issue.type, message: issue.message }
                          : undefined
                    }
                  />
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="h-fit bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Resumen</h2>

          <div className="flex items-center justify-between text-gray-600 mb-2">
            <span>Productos</span>
            <span>{formatQuantity(totals.itemCount)}</span>
          </div>

          <div className="flex items-center justify-between text-gray-900 font-semibold text-lg border-t border-gray-200 pt-3 mt-3">
            <span>Subtotal estimado</span>
            <span>{formatCurrency(totals.subtotal)}</span>
          </div>

          <p className="mt-2 text-xs text-gray-500">
            El total final lo calcula el servidor al confirmar el pedido.
          </p>

          {hasBlockingIssues && (
            <p className="mt-4 text-sm text-red-600" role="alert">
              Revisa los productos marcados: hay cantidades que superan el stock
              disponible, precios desactualizados o productos que ya no están a
              la venta.
            </p>
          )}

          <div className="mt-6">
            {hasBlockingIssues ? (
              <span className="block w-full text-center px-6 py-3 rounded-lg bg-gray-200 text-gray-500 font-semibold cursor-not-allowed">
                Continuar al checkout
              </span>
            ) : (
              <Link
                to="/checkout"
                className="block min-h-12 w-full rounded-md bg-brand px-6 py-3 text-center font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
              >
                Continuar al checkout
              </Link>
            )}

            <Link
              to="/"
              className="mt-3 block w-full text-center px-6 py-3 rounded-lg border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50 transition-colors"
            >
              Seguir comprando
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
