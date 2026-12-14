import { useEffect, useState } from 'react'
import { formatCurrency } from '@storeops/shared'
import type { CartItem, CartValidationIssueType } from '../lib/cart'

interface CartItemProps {
  item: CartItem
  onQuantityChange: (quantity: number) => boolean
  onRemove: () => void
  maxQuantity?: number
  validationIssue?: {
    type: CartValidationIssueType
    message: string
  }
}

const issueColors: Record<CartValidationIssueType, string> = {
  out_of_stock: 'text-orange-600',
  price_changed: 'text-blue-600',
  product_unavailable: 'text-red-600',
}

export default function CartItem({
  item,
  onQuantityChange,
  onRemove,
  maxQuantity,
  validationIssue,
}: CartItemProps) {
  const [quantityDraft, setQuantityDraft] = useState(() => String(item.quantity))

  useEffect(() => {
    setQuantityDraft(String(item.quantity))
  }, [item.quantity])

  const commitQuantity = () => {
    const normalized = quantityDraft.trim().replace(',', '.')
    const quantity = Number(normalized)

    if (normalized === '' || !Number.isFinite(quantity) || quantity <= 0) {
      setQuantityDraft(String(item.quantity))
      return
    }

    if (!onQuantityChange(quantity)) {
      setQuantityDraft(String(item.quantity))
    }
  }

  return (
    <div className="flex flex-col sm:flex-row gap-4 py-4 border-b border-gray-200 last:border-0">
      {/* Product Info */}
      <div className="flex-1">
        <h3 className="font-semibold text-gray-900">{item.nameSnapshot}</h3>
        <p className="text-sm text-gray-500">SKU: {item.skuSnapshot}</p>
        <p className="text-sm text-gray-600 mt-1">
          {formatCurrency(item.priceSnapshot)} / {item.unitAbbreviation}
        </p>

        {validationIssue && (
          <div
            id={`issue-${item.productId}`}
            className={`mt-2 text-sm ${issueColors[validationIssue.type]}`}
            role="alert"
          >
            {validationIssue.message}
          </div>
        )}
      </div>

      {/* Quantity Control */}
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor={`quantity-${item.productId}`} className="sr-only">
            Cantidad de {item.nameSnapshot}
          </label>
          <input
            id={`quantity-${item.productId}`}
            type="text"
            inputMode="decimal"
            value={quantityDraft}
            onChange={(event) => setQuantityDraft(event.target.value)}
            onBlur={commitQuantity}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur()
              }
            }}
            className="w-20 px-2 py-1 border border-gray-300 rounded text-center"
            aria-label={`Cantidad de ${item.nameSnapshot}`}
            aria-describedby={
              validationIssue ? `issue-${item.productId}` : undefined
            }
          />
          <span className="text-sm text-gray-500">{item.unitAbbreviation}</span>
        </div>

        {maxQuantity !== undefined && (
          <p className="text-xs text-gray-500">
            Disponible: {maxQuantity} {item.unitAbbreviation}
          </p>
        )}

        <button
          type="button"
          onClick={onRemove}
          className="text-sm text-red-600 hover:text-red-700 underline"
          aria-label={`Eliminar ${item.nameSnapshot} del carrito`}
        >
          Eliminar
        </button>
      </div>

      {/* Line Total */}
      <div className="text-right min-w-[100px]">
        <p className="font-semibold text-gray-900">
          {formatCurrency(item.priceSnapshot * item.quantity)}
        </p>
      </div>
    </div>
  )
}
