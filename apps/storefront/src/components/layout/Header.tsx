import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import { Button, Dialog, QuantityStepper } from '@storeops/ui'
import { useCart } from '../../hooks/useCart'
import { useProducts } from '../../hooks/useProducts'

export default function Header() {
  const { cart, totals, removeItem, updateQuantity } = useCart()
  const location = useLocation()
  const navigate = useNavigate()
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('q') ?? '')
  const [menuOpen, setMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  const whatsapp = import.meta.env.VITE_STORE_WHATSAPP as string | undefined
  const storeHours = import.meta.env.VITE_STORE_HOURS as string | undefined
  const suggestions = useProducts({ page: 1, pageSize: 5, filters: { search: search.trim() || undefined }, enabled: search.trim().length > 1 })

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/?q=${encodeURIComponent(query)}` : '/')
    setMenuOpen(false)
  }

  return (
    <>
      <div className="bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-xs font-medium sm:text-sm">
          <span className="text-brand">●</span>
          Retiro en tienda · Envíos coordinados · QR y transferencia{storeHours ? ` · Atención: ${storeHours}` : ''}
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-[72px] items-center gap-4">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-surface-subtle md:hidden"
              aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={menuOpen}
            >
              <span aria-hidden="true" className="text-2xl leading-none">{menuOpen ? '×' : '☰'}</span>
            </button>
            <Link to="/" className="flex min-w-fit items-center gap-2" aria-label="Ferro Norte, inicio">
              <span className="flex size-10 items-center justify-center rounded-md bg-brand text-xl font-black text-brand-ink">F</span>
              <span className="hidden leading-tight sm:block">
                <span className="block text-lg font-extrabold tracking-tight text-ink">FERRO NORTE</span>
                <span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-ink-secondary">Ferretería</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-7 pl-5 md:flex" aria-label="Navegación principal">
              <Link to="/" className="text-sm font-semibold text-ink hover:text-accent-text">Inicio</Link>
              <Link to="/#catalogo" className="text-sm font-semibold text-ink hover:text-accent-text">Catálogo</Link>
              <a href="#contacto" className="text-sm font-semibold text-ink hover:text-accent-text">Contacto</a>
            </nav>

            <form onSubmit={submitSearch} role="search" className="relative ml-auto hidden max-w-xl flex-1 md:block">
              <label htmlFor="store-search" className="sr-only">Buscar productos</label>
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-subtle">⌕</span>
                <input
                  id="store-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                  placeholder="¿Qué estás buscando?"
                  className="h-11 w-full rounded-md border border-line-strong bg-surface-subtle pl-11 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-accent-border-strong focus:ring-2 focus:ring-focus/20"
                />
              </div>
              {searchFocused && search.trim().length > 1 && suggestions.data?.data.length ? (
                <ul className="absolute inset-x-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-md border border-line bg-white py-1 shadow-lg" aria-label="Sugerencias de productos">
                  {suggestions.data.data.map((product) => (
                    <li key={product.id}>
                      <Link to={`/producto/${product.id}`} onMouseDown={() => setSearchFocused(false)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-subtle">
                        <span className="line-clamp-1 font-medium text-ink">{product.name}</span>
                        <span className="shrink-0 text-xs font-semibold text-accent-text">{formatCurrency(product.sale_price)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </form>

            {whatsapp ? (
              <a
                href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="hidden h-11 items-center rounded-md border border-success-border px-3 text-sm font-semibold text-success-text transition hover:bg-success-bg lg:inline-flex"
              >
                WhatsApp
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex size-11 items-center justify-center rounded-md text-ink transition hover:bg-accent-tint hover:text-accent-text"
              aria-label={`Abrir carrito, ${formatQuantity(totals.itemCount)} productos`}
            >
              <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h2l2.1 10.1a2 2 0 002 1.6h8.8a2 2 0 001.9-1.4L22 8H6M10 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z" />
              </svg>
              {totals.itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-brand-ink">
                  {formatQuantity(totals.itemCount)}
                </span>
              )}
            </button>
          </div>
          <form onSubmit={submitSearch} role="search" className="pb-3 md:hidden">
            <label htmlFor="store-search-mobile" className="sr-only">Buscar productos</label>
            <input
              id="store-search-mobile"
              type="search"
              list="store-product-suggestions"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar herramientas y materiales"
              className="h-11 w-full rounded-md border border-line-strong bg-surface-subtle px-4 text-sm outline-none focus:border-accent-border-strong focus:ring-2 focus:ring-focus/20"
            />
            <datalist id="store-product-suggestions">
              {suggestions.data?.data.map((product) => <option key={product.id} value={product.name} />)}
            </datalist>
          </form>
          {menuOpen && (
            <nav className="grid gap-1 border-t border-line py-3 md:hidden" aria-label="Navegación móvil">
              <Link onClick={() => setMenuOpen(false)} to="/" className="rounded-md px-3 py-3 text-sm font-semibold hover:bg-surface-subtle">Inicio</Link>
              <Link onClick={() => setMenuOpen(false)} to="/#catalogo" className="rounded-md px-3 py-3 text-sm font-semibold hover:bg-surface-subtle">Catálogo</Link>
              <a onClick={() => setMenuOpen(false)} href="#contacto" className="rounded-md px-3 py-3 text-sm font-semibold hover:bg-surface-subtle">Contacto</a>
              {whatsapp && <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} className="rounded-md px-3 py-3 text-sm font-semibold text-success-text">Escríbenos por WhatsApp</a>}
            </nav>
          )}
        </div>
      </header>
      <Dialog
        open={cartOpen}
        onOpenChange={setCartOpen}
        title="Tu carrito"
        description={cart.items.length ? `${formatQuantity(totals.itemCount)} productos · ${formatCurrency(totals.subtotal)}` : 'Tus productos aparecerán aquí.'}
        variant="drawer"
        side="right"
        size="md"
        footer={cart.items.length ? <Link to="/carrito" onClick={() => setCartOpen(false)} className="flex h-12 w-full items-center justify-center rounded-md bg-brand px-5 text-sm font-bold text-brand-ink hover:bg-brand-hover">Ver carrito y continuar</Link> : <Button variant="outline" className="w-full" onClick={() => setCartOpen(false)}>Seguir comprando</Button>}
      >
        {cart.items.length ? (
          <ul className="divide-y divide-line">
            {cart.items.map((item) => (
              <li key={item.productId} className="flex gap-3 py-4">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-xl text-ink-subtle" aria-hidden="true">▧</div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold text-ink">{item.nameSnapshot}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <QuantityStepper
                      value={item.quantity}
                      onChange={(quantity) => { updateQuantity(item.productId, quantity) }}
                      min={item.allowsFraction ? 0.001 : 1}
                      max={item.availableQty ?? undefined}
                      step={item.allowsFraction ? 0.001 : 1}
                      allowDecimal={item.allowsFraction}
                      label={`cantidad de ${item.nameSnapshot}`}
                    />
                    <span className="text-xs font-semibold text-ink">{formatCurrency(item.priceSnapshot * item.quantity)}</span>
                  </div>
                  <button type="button" onClick={() => removeItem(item.productId)} className="mt-1 min-h-8 text-xs font-semibold text-danger-text hover:underline">Quitar</button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-12 text-center">
            <span className="text-4xl text-ink-subtle" aria-hidden="true">□</span>
            <p className="mt-3 font-semibold text-ink">Tu carrito está vacío</p>
            <p className="mt-1 text-sm text-ink-secondary">Explora el catálogo y agrega productos.</p>
          </div>
        )}
      </Dialog>
    </>
  )
}
