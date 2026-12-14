import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  addItemToCart,
  calculateCartTotals,
  clearCartState,
  collectCartIssues,
  readCartFromStorage,
  removeCartItem,
  syncCartWithProducts,
  updateCartItemQuantity,
  updatePriceSnapshots,
  writeCartToStorage,
  type CartProductSnapshot,
  type CartState,
  type CartTotals,
  type CartValidationIssue,
} from '../lib/cart'

export interface CartActionResult {
  error?: string
}

export interface CartContextValue {
  cart: CartState
  totals: CartTotals
  isEmpty: boolean
  addItem: (product: CartProductSnapshot, quantity?: number) => CartActionResult
  updateQuantity: (productId: string, quantity: number) => CartActionResult
  removeItem: (productId: string) => void
  clearCart: () => void
  validateAgainstProducts: (products: CartProductSnapshot[]) => CartValidationIssue[]
  syncWithProducts: (products: CartProductSnapshot[]) => {
    cart: CartState
    issues: CartValidationIssue[]
  }
  acceptCurrentPrices: (products: CartProductSnapshot[]) => void
}

const CartContext = createContext<CartContextValue | null>(null)

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(() => readCartFromStorage())
  // Mirror of the latest cart so consecutive actions in the same tick never
  // operate on stale closures (e.g. a fast double click on "Agregar").
  const cartRef = useRef(cart)

  const commit = useCallback((next: CartState) => {
    cartRef.current = next
    setCart(next)
    writeCartToStorage(getStorage(), next)
  }, [])

  const addItem = useCallback(
    (product: CartProductSnapshot, quantity = 1): CartActionResult => {
      const result = addItemToCart(cartRef.current, product, quantity)
      if (result.error) return { error: result.error }
      commit(result.cart)
      return {}
    },
    [commit],
  )

  const updateQuantity = useCallback(
    (productId: string, quantity: number): CartActionResult => {
      const result = updateCartItemQuantity(cartRef.current, productId, quantity)
      if (result.error) return { error: result.error }
      commit(result.cart)
      return {}
    },
    [commit],
  )

  const removeItem = useCallback(
    (productId: string) => {
      commit(removeCartItem(cartRef.current, productId))
    },
    [commit],
  )

  const clearCart = useCallback(() => {
    commit(clearCartState())
  }, [commit])

  const validateAgainstProducts = useCallback(
    (products: CartProductSnapshot[]): CartValidationIssue[] =>
      collectCartIssues(cartRef.current, products),
    [],
  )

  const syncWithProducts = useCallback(
    (products: CartProductSnapshot[]) => {
      const result = syncCartWithProducts(cartRef.current, products)
      commit(result.cart)
      return result
    },
    [commit],
  )

  const acceptCurrentPrices = useCallback(
    (products: CartProductSnapshot[]) => {
      commit(updatePriceSnapshots(cartRef.current, products))
    },
    [commit],
  )

  const totals = useMemo(() => calculateCartTotals(cart.items), [cart.items])

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      totals,
      isEmpty: cart.items.length === 0,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      validateAgainstProducts,
      syncWithProducts,
      acceptCurrentPrices,
    }),
    [
      cart,
      totals,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      validateAgainstProducts,
      syncWithProducts,
      acceptCurrentPrices,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error('useCart debe usarse dentro de <CartProvider>')
  }

  return context
}
