import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import { CartProvider } from './hooks/useCart'
import Header from './components/layout/Header'
import Footer from './components/layout/Footer'
import HomePage from './routes/HomePage'
import ProductPage from './routes/ProductPage'
import CartPage from './routes/CartPage'
import CheckoutPage from './routes/CheckoutPage'
import OrderPage from './routes/OrderPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
})

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <HomePage />
        </main>
        <Footer />
      </div>
    ),
  },
  {
    path: '/producto/:id',
    element: (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <ProductPage />
        </main>
        <Footer />
      </div>
    ),
  },
  {
    path: '/carrito',
    element: (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <CartPage />
        </main>
        <Footer />
      </div>
    ),
  },
  {
    path: '/checkout',
    element: (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <CheckoutPage />
        </main>
        <Footer />
      </div>
    ),
  },
  {
    path: '/pedido/:token',
    element: (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <OrderPage />
        </main>
        <Footer />
      </div>
    ),
  },
])

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
