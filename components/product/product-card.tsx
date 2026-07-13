import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { ProductTypeBadge } from './product-type-badge'
import { Price } from './price'
import { discountPercent, hasDiscount, isInStock } from '@/lib/format'
import type { Product } from '@/lib/types'

export function ProductCard({ product }: { product: Product }) {
  const inStock = isInStock(product)
  const off = discountPercent(product)

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden bg-secondary/50">
        <Image
          src={product.images[0] || '/placeholder.svg'}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <ProductTypeBadge type={product.product_type} />
        </div>
        {hasDiscount(product) && (
          <span className="absolute right-2 top-2">
            <Badge variant="destructive">-{off}%</Badge>
          </span>
        )}
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Badge variant="muted">Out of stock</Badge>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {product.name}
        </h3>
        <div className="mt-auto">
          <Price product={product} />
        </div>
      </div>
    </Link>
  )
}
