import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PaymentClient } from './payment-client'

interface PageProps {
  params: Promise<{ orderNumber: string }>
}

export default async function PaymentPage({ params }: PageProps) {
  const { orderNumber } = await params
  const supabase = await createClient()

  // Fetch the order, its items, its payment, and its customer profile
  const { data: order, error } = await supabase
    .from('orders')
    .select(`
      *,
      customer_profiles (
        display_name,
        phone_number
      ),
      order_items (*),
      payments (*)
    `)
    .eq('order_number', orderNumber)
    .maybeSingle()

  if (error || !order) {
    notFound()
  }

  // Map database structures to clean frontend models
  const rawPayment = Array.isArray(order.payments) ? order.payments[0] : order.payments
  const items = (order.order_items || []).map((item: any) => ({
    id: item.id,
    order_id: item.order_id,
    product_id: item.product_id,
    product_name: item.product_name,
    product_type: item.product_type,
    quantity: Number(item.quantity),
    unit_price: Number(item.unit_price),
    total_price: Number(item.total_price),
    game_id: item.game_id,
    digital_code: item.digital_code,
    digital_delivered: !!item.digital_delivered,
  }))

  let payment = null
  let initialSignedReceiptUrl = null

  if (rawPayment) {
    payment = {
      id: rawPayment.id,
      order_id: rawPayment.order_id,
      payment_method: 'QR_TRANSFER',
      amount: Number(rawPayment.amount),
      currency: rawPayment.currency || 'MMK',
      qr_payment_image_url: null, // hydrated below if exists
      uploaded_at: rawPayment.uploaded_at,
      status: rawPayment.status,
      rejection_reason: rawPayment.rejection_reason,
      transaction_amount: rawPayment.transaction_amount ? Number(rawPayment.transaction_amount) : null,
      qr_image_path: rawPayment.qr_image_path,
    }

    if (rawPayment.qr_image_path) {
      try {
        const { data } = await supabase.storage
          .from('payment-qr')
          .createSignedUrl(rawPayment.qr_image_path, 86400)
        initialSignedReceiptUrl = data?.signedUrl || null
      } catch (err) {
        console.error('Error generating signed URL for receipt:', err)
      }
    }
  }

  const mappedOrder = {
    id: order.id,
    order_number: order.order_number,
    customer_id: order.customer_id,
    subtotal: Number(order.subtotal),
    discount_amount: Number(order.discount_amount ?? 0),
    total_amount: Number(order.total_amount),
    status: order.status,
    customer_note: order.customer_note,
    created_at: order.created_at,
    updated_at: order.updated_at,
    paid_at: order.paid_at,
    delivered_at: order.delivered_at,
    display_name: order.customer_profiles?.display_name || '',
    phone_number: order.customer_profiles?.phone_number || '',
    items,
    payment,
  }

  return (
    <PaymentClient
      initialOrder={mappedOrder}
      initialSignedReceiptUrl={initialSignedReceiptUrl}
    />
  )
}
