import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import type { CheckoutItemInput } from '@storeops/validation'
import arrowRightIcon from '@/assets/icons/arrow-right.svg'
import boxIcon from '@/assets/icons/box.svg'
import infoIcon from '@/assets/icons/info.svg'
import keyIcon from '@/assets/icons/key.svg'
import minusIcon from '@/assets/icons/minus.svg'
import plusAccentIcon from '@/assets/icons/plus-accent.svg'
import plusIcon from '@/assets/icons/plus.svg'
import receiptAccentIcon from '@/assets/icons/receipt-accent.svg'
import receiptCardIcon from '@/assets/icons/receipt-card.svg'
import searchIcon from '@/assets/icons/search.svg'
import trashIcon from '@/assets/icons/trash.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProducts, useReferenceData } from '@/features/catalog/queries'
import { useInventoryBalances } from '@/features/inventory/queries'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { PaymentDialog } from './PaymentDialog'
import { cartSubtotal, cartTotal, lineTotal, maxDiscountForRole } from './utils'

interface CartLine {
  productId: string
  sku: string
  name: string
  unitPrice: number
  quantity: number
  unitAbbreviation: string
  stock: number
}

export function PosPage() {
  const navigate = useNavigate()
  const { role } = useAuth()
  const products = useProducts()
  const reference = useReferenceData()
  const balances = useInventoryBalances()
  const searchRef = useRef<HTMLInputElement>(null)

  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL')
  const [selectedBrandId, setSelectedBrandId] = useState<string>('ALL')
  const [cart, setCart] = useState<CartLine[]>([])
  const [discountInput, setDiscountInput] = useState('0')
  const [payOpen, setPayOpen] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

  const unitAbbreviations = useMemo(
    () => new Map((reference.data?.units ?? []).map((unit) => [unit.id, unit.abbreviation])),
    [reference.data],
  )
  const unitNames = useMemo(
    () => new Map((reference.data?.units ?? []).map((unit) => [unit.id, unit.name])),
    [reference.data],
  )
  const brandNames = useMemo(
    () => new Map((reference.data?.brands ?? []).map((brand) => [brand.id, brand.name])),
    [reference.data],
  )
  const stockByProduct = useMemo(
    () =>
      new Map(
        (balances.data ?? []).map((balance) => [balance.product_id, balance.quantity_on_hand]),
      ),
    [balances.data],
  )
  const cartProductIds = useMemo(() => new Set(cart.map((line) => line.productId)), [cart])

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return (products.data ?? [])
      .filter((product) => product.is_active)
      .filter((product) => {
        if (selectedCategoryId !== 'ALL' && product.category_id !== selectedCategoryId) return false
        if (selectedBrandId !== 'ALL' && product.brand_id !== selectedBrandId) return false
        if (!query) return true
        return [product.name, product.sku, product.barcode ?? ''].some((value) =>
          value.toLowerCase().includes(query),
        )
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [products.data, search, selectedCategoryId, selectedBrandId])

  const subtotal = cartSubtotal(cart)
  const maxDiscount = maxDiscountForRole(role, subtotal)
  const discount = Math.min(Math.max(Number(discountInput) || 0, 0), maxDiscount)
  const total = cartTotal(subtotal, discount)
  const canDiscount = can(role, 'pos.discount')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (event.key === 'F9' && cart.length > 0 && !payOpen) {
        event.preventDefault()
        setPayOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cart.length, payOpen])

  const addToCart = (productId: string) => {
    const product = products.data?.find((item) => item.id === productId)
    if (!product) return
    const stock = stockByProduct.get(productId) ?? 0
    if (stock <= 0) return

    setCart((current) => {
      const existing = current.find((line) => line.productId === productId)
      if (existing) {
        if (existing.quantity >= stock) return current
        return current.map((line) =>
          line.productId === productId ? { ...line, quantity: line.quantity + 1 } : line,
        )
      }
      return [
        ...current,
        {
          productId,
          sku: product.sku,
          name: product.name,
          unitPrice: product.sale_price,
          quantity: 1,
          unitAbbreviation: unitAbbreviations.get(product.unit_id) ?? '',
          stock,
        },
      ]
    })
  }

  const updateQuantity = (productId: string, value: number) => {
    setCart((current) =>
      current
        .map((line) =>
          line.productId === productId
            ? { ...line, quantity: Math.min(Math.max(value, 0), line.stock) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    )
  }

  const removeLine = (productId: string) => {
    setCart((current) => current.filter((line) => line.productId !== productId))
  }

  const items: CheckoutItemInput[] = cart.map((line) => ({
    product_id: line.productId,
    quantity: line.quantity,
  }))

  const categories = reference.data?.categories ?? []
  const brands = reference.data?.brands ?? []

  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col lg:flex-row">
      <section className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-5 md:px-6 md:py-6">
        <PageHeader
          eyebrow="MOSTRADOR / CAJA"
          title={t('pos.title')}
          subtitle={t('pos.subtitle')}
          actions={
            <Badge variant="pill">
              <img alt="" className="size-[15px]" src={receiptAccentIcon} />
              <span>Recibo interno</span>
            </Badge>
          }
        />

        <div className="flex flex-col gap-2.5">
          <div className="relative flex items-center">
            <img
              alt=""
              className="pointer-events-none absolute left-3 size-[18px]"
              src={searchIcon}
            />
            <Input
              ref={searchRef}
              autoFocus
              className="h-[44px] rounded-[8px] pl-10 pr-12 text-[13px]"
              placeholder={t('pos.search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <span className="kbd-chip pointer-events-none absolute right-2.5">F2</span>
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('ALL')}
                className={cn(
                  'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  selectedCategoryId === 'ALL'
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-surface text-ink-tertiary hover:bg-surface-muted',
                )}
              >
                Todas
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(category.id)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    selectedCategoryId === category.id
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-surface text-ink-tertiary hover:bg-surface-muted',
                  )}
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : null}

          {brands.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-ink-secondary">
                {t('catalog.table.brand')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedBrandId('ALL')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors',
                  selectedBrandId === 'ALL'
                    ? 'bg-accent-tint text-accent-text'
                    : 'bg-surface-muted text-ink-tertiary hover:text-ink',
                )}
              >
                Todas
              </button>
              {brands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => setSelectedBrandId(brand.id)}
                  className={cn(
                    'cursor-pointer rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors',
                    selectedBrandId === brand.id
                      ? 'bg-accent-tint text-accent-text'
                      : 'bg-surface-muted text-ink-tertiary hover:text-ink',
                  )}
                >
                  {brand.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
          <div className="flex h-[44px] items-center justify-between border-b border-line px-3.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-ink">Catálogo</h2>
              <Badge variant="neutral">{visibleProducts.length} productos</Badge>
            </div>
          </div>

          {products.isLoading || balances.isLoading ? (
            <TableSkeleton headerLabel="PRODUCTO" rows={5} className="rounded-none border-0" />
          ) : (products.error ?? balances.error) ? (
            <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : visibleProducts.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-ink-secondary">{t('pos.noProducts')}</p>
          ) : (
            <div>
              <div className="hidden h-[32px] grid-cols-[minmax(0,1fr)_92px_72px_82px_32px] items-center gap-2 border-b border-line bg-surface-table-head px-3.5 text-[10px] font-bold uppercase text-ink-secondary sm:grid xl:grid-cols-[minmax(0,1fr)_120px_96px_100px_36px]">
                <span>PRODUCTO</span>
                <span>UNIDAD</span>
                <span>STOCK</span>
                <span>PRECIO</span>
                <span>{t('catalog.table.actions')}</span>
              </div>

              <div className="divide-y divide-line">
                {visibleProducts.map((product) => {
                  const stock = stockByProduct.get(product.id) ?? 0
                  const inCart = cartProductIds.has(product.id)
                  const unitAbbr = unitAbbreviations.get(product.unit_id) ?? ''
                  const unitLabel = unitNames.get(product.unit_id) ?? (unitAbbr || 'Unidad')
                  const brandLabel = product.brand_id ? brandNames.get(product.brand_id) : undefined
                  const low = stock > 0 && stock <= product.minimum_stock

                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={stock <= 0}
                      onClick={() => addToCart(product.id)}
                      className={cn(
                        'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3.5 py-2.5 text-left transition-colors sm:grid-cols-[minmax(0,1fr)_92px_72px_82px_32px] sm:py-2 xl:grid-cols-[minmax(0,1fr)_120px_96px_100px_36px]',
                        inCart ? 'bg-surface-hover' : 'bg-surface hover:bg-canvas',
                        'disabled:cursor-not-allowed disabled:opacity-48',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={cn(
                            'flex size-[34px] shrink-0 items-center justify-center rounded-[7px]',
                            inCart ? 'bg-accent-tint' : 'bg-surface-chip',
                          )}
                        >
                          <img alt="" className="size-[18px] opacity-80" src={boxIcon} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-ink">
                            {product.name}
                          </p>
                          <p className="truncate text-[10px] text-ink-secondary">
                            <span className="font-code">{product.sku}</span>
                            {brandLabel ? ` · ${brandLabel}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="hidden text-[12px] font-medium text-ink-tertiary sm:block">
                        {unitLabel}
                      </div>

                      <div className="hidden sm:block">
                        {stock <= 0 ? (
                          <Badge variant="danger">{t('pos.outOfStock')}</Badge>
                        ) : low ? (
                          <Badge variant="danger">
                            {formatQuantity(stock)} {unitAbbr}
                          </Badge>
                        ) : (
                          <span className="font-numeric text-[12px] font-medium text-success-text">
                            {formatQuantity(stock)} {unitAbbr}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-end sm:items-start">
                        <span className="font-numeric text-[12px] font-medium text-ink">
                          {formatCurrency(product.sale_price)}
                        </span>
                        <span className="font-numeric text-[10px] text-ink-secondary sm:hidden">
                          {stock > 0 ? `${formatQuantity(stock)} ${unitAbbr}` : t('pos.outOfStock')}
                        </span>
                      </div>

                      <div className="hidden justify-end sm:flex">
                        <span
                          className={cn(
                            'flex size-[32px] items-center justify-center rounded-[7px] border',
                            inCart
                              ? 'border-accent-border bg-accent-tint'
                              : 'border-line bg-surface',
                          )}
                        >
                          <img
                            alt=""
                            className="size-[16px]"
                            src={inCart ? plusAccentIcon : plusIcon}
                          />
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>

              <div className="flex h-[43px] items-center justify-between border-t border-line px-3.5 text-[11px] text-ink-secondary">
                <span>
                  Mostrando {visibleProducts.length} producto{visibleProducts.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-ink-tertiary">
            <img alt="" className="size-[16px]" src={keyIcon} />
            <span>Atajos de mostrador</span>
          </div>
          <div className="flex items-center gap-2 text-ink-secondary">
            <span className="kbd-chip">F2</span>
            <span className="text-[10px] font-medium">Buscar</span>
            <span className="kbd-chip">F9</span>
            <span className="text-[10px] font-medium">{t('pos.pay')}</span>
          </div>
        </div>
      </section>

      <aside className="flex w-full shrink-0 flex-col justify-between gap-4 border-t border-line bg-surface px-5 py-6 lg:sticky lg:top-0 lg:h-[calc(100vh-64px)] lg:w-[406px] lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-[40px] shrink-0 items-center justify-center rounded-[9px] bg-accent-tint">
                <img alt="" className="size-[21px]" src={receiptCardIcon} />
              </div>
              <div>
                <h2 className="text-[20px] font-bold leading-tight text-ink">{t('pos.cart')}</h2>
                <p className="text-[11px] font-medium text-ink-secondary">Mostrador · BOB</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-[10px] font-semibold text-success-text">
              <span className="size-[5px] rounded-full bg-success-dot" />
              <span>En curso</span>
            </div>
          </div>

          <div>
            <div className="flex h-[25px] items-center justify-between border-b border-line text-[10px] font-bold uppercase text-ink-secondary">
              <span>ARTÍCULOS ({cart.length})</span>
              <span>IMPORTE</span>
            </div>

            {cart.length === 0 ? (
              <div className="mt-3 rounded-[8px] border border-line bg-canvas px-3 py-5">
                <p className="text-[14px] font-bold text-ink-muted">{t('pos.cart')}</p>
                <p className="mt-1 text-[12px] font-medium text-ink-secondary">
                  {t('pos.emptyCart')}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {cart.map((line) => (
                  <li key={line.productId} className="flex flex-col gap-2 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">{line.name}</p>
                        <p className="text-[11px] text-ink-secondary">
                          <span className="font-code">{line.sku}</span> · {formatCurrency(line.unitPrice)}
                          {line.unitAbbreviation ? ` / ${line.unitAbbreviation}` : ''}
                        </p>
                      </div>
                      <span className="font-numeric shrink-0 text-[13px] font-medium text-ink">
                        {formatCurrency(lineTotal(line.unitPrice, line.quantity))}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-[28px] items-center overflow-hidden rounded-[6px] border border-line bg-surface">
                          <button
                            type="button"
                            aria-label={`Disminuir ${line.name}`}
                            onClick={() => updateQuantity(line.productId, line.quantity - 1)}
                            className="flex h-full w-[25px] cursor-pointer items-center justify-center hover:bg-canvas"
                          >
                            <img alt="" className="size-[13px]" src={minusIcon} />
                          </button>
                          <input
                            aria-label={`Cantidad de ${line.name}`}
                            className="font-numeric h-full w-[54px] bg-surface-subtle text-center text-[11px] font-medium text-ink focus:outline-none"
                            type="number"
                            step="0.001"
                            min="0"
                            max={line.stock}
                            value={line.quantity}
                            onChange={(event) => {
                              const value = Number(event.target.value)
                              if (!Number.isNaN(value)) updateQuantity(line.productId, value)
                            }}
                          />
                          <button
                            type="button"
                            aria-label={`Aumentar ${line.name}`}
                            onClick={() => updateQuantity(line.productId, line.quantity + 1)}
                            className="flex h-full w-[25px] cursor-pointer items-center justify-center hover:bg-canvas"
                          >
                            <img alt="" className="size-[13px]" src={plusIcon} />
                          </button>
                        </div>
                        {line.unitAbbreviation ? (
                          <span className="rounded-[6px] border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-ink-tertiary">
                            {line.unitAbbreviation}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        aria-label={`Quitar ${line.name}`}
                        onClick={() => removeLine(line.productId)}
                        className="flex size-[26px] cursor-pointer items-center justify-center rounded-[6px] hover:bg-danger-bg"
                      >
                        <img alt="" className="size-[15px]" src={trashIcon} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="space-y-2 rounded-[9px] border border-line bg-canvas p-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink-secondary">{t('pos.subtotal')}</span>
              <span className="font-numeric font-medium text-ink">{formatCurrency(subtotal)}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[12px]">
              <Label htmlFor="pos-discount" className="font-medium text-ink-secondary">
                {t('pos.discount')}
              </Label>
              <Input
                id="pos-discount"
                className="font-numeric h-[32px] w-28 text-right text-[12px]"
                type="number"
                step="0.01"
                min="0"
                disabled={!canDiscount || maxDiscount === 0}
                value={discountInput}
                onChange={(event) => setDiscountInput(event.target.value)}
              />
            </div>

            {canDiscount ? (
              <p className="text-right text-[11px] text-ink-secondary">
                {t('pos.discountMax')}: <span className="font-numeric">{formatCurrency(maxDiscount)}</span>
              </p>
            ) : null}

            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink-secondary">{t('pos.discountApplied')}</span>
              <span className="font-numeric font-medium text-ink">-{formatCurrency(discount)}</span>
            </div>

            <div className="h-px w-full bg-line" />

            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-ink">{t('pos.total')}</span>
              <span className="font-numeric text-[25px] font-medium leading-none text-ink">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          <Button
            className="h-[46px] w-full justify-between rounded-[8px] px-3 text-[14px] font-bold"
            size="lg"
            disabled={cart.length === 0}
            onClick={() => setPayOpen(true)}
          >
            <span>
              {t('pos.pay')}
              {cart.length > 0 ? `  ${formatCurrency(total)}` : ''}
            </span>
            <span className="flex items-center gap-2">
              <span className="rounded-[4px] bg-brand-hover px-1.5 py-0.5 text-[10px] font-bold text-brand-ink">
                F9
              </span>
              <img alt="" className="size-[18px]" src={arrowRightIcon} />
            </span>
          </Button>

          <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
            <img alt="" className="size-[14px] shrink-0" src={infoIcon} />
            <span>Se emitirá un recibo interno, no una factura fiscal.</span>
          </div>
        </div>
      </aside>

      {payOpen ? (
        <PaymentDialog
          total={total}
          idempotencyKey={idempotencyKey}
          items={items}
          discountTotal={discount}
          onClose={() => setPayOpen(false)}
          onCompleted={(saleId) => {
            setPayOpen(false)
            setCart([])
            setDiscountInput('0')
            setIdempotencyKey(crypto.randomUUID())
            navigate(`/sales/${saleId}`)
          }}
        />
      ) : null}
    </div>
  )
}
