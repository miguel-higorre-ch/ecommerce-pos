import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Dialog, EmptyState, Pagination, Select, Skeleton } from '@storeops/ui'
import { useProducts, useCategories } from '../hooks/useProducts'
import type { ProductFilters } from '../lib/types'
import ProductCard from './ProductCard'

const PAGE_SIZE = 12

export default function ProductList() {
  const [searchParams] = useSearchParams()
  const routeSearch = searchParams.get('q') ?? ''
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<ProductFilters>(() => ({ search: routeSearch || undefined }))
  const [searchInput, setSearchInput] = useState(routeSearch)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  useEffect(() => {
    setSearchInput(routeSearch)
    setFilters((current) => ({ ...current, search: routeSearch || undefined }))
    setPage(1)
  }, [routeSearch])

  const productsQuery = useProducts({ page, pageSize: PAGE_SIZE, filters })
  const products = productsQuery.data
  const { data: categories = [] } = useCategories()
  const activeCount = [filters.category, filters.minPrice !== undefined || filters.maxPrice !== undefined, filters.inStock].filter(Boolean).length

  const updateFilter = (next: Partial<ProductFilters>) => {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }

  const applyPriceRange = () => {
    const min = minPrice === '' ? undefined : Number(minPrice)
    const max = maxPrice === '' ? undefined : Number(maxPrice)
    updateFilter({ minPrice: Number.isFinite(min) ? min : undefined, maxPrice: Number.isFinite(max) ? max : undefined })
  }

  const clearFilters = () => {
    setMinPrice('')
    setMaxPrice('')
    setSearchInput('')
    setFilters({ sort: filters.sort })
    setPage(1)
  }

  const categoryFilters = (
    <fieldset className="space-y-2">
      <legend className="mb-3 text-sm font-bold text-ink">Categorías</legend>
      <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-ink-secondary hover:bg-surface-subtle">
        <input type="radio" name="category" checked={!filters.category} onChange={() => updateFilter({ category: undefined })} className="size-4 accent-brand-active" />
        Todas las categorías
      </label>
      {categories.map((category) => (
        <label key={category} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-ink-secondary hover:bg-surface-subtle">
          <input type="radio" name="category" checked={filters.category === category} onChange={() => updateFilter({ category })} className="size-4 accent-brand-active" />
          {category}
        </label>
      ))}
    </fieldset>
  )

  const priceFilters = (
    <fieldset className="space-y-3 border-t border-line pt-5">
      <legend className="text-sm font-bold text-ink">Rango de precio</legend>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-secondary">Mínimo
          <input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} onBlur={applyPriceRange} placeholder="Bs 0" className="mt-1 h-10 w-full rounded-md border border-line-strong px-2 text-sm text-ink focus:border-accent-border-strong focus:outline-none focus:ring-2 focus:ring-focus/20" />
        </label>
        <label className="text-xs text-ink-secondary">Máximo
          <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} onBlur={applyPriceRange} placeholder="Sin límite" className="mt-1 h-10 w-full rounded-md border border-line-strong px-2 text-sm text-ink focus:border-accent-border-strong focus:outline-none focus:ring-2 focus:ring-focus/20" />
        </label>
      </div>
      <Button variant="outline" size="sm" onClick={applyPriceRange}>Aplicar precio</Button>
    </fieldset>
  )

  const availabilityFilter = (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-line pt-4 text-sm font-medium text-ink">
      <input type="checkbox" checked={filters.inStock ?? false} onChange={(event) => updateFilter({ inStock: event.target.checked || undefined })} className="size-4 rounded accent-brand-active" />
      Solo productos con stock
    </label>
  )

  return (
    <section id="catalogo" className="scroll-mt-32 bg-canvas">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.14em] text-accent-text">Ferretería para tus proyectos</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Catálogo de productos</h2>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button variant="outline" className="lg:hidden" onClick={() => setMobileFiltersOpen(true)}>
              Filtrar{activeCount > 0 ? ` (${activeCount})` : ''}
            </Button>
            <label className="flex flex-1 items-center gap-2 text-sm text-ink-secondary sm:flex-none">
              <span className="hidden sm:inline">Ordenar</span>
              <Select aria-label="Ordenar productos" value={filters.sort ?? 'relevance'} onChange={(event) => updateFilter({ sort: event.target.value as ProductFilters['sort'] })} className="min-w-44">
                <option value="relevance">Relevancia</option>
                <option value="price-asc">Precio: menor a mayor</option>
                <option value="price-desc">Precio: mayor a menor</option>
                <option value="name">Nombre</option>
              </Select>
            </label>
          </div>
        </div>

        <form onSubmit={(event) => { event.preventDefault(); updateFilter({ search: searchInput.trim() || undefined }) }} className="mb-5 flex gap-2 lg:hidden">
          <label htmlFor="catalog-search" className="sr-only">Buscar en el catálogo</label>
          <input id="catalog-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Buscar en el catálogo" className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-white px-4 text-sm outline-none focus:border-accent-border-strong focus:ring-2 focus:ring-focus/20" />
          <Button type="submit">Buscar</Button>
        </form>

        {activeCount > 0 || filters.search ? (
          <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Filtros aplicados">
            {filters.search && <span className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-secondary">Búsqueda: {filters.search}</span>}
            {filters.category && <span className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-secondary">{filters.category}</span>}
            {(filters.minPrice !== undefined || filters.maxPrice !== undefined) && <span className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-secondary">Rango de precio</span>}
            {filters.inStock && <span className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-secondary">Con stock</span>}
            <button type="button" onClick={clearFilters} className="min-h-9 px-2 text-xs font-semibold text-accent-text underline">Limpiar filtros</button>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="hidden h-fit space-y-5 rounded-lg border border-line bg-white p-5 lg:block" aria-label="Filtros de productos">
            <div className="flex items-center justify-between"><h3 className="font-bold text-ink">Filtros</h3><button type="button" onClick={clearFilters} className="text-xs font-semibold text-accent-text hover:underline">Limpiar</button></div>
            {categoryFilters}{priceFilters}{availabilityFilter}
          </aside>

          <div className="min-w-0">
            <div className="mb-4 flex items-center justify-between text-sm text-ink-secondary" aria-live="polite">
              <span>{products ? `${products.total} productos` : 'Cargando catálogo'}</span>
              {products?.total ? <span>Mostrando {products.data.length} de {products.total}</span> : null}
            </div>

            {productsQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4" role="status" aria-label="Cargando productos">
                {Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-lg border border-line bg-white p-3"><Skeleton className="aspect-square w-full" /><Skeleton className="mt-4 h-4 w-3/4" /><Skeleton className="mt-3 h-6 w-1/2" /><Skeleton className="mt-4 h-11 w-full" /></div>)}
              </div>
            ) : productsQuery.isError ? (
              <div className="rounded-lg border border-danger-border bg-danger-bg p-8 text-center" role="alert">
                <h3 className="text-lg font-bold text-danger-text">No pudimos cargar el catálogo</h3>
                <p className="mt-2 text-sm text-danger-text">Revisa tu conexión e intenta nuevamente.</p>
                <Button className="mt-5" onClick={() => void productsQuery.refetch()}>Reintentar</Button>
              </div>
            ) : !products || products.data.length === 0 ? (
              <div className="rounded-lg border border-line bg-white p-8">
                <EmptyState title="No encontramos productos" description="Prueba otra búsqueda o quita algunos filtros para ver más opciones." action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>} />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4" role="list" aria-label="Productos disponibles">
                  {products.data.map((product) => <ProductCard key={product.id} product={product} />)}
                </div>
                {products.totalPages > 1 && <div className="mt-8"><Pagination page={page} totalPages={products.totalPages} onPageChange={(nextPage) => { setPage(nextPage); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }) }} /></div>}
              </>
            )}
          </div>
        </div>
      </div>

      <Dialog open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen} title="Filtrar productos" description="Elige las opciones que quieres aplicar." variant="drawer" side="bottom" size="lg" footer={<div className="flex w-full gap-3"><Button variant="outline" className="flex-1" onClick={clearFilters}>Limpiar</Button><Button className="flex-1" onClick={() => setMobileFiltersOpen(false)}>Ver productos</Button></div>}>
        <div className="space-y-5">{categoryFilters}{priceFilters}{availabilityFilter}</div>
      </Dialog>
    </section>
  )
}
