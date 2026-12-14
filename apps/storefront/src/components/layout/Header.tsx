import { Link } from 'react-router-dom'
import { formatQuantity } from '@storeops/shared'
import { useCart } from '../../hooks/useCart'

export default function Header() {
  const { totals, isEmpty } = useCart()

  return (
    <header className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link
            to="/"
            className="text-xl font-bold text-gray-900 hover:text-gray-700 transition-colors"
          >
            Ferretería
          </Link>

          <nav className="hidden md:flex space-x-8">
            <Link
              to="/"
              className="text-gray-600 hover:text-gray-900 transition-colors"
            >
              Inicio
            </Link>
            <Link
              to="/carrito"
              className="text-gray-600 hover:text-gray-900 transition-colors"
            >
              Carrito
            </Link>
          </nav>

          <div className="flex items-center space-x-4">
            <Link
              to="/carrito"
              className="relative p-2 text-gray-600 hover:text-gray-900 transition-colors"
              aria-label={
                isEmpty
                  ? 'Ver carrito'
                  : `Ver carrito, ${formatQuantity(totals.itemCount)} en el carrito`
              }
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              {!isEmpty && (
                <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
                  {formatQuantity(totals.itemCount)}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
