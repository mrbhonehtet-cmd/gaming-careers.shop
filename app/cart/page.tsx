'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react'
import { useCart } from '@/components/providers/cart-provider'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatMMK } from '@/lib/format'

export default function CartPage() {
  const { lines, subtotal, updateQuantity, removeItem, count } = useCart()
  const router = useRouter()

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary">
          <ShoppingBag className="size-6 text-muted-foreground" />
        </span>
        <h1 className="mt-5 font-heading text-2xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Browse top-ups, gift cards, and gaming gear to get started.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Shop products <ArrowRight className="size-4" />
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-6 font-heading text-3xl font-semibold tracking-tight">
        Your cart <span className="text-muted-foreground">({count})</span>
      </h1>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
          {lines.map((line) => (
            <li key={`${line.productId}-${line.game_id ?? ''}`} className="flex gap-4 p-4">
              <Link
                href={`/product/${line.slug}`}
                className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary/40"
              >
                <Image
                  src={line.image || '/placeholder.svg'}
                  alt={line.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </Link>

              <div className="flex flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/product/${line.slug}`} className="text-sm font-medium hover:underline">
                    {line.name}
                  </Link>
                  <button
                    onClick={() => removeItem(line.productId)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Remove item"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={line.product_type === 'DIGITAL' ? 'accent' : 'secondary'}>
                    {line.product_type === 'DIGITAL' ? 'Digital' : 'Physical'}
                  </Badge>
                  {line.game_id && (
                    <span className="text-xs text-muted-foreground">ID: {line.game_id}</span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <div className="flex h-9 items-center rounded-lg border border-input">
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.productId, line.quantity - 1)}
                      className="flex size-9 items-center justify-center rounded-l-lg hover:bg-muted"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-medium tabular-nums">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(line.productId, line.quantity + 1)}
                      className="flex size-9 items-center justify-center rounded-r-lg hover:bg-muted"
                      aria-label="Increase quantity"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  <span className="text-sm font-semibold">
                    {formatMMK(line.unit_price * line.quantity)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-xl border border-border bg-card p-5">
          <h2 className="font-heading text-lg font-semibold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium">{formatMMK(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="text-muted-foreground">Calculated after checkout</dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-border pt-4">
            <span className="font-semibold">Total</span>
            <span className="font-heading text-lg font-semibold">{formatMMK(subtotal)}</span>
          </div>
          <Button
            size="lg"
            className="mt-5 h-11 w-full"
            onClick={() => router.push('/checkout')}
          >
            Proceed to checkout <ArrowRight className="size-4" />
          </Button>
          <Link
            href="/products"
            className="mt-3 block text-center text-sm text-muted-foreground hover:text-foreground"
          >
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  )
}
