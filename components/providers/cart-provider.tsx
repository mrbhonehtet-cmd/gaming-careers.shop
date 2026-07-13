'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { CartLine, Product } from '@/lib/types'
import { effectivePrice } from '@/lib/format'

interface AddOptions {
  quantity?: number
  game_id?: string | null
}

interface CartContextValue {
  lines: CartLine[]
  count: number
  subtotal: number
  addItem: (product: Product, options?: AddOptions) => void
  updateQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)
const KEY = 'kzs.cart.v1'

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY)
      if (raw) setLines(JSON.parse(raw) as CartLine[])
    } catch {
      // ignore
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(KEY, JSON.stringify(lines))
  }, [lines, hydrated])

  function addItem(product: Product, options?: AddOptions) {
    const quantity = options?.quantity ?? 1
    const gameId = options?.game_id ?? null
    setLines((prev) => {
      // Digital lines that capture a specific game id stay separate so each
      // top-up can target a different account.
      const key = (l: CartLine) =>
        l.productId === product.id && (l.game_id ?? null) === gameId
      const existing = prev.find(key)
      if (existing) {
        return prev.map((l) =>
          key(l) ? { ...l, quantity: l.quantity + quantity } : l,
        )
      }
      const line: CartLine = {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        product_type: product.product_type,
        unit_price: effectivePrice(product),
        quantity,
        image: product.images[0] ?? null,
        game_id: gameId,
      }
      return [...prev, line]
    })
  }

  function updateQuantity(productId: string, quantity: number) {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) => (l.productId === productId ? { ...l, quantity } : l)),
    )
  }

  function removeItem(productId: string) {
    setLines((prev) => prev.filter((l) => l.productId !== productId))
  }

  function clear() {
    setLines([])
  }

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((n, l) => n + l.quantity, 0)
    const subtotal = lines.reduce((s, l) => s + l.unit_price * l.quantity, 0)
    return { lines, count, subtotal, addItem, updateQuantity, removeItem, clear }
  }, [lines])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
