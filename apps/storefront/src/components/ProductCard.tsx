import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import { QuantityStepper, StockBadge, useToast } from '@storeops/ui'
import { useCart } from '../hooks/useCart'
import type { StorefrontProduct } from '../lib/types'

interface ProductCardProps {
  product: StorefrontProduct
}

function ProductPlaceholder() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-neutral-100 to-neutral-200 text-neutral-600" aria-hidden="true">
      <svg className="size-14" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M28 7a11 11 0 00-13 14L6 30a4 4 0 006 6l9-9A11 11 0 0035 14l-7 7-6-6 6-8zM31 31l8 8" />
      </svg>
      <span className="text-xs font-semibold">Imagen referencial</span>
    </div>
  )
}

export default function ProductCard({ product }: ProductCardProps) {
  const { cart, addItem, updateQuantity } = useCart()
  const [imageFailed, setImageFailed] = useState(false)
  const { toast } = useToast()
  const cartItem = cart.items.find((item) => item.productId === product.id)
  const stock = product.available_qty ?? 0
  const outOfStock = stock <= 0
  const quantityStep = product.allows_fraction ? 0.001 : 1

  const add = () => {
    const result = cartItem
      ? updateQuantity(product.id, Math.min(stock, cartItem.quantity + quantityStep))
      : addItem(product, Math.min(1, stock))
    if (result.error) {
      toast({ title: 'No se pudo agregar', description: result.error, variant: 'error' })
      return
    }
    const quantity = cartItem
      ? Math.min(stock, cartItem.quantity + quantityStep)
      : Math.min(1, stock)
    toast({ title: 'Producto agregado', description: `${product.name} · ${formatQuantity(quantity)} ${product.unit_abbreviation}`, variant: 'success' })
  }

  const setQuantity = (quantity: number) => {
    const result = updateQuantity(product.id, quantity)
    if (result.error) toast({ title: 'No se pudo actualizar la cantidad', description: result.error, variant: 'error' })
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/producto/${product.id}`} className="relative block aspect-square overflow-hidden bg-surface-subtle" aria-label={`Ver detalles de ${product.name}`}>
        {product.image_blob_url && !imageFailed ? (
          <img
            src={product.image_blob_url}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : <ProductPlaceholder />}
        {outOfStock && <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-danger-text shadow-sm">Agotado</span>}
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="mb-1 min-h-5">
          <span className="line-clamp-1 text-xs font-semibold uppercase tracking-wide text-ink-secondary">{product.category_name ?? 'Ferretería'}</span>
        </div>
        <StockBadge quantity={stock} className="mb-2 w-fit" />
        <Link to={`/producto/${product.id}`} className="line-clamp-2 min-h-12 text-sm font-semibold leading-6 text-ink transition hover:text-accent-text sm:text-base">
          {product.name}
        </Link>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{formatCurrency(product.sale_price)}</span>
          <span className="text-xs text-ink-secondary">/ {product.unit_abbreviation}</span>
        </div>
        <div className="mt-auto pt-4">
          {cartItem ? (
            <div className="flex items-center justify-between gap-2">
              <QuantityStepper
                value={cartItem.quantity}
                onChange={setQuantity}
                min={quantityStep}
                max={stock}
                step={quantityStep}
                allowDecimal={product.allows_fraction}
                label={`cantidad de ${product.name}`}
              />
              <span className="text-xs font-medium text-success-text" aria-live="polite">En carrito</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={add}
              disabled={outOfStock}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-bold text-brand-ink transition hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-ink-subtle"
              aria-label={outOfStock ? `${product.name} agotado` : `Agregar ${product.name} al carrito`}
            >
              <span aria-hidden="true">＋</span>{outOfStock ? 'Sin stock' : 'Agregar'}
            </button>
          )}
          {cartItem && <span className="sr-only">{formatQuantity(cartItem.quantity)} en carrito</span>}
        </div>
      </div>
    </article>
  )
}
