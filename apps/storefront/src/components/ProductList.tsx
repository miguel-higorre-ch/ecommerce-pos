import { useState } from 'react'
import { useProducts, useCategories } from '../hooks/useProducts'
import type { ProductFilters } from '../lib/types'
import ProductCard from './ProductCard'

const PAGE_SIZE = 12

export default function ProductList() {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<ProductFilters>({})
  const [searchInput, setSearchInput] = useState('')

  const {
    data: products,
    isLoading,
    error,
  } = useProducts({
    page,
    pageSize: PAGE_SIZE,
    filters,
  })

  const { data: categories = [] } = useCategories()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setFilters({ ...filters, search: searchInput || undefined })
    setPage(1)
  }

  const handleCategoryChange = (category: string) => {
    setFilters({
      ...filters,
      category: category === 'all' ? undefined : category,
    })
    setPage(1)
  }

  const handlePageChange = (newPage: number) => {
    setPage(newPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const filtersBar = (
    <div className="mb-8 space-y-4">
      <form onSubmit={handleSearch} className="flex gap-2">
        <label htmlFor="search" className="sr-only">
          Buscar productos
        </label>
        <input
          id="search"
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Buscar productos..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          aria-label="Buscar productos"
        />
        <button
          type="submit"
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Buscar
        </button>
      </form>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="text-sm text-gray-600 self-center mr-2">Categorías:</span>
          <button
            onClick={() => handleCategoryChange('all')}
            className={`px-3 py-1 rounded-full text-sm transition-colors ${
              !filters.category
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
            aria-label="Todas las categorías"
            aria-pressed={!filters.category}
          >
            Todas
          </button>
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => handleCategoryChange(category)}
              className={`px-3 py-1 rounded-full text-sm transition-colors ${
                filters.category === category
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              aria-label={`Filtrar por ${category}`}
              aria-pressed={filters.category === category}
            >
              {category}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {filtersBar}

      {isLoading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          role="status"
          aria-live="polite"
          aria-label="Cargando productos"
        >
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-gray-100 rounded-lg h-80 animate-pulse" aria-hidden="true" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center" role="alert">
          <h2 className="text-lg font-semibold text-red-900 mb-2">Error al cargar productos</h2>
          <p className="text-red-700">
            {error instanceof Error ? error.message : 'Intente nuevamente más tarde'}
          </p>
        </div>
      ) : !products || products.data.length === 0 ? (
        <div className="text-center py-12" role="status">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">No se encontraron productos</h2>
          <p className="text-gray-600">
            {filters.search || filters.category
              ? 'Intenta con otros filtros de búsqueda'
              : 'No hay productos disponibles en este momento'}
          </p>
        </div>
      ) : (
        <>
          {/* Product Grid */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            role="list"
            aria-label="Lista de productos"
          >
            {products.data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {/* Pagination */}
          {products.totalPages > 1 && (
            <div
              className="mt-8 flex justify-center items-center gap-2"
              role="navigation"
              aria-label="Paginación de productos"
            >
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 1}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                aria-label="Página anterior"
              >
                Anterior
              </button>
              <span className="text-sm text-gray-600">
                Página {page} de {products.totalPages}
              </span>
              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={page === products.totalPages}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                aria-label="Página siguiente"
              >
                Siguiente
              </button>
            </div>
          )}

          {/* Results count */}
          <p className="mt-4 text-sm text-gray-600 text-center">
            Mostrando {products.data.length} de {products.total} productos
          </p>
        </>
      )}
    </div>
  )
}
