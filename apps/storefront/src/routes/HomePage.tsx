import ProductList from '../components/ProductList'

export default function HomePage() {
  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Catálogo</h1>
        <p className="text-gray-600">
          Explora nuestros productos de ferretería y construcción
        </p>
      </div>
      <ProductList />
    </div>
  )
}
