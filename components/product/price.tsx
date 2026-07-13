import { cn } from '@/lib/utils'
import { effectivePrice, formatMMK, hasDiscount } from '@/lib/format'
import type { Product } from '@/lib/types'

export function Price({ product, className }: { product: Product; className?: string }) {
  const discounted = hasDiscount(product)
  return (
    <div className={cn('flex flex-wrap items-baseline gap-2', className)}>
      <span className="font-semibold text-foreground">{formatMMK(effectivePrice(product))}</span>
      {discounted && (
        <span className="text-sm text-muted-foreground line-through">
          {formatMMK(product.base_price)}
        </span>
      )}
    </div>
  )
}
