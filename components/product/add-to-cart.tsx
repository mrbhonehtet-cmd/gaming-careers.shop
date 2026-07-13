'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus, ShoppingBag, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCart } from '@/components/providers/cart-provider'
import { isInStock } from '@/lib/format'
import type { Product } from '@/lib/types'

export function AddToCart({ product }: { product: Product }) {
  const { addItem } = useCart()
  const router = useRouter()
  const [quantity, setQuantity] = useState(1)
  const [gameId, setGameId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  const inStock = isInStock(product)
  const maxQty =
    product.product_type === 'PHYSICAL' ? Math.max(product.stock_quantity, 1) : 99

  function handleAdd() {
    setError(null)
    if (product.requires_game_id && !gameId.trim()) {
      setError(product.game_id_label || 'Please enter your game ID.')
      return
    }
    addItem(product, {
      quantity,
      game_id: product.requires_game_id ? gameId.trim() : null,
    })
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  function handleBuyNow() {
    setError(null)
    if (product.requires_game_id && !gameId.trim()) {
      setError(product.game_id_label || 'Please enter your game ID.')
      return
    }
    addItem(product, {
      quantity,
      game_id: product.requires_game_id ? gameId.trim() : null,
    })
    router.push('/cart')
  }

  if (!inStock) {
    return (
      <div className="rounded-lg border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
        This item is currently out of stock. Please check back later.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {product.requires_game_id && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="game-id">{product.game_id_label || 'Enter your game ID'}</Label>
          <Input
            id="game-id"
            value={gameId}
            onChange={(e) => setGameId(e.target.value)}
            placeholder={product.game_id_placeholder || 'Your game ID'}
            aria-invalid={!!error}
          />
          <p className="text-xs text-muted-foreground">
            Double-check this — digital top-ups are delivered to this ID and cannot be reversed.
          </p>
        </div>
      )}

      <div className="flex items-center gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Quantity</Label>
          <div className="flex h-10 items-center rounded-lg border border-input">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex size-10 items-center justify-center rounded-l-lg hover:bg-muted disabled:opacity-40"
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
            >
              <Minus className="size-4" />
            </button>
            <span className="w-10 text-center text-sm font-medium tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              className="flex size-10 items-center justify-center rounded-r-lg hover:bg-muted disabled:opacity-40"
              disabled={quantity >= maxQty}
              aria-label="Increase quantity"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </div>
        {product.product_type === 'PHYSICAL' && product.stock_quantity <= product.low_stock_threshold && (
          <p className="mt-6 text-xs font-medium text-destructive">
            Only {product.stock_quantity} left in stock
          </p>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button size="lg" className="h-11 flex-1" onClick={handleBuyNow}>
          <ShoppingBag className="size-4" />
          Buy now
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-11 flex-1"
          onClick={handleAdd}
        >
          {added ? (
            <>
              <Check className="size-4" />
              Added to cart
            </>
          ) : (
            'Add to cart'
          )}
        </Button>
      </div>
    </div>
  )
}
