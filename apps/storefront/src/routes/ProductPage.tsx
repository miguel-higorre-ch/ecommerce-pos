import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import { useProduct, useProducts } from '../hooks/useProducts'
import { useCart } from '../hooks/useCart'
import { useSeoMetadata } from '../hooks/useSeoMetadata'
import { validateCartQuantity } from '../lib/cart'
import { STOCK_THRESHOLD_LOW } from '../lib/types'

function getStockStatus(availableQty: number | null): {
  label: string
  color: string
  isOutOfStock: boolean
  tone: 'danger' | 'warning' | 'success'
} {
  if (!availableQty || availableQty <= 0) {
    return { label: 'Agotado', color: 'text-danger-text', isOutOfStock: true, tone: 'danger' }
  }
  if (availableQty <= STOCK_THRESHOLD_LOW) {
    return {
      label: `Pocas unidades (${availableQty})`,
      color: 'text-warning-text',
      isOutOfStock: false,
      tone: 'warning',
    }
  }
  return {
    label: `Disponible (${availableQty})`,
    color: 'text-success-text',
    isOutOfStock: false,
    tone: 'success',
  }
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>()
  const { data: product, isLoading, error } = useProduct(id ?? '')
  const related = useProducts({ page: 1, pageSize: 5, filters: { category: product?.category_name ?? undefined } })
  const { addItem } = useCart()
  const [quantityInput, setQuantityInput] = useState('1')
  const [imageFailed, setImageFailed] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)
  useSeoMetadata(
    product ? `${product.name} | Ferro Norte` : 'Producto | Ferro Norte',
    product ? `${product.name} disponible en Ferro Norte. Consulta precio, stock y opciones de retiro o envío.` : 'Consulta herramientas y materiales disponibles en Ferro Norte.',
  )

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
            className="inline-flex min-h-11 items-center rounded-md bg-brand px-6 py-2 text-brand-ink transition-colors hover:bg-brand-hover"
          >
            Volver al catálogo
          </Link>
        </div>
      </div>
    )
  }

  const stockStatus = getStockStatus(product.available_qty)
  const imageUrl = product.image_blob_url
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
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:py-12">
      <nav
        className="mb-6 text-sm"
        aria-label="Navegación de migas de pan"
      >
        <Link to="/" className="font-semibold text-accent-text hover:underline">
          Catálogo
        </Link>
        <span className="mx-2 text-gray-400">/</span>
        <span className="text-gray-600">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Image */}
        <div className="aspect-square overflow-hidden rounded-lg border border-line bg-surface-subtle">
          {imageUrl && !imageFailed ? <img src={imageUrl} alt={product.name} className="h-full w-full object-cover" onError={() => setImageFailed(true)} /> : (
            <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-neutral-100 to-neutral-200 text-neutral-600" role="img" aria-label={`Imagen de ${product.name} no disponible`}>
              <svg className="size-20" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M28 7a11 11 0 00-13 14L6 30a4 4 0 006 6l9-9A11 11 0 0035 14l-7 7-6-6 6-8zM31 31l8 8" /></svg>
              <span className="text-sm font-semibold">Imagen referencial</span>
            </div>
          )}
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
            <span className="text-3xl font-bold text-ink">
              {formatCurrency(product.sale_price)}
            </span>
            <span className="text-lg text-gray-600 ml-2">
              /{product.unit_abbreviation}
            </span>
          </div>

          <div
            className={`mb-6 rounded-lg border p-4 ${
              stockStatus.tone === 'danger'
                ? 'border-danger-border bg-danger-bg'
                : stockStatus.tone === 'warning'
                  ? 'border-warning-border bg-warning-bg'
                  : 'border-success-border bg-success-bg'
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
                    : 'bg-brand text-brand-ink hover:bg-brand-hover'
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
                  className="mt-2 inline-block font-semibold text-accent-text underline hover:text-brand-active"
                >
                  Ver carrito
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
      {related.data?.data && related.data.data.filter((item) => item.id !== product.id).length > 0 && (
        <section className="mt-14" aria-labelledby="related-products-title">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wider text-accent-text">También te puede servir</p><h2 id="related-products-title" className="mt-1 text-2xl font-bold text-ink">Productos relacionados</h2></div>
            <Link to="/#catalogo" className="text-sm font-semibold text-accent-text hover:underline">Ver catálogo</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {related.data.data.filter((item) => item.id !== product.id).slice(0, 4).map((item) => (
              <Link key={item.id} to={`/producto/${item.id}`} className="rounded-lg border border-line bg-white p-4 shadow-sm transition hover:shadow-md">
                <p className="line-clamp-2 min-h-12 text-sm font-semibold text-ink">{item.name}</p>
                <p className="mt-3 font-bold text-ink">{formatCurrency(item.sale_price)} <span className="text-xs font-normal text-ink-secondary">/ {item.unit_abbreviation}</span></p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 p-3 shadow-lg backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-xs text-ink-secondary">{product.name}</p><p className="font-bold text-ink">{formatCurrency(product.sale_price)}</p></div>
          <button type="button" onClick={handleAddToCart} disabled={stockStatus.isOutOfStock} className="h-12 rounded-md bg-brand px-5 text-sm font-bold text-brand-ink disabled:bg-neutral-200">{stockStatus.isOutOfStock ? 'Agotado' : 'Agregar'}</button>
        </div>
      </div>
    </div>
  )
}
