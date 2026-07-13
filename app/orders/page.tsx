'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Package, Calendar, Coins, ArrowRight, Eye, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import { createClient } from '@/lib/supabase/client'
import { formatMMK } from '@/lib/format'
import { OrderStatusBadge } from '@/components/order/order-status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function OrdersPage() {
  const { customer, isLoggedIn } = useAuth()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    async function fetchOrders() {
      if (!customer) {
        setLoading(false)
        return
      }

      try {
        const { data, error: fetchError } = await supabase
          .from('orders')
          .select(`
            id,
            order_number,
            total_amount,
            status,
            created_at,
            order_items (
              product_name,
              quantity
            )
          `)
          .eq('customer_id', customer.id)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError
        setOrders(data || [])
      } catch (err: any) {
        console.error('Error fetching orders:', err)
        setError('Failed to load your orders.')
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
  }, [customer, supabase])

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="mx-auto size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="mt-4 text-sm text-muted-foreground">Loading your orders...</p>
      </div>
    )
  }

  if (!customer) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Package className="size-6" />
        </div>
        <h2 className="font-heading text-xl font-semibold">View your orders</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in or create an account to view and track your purchase history.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild>
            <Link href="/login?redirect=/orders">Sign in</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/signup?redirect=/orders">Register</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <header className="mb-8">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Your orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {orders.length === 0 ? 'No orders placed yet' : `Displaying your last ${orders.length} orders.`}
        </p>
      </header>

      {error && (
        <div className="mb-6 flex items-start gap-2 rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card/60 p-12 text-center backdrop-blur-sm">
          <Package className="mx-auto size-12 text-muted-foreground/60" />
          <h3 className="mt-4 font-heading text-lg font-semibold">No orders found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            You haven't placed any orders on this account yet.
          </p>
          <Button asChild className="mt-6">
            <Link href="/products">Shop products</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })
            const totalItems = order.order_items.reduce((sum: number, item: any) => sum + item.quantity, 0)
            const firstItemName = order.order_items[0]?.product_name || 'Product'
            const itemSummaryText =
              order.order_items.length > 1
                ? `${firstItemName} and ${order.order_items.length - 1} other item(s)`
                : firstItemName

            return (
              <Card key={order.id} className="border-border bg-card/60 transition-all hover:bg-card/90">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 pb-3 border-b border-border/50">
                  <div className="space-y-1">
                    <span className="font-mono text-xs text-muted-foreground">
                      {order.order_number}
                    </span>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="size-3.5" />
                      <span>{formattedDate}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={order.status} />
                    <Button size="sm" variant="outline" asChild className="h-8 gap-1 text-xs">
                      <Link href={`/payment/${order.order_number}`}>
                        <Eye className="size-3.5" />
                        Details
                      </Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground line-clamp-1">
                      {itemSummaryText}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Total items: {totalItems}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Total Price</p>
                    <p className="font-heading text-lg font-semibold text-primary">
                      {formatMMK(order.total_amount)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
