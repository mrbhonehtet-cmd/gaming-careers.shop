import { Zap, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { ProductType } from '@/lib/types'

export function ProductTypeBadge({ type }: { type: ProductType }) {
  if (type === 'DIGITAL') {
    return (
      <Badge variant="accent">
        <Zap className="size-3" />
        Digital
      </Badge>
    )
  }
  return (
    <Badge variant="secondary">
      <Truck className="size-3" />
      Physical
    </Badge>
  )
}
