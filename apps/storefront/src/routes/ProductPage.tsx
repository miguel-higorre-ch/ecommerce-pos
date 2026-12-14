import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { formatQuantity } from '@storeops/shared'
import { useProduct } from '../hooks/useProducts'
import { useCart } from '../hooks/useCart'
import { validateCartQuantity } from '../lib/cart'
import { STOCK_THRESHOLD_LOW } from '../lib/types'

function formatPrice(price: number): string {
  return new Intl.NumberFormat('es-BO', {
    style: 'currency',
    currency: 'BOB',
  }).format(price)
}

function getStockStatus(availableQty: number | null): {
  label: string
  color: string
  isOutOfStock: boolean
} {
  if (!availableQty || availableQty <= 0) {
    return { label: 'Agotado', color: 'text-red-600', isOutOfStock: true }
  }
  if (availableQty <= STOCK_THRESHOLD_LOW) {
    return {
      label: `Pocas unidades (${availableQty})`,
      color: 'text-orange-600',
      isOutOfStock: false,
    }
  }
  return {
    label: `Disponible (${availableQty})`,
    color: 'text-green-600',
    isOutOfStock: false,
  }
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>()
  const { data: product, isLoading, error } = useProduct(id ?? '')
  const { addItem } = useCart()
  const [quantityInput, setQuantityInput] = useState('1')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div
          className="bg-gray-100 rounded-lg h-96 animate-pulse"
          role="status"
          aria-live="polite"
          aria-label="Cargando producto"
        />
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div
          className="bg-red-50 border border-red-200 rounded-lg p-6 text-center"
          role="alert"
        >
          <h2 className="text-lg font-semibold text-red-900 mb-2">
            Producto no encontrado
          </h2>
          <p className="text-red-700 mb-4">
            {error instanceof Error ? error.message : 'El producto no existe'}
          </p>
          <Link
            to="/"
            className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Volver al catálogo
          </Link>
        </div>
      </div>
    )
  }

  const stockStatus = getStockStatus(product.available_qty)
  const imageUrl = product.image_blob_url || '/placeholder-product.png'
  const quantityStep = product.allows_fraction ? 0.001 : 1

  const handleAddToCart = () => {
    const quantity = Number(quantityInput.replace(',', '.'))

    const error = validateCartQuantity({
      quantity,
      allowsFraction: product.allows_fraction,
      availableQty: product.available_qty,
      unitAbbreviation: product.unit_abbreviation,
    })

    if (error) {
      setFeedback({ type: 'error', message: error })
      return
    }

    const result = addItem(product, quantity)

    if (result.error) {
      setFeedback({ type: 'error', message: result.error })
      return
    }

    setFeedback({
      type: 'success',
      message: `Agregaste ${formatQuantity(quantity)} ${product.unit_abbreviation} de ${product.name} al carrito.`,
    })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <nav
        className="mb-6 text-sm"
        aria-label="Navegación de migas de pan"
      >
        <Link to="/" className="text-blue-600 hover:text-blue-700">
          Catálogo
        </Link>
        <span className="mx-2 text-gray-400">/</span>
        <span className="text-gray-600">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Image */}
        <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Details */}
        <div>
          {product.category_name && (
            <p className="text-sm text-gray-500 mb-2">{product.category_name}</p>
          )}
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            {product.name}
          </h1>

          {product.brand_name && (
            <p className="text-gray-600 mb-4">Marca: {product.brand_name}</p>
          )}

          {product.sku && (
            <p className="text-sm text-gray-500 mb-4">SKU: {product.sku}</p>
          )}

          <div className="mb-6">
            <span className="text-3xl font-bold text-gray-900">
              {formatPrice(product.sale_price)}
            </span>
            <span className="text-lg text-gray-600 ml-2">
              /{product.unit_abbreviation}
            </span>
          </div>

          <div
            className={`mb-6 p-4 rounded-lg ${
              stockStatus.isOutOfStock
                ? 'bg-red-50 border border-red-200'
                : 'bg-green-50 border border-green-200'
            }`}
            role="status"
            aria-live="polite"
          >
            <p className={`font-semibold ${stockStatus.color}`}>
              {stockStatus.label}
            </p>
            {product.allows_fraction && (
              <p className="text-sm text-gray-600 mt-1">
                Se permiten cantidades fraccionarias
              </p>
            )}
          </div>

          {product.description && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">
                Descripción
              </h2>
              <p className="text-gray-600 whitespace-pre-wrap">
                {product.description}
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4">
            <div>
              <label
                htmlFor="product-quantity"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Cantidad
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="product-quantity"
                  type="number"
                  inputMode="decimal"
                  min={quantityStep}
                  step={quantityStep}
                  max={product.available_qty ?? undefined}
                  value={quantityInput}
                  onChange={(event) => setQuantityInput(event.target.value)}
                  disabled={stockStatus.isOutOfStock}
                  className="w-28 px-3 py-3 border border-gray-300 rounded-lg text-center disabled:bg-gray-100 disabled:text-gray-500"
                />
                <span className="text-sm text-gray-500">
                  {product.unit_abbreviation}
                </span>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-end">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={stockStatus.isOutOfStock}
                className={`w-full py-3 px-6 rounded-lg font-semibold transition-colors ${
                  stockStatus.isOutOfStock
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
                aria-label={
                  stockStatus.isOutOfStock
                    ? 'Producto agotado, no disponible para agregar al carrito'
                    : 'Agregar al carrito'
                }
              >
                {stockStatus.isOutOfStock ? 'Agotado' : 'Agregar al carrito'}
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-4 rounded-lg border p-4 text-sm ${
                feedback.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
              role={feedback.type === 'success' ? 'status' : 'alert'}
            >
              <p>{feedback.message}</p>
              {feedback.type === 'success' && (
                <Link
                  to="/carrito"
                  className="mt-2 inline-block font-semibold text-blue-600 hover:text-blue-700 underline"
                >
                  Ver carrito
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
