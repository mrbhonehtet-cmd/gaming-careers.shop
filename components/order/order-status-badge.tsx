import { Badge } from '@/components/ui/badge'
import { statusLabel } from '@/lib/format'
import type { OrderStatus } from '@/lib/types'

const variantByStatus: Record<
  OrderStatus,
  'muted' | 'secondary' | 'accent' | 'success' | 'destructive'
> = {
  PENDING_PAYMENT: 'muted',
  PAYMENT_UPLOADED: 'accent',
  PAYMENT_VERIFIED: 'secondary',
  PROCESSING: 'secondary',
  DELIVERED: 'success',
  CANCELLED: 'destructive',
  REFUNDED: 'destructive',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={variantByStatus[status]}>{statusLabel(status)}</Badge>
}
