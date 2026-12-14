import { Link } from 'react-router-dom'
import type { StorefrontProduct } from '../lib/types'
import { STOCK_THRESHOLD_LOW } from '../lib/types'

interface ProductCardProps {
  product: StorefrontProduct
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

function formatPrice(price: number): string {
  return new Intl.NumberFormat('es-BO', {
    style: 'currency',
    currency: 'BOB',
  }).format(price)
}

export default function ProductCard({ product }: ProductCardProps) {
  const stockStatus = getStockStatus(product.available_qty)
  const imageUrl = product.image_blob_url || '/placeholder-product.png'

  return (
    <Link
      to={`/producto/${product.id}`}
      className="group block bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden"
      aria-label={`Ver detalles de ${product.name}`}
    >
      <div className="aspect-square bg-gray-100 relative overflow-hidden">
        <img
          src={imageUrl}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          loading="lazy"
        />
        {stockStatus.isOutOfStock && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white font-semibold text-lg">Agotado</span>
          </div>
        )}
      </div>

      <div className="p-4">
        {product.category_name && (
          <p className="text-sm text-gray-500 mb-1">{product.category_name}</p>
        )}
        <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2 group-hover:text-blue-600 transition-colors">
          {product.name}
        </h3>

        <div className="flex items-center justify-between">
          <span className="text-lg font-bold text-gray-900">
            {formatPrice(product.sale_price)}
          </span>
          <span className="text-sm text-gray-500">
            /{product.unit_abbreviation}
          </span>
        </div>

        <p className={`text-sm mt-2 ${stockStatus.color}`}>
          {stockStatus.label}
        </p>
      </div>
    </Link>
  )
}
