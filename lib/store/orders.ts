import type { CartLine, Order, OrderItem, Payment } from '../types'

/**
 * Client-side order store.
 *
 * Orders live in localStorage so the full customer flow works in the preview
 * without a backend. The shapes match your `orders`, `order_items`, and
 * `payments` tables, so replacing these with Supabase inserts/selects later is
 * straightforward.
 *
 * Supabase equivalents:
 *   createOrder  -> insert into orders + order_items + payments (PENDING)
 *   uploadPayment-> upload file to storage bucket, update payments row to
 *                   UPLOADED and orders.status to 'PAYMENT_UPLOADED'
 *   listOrders   -> select orders where customer_id = auth user (or by phone)
 */

const KEY = 'kzs.orders.v1'

function read(): Order[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || '[]') as Order[]
  } catch {
    return []
  }
}

function write(orders: Order[]) {
  window.localStorage.setItem(KEY, JSON.stringify(orders))
  window.dispatchEvent(new Event('kzs:orders'))
}

function orderNumber(): string {
  const d = new Date()
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate(),
  ).padStart(2, '0')}`
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `KZS-${stamp}-${rand}`
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export interface CreateOrderInput {
  lines: CartLine[]
  display_name: string
  phone_number: string
  customer_note?: string
  customer_id?: string | null
}

export function createOrder(input: CreateOrderInput): Order {
  const items: OrderItem[] = input.lines.map((l) => ({
    id: uid('oi'),
    order_id: '',
    product_id: l.productId,
    product_name: l.name,
    product_type: l.product_type,
    quantity: l.quantity,
    unit_price: l.unit_price,
    total_price: l.unit_price * l.quantity,
    game_id: l.game_id ?? null,
    digital_code: null,
    digital_delivered: false,
  }))

  const subtotal = items.reduce((sum, i) => sum + i.total_price, 0)
  const now = new Date().toISOString()
  const id = uid('ord')
  items.forEach((i) => (i.order_id = id))

  const payment: Payment = {
    id: uid('pay'),
    order_id: id,
    payment_method: 'QR_TRANSFER',
    amount: subtotal,
    currency: 'MMK',
    transaction_amount: null,
    qr_image_path: null,
    qr_payment_image_url: null,
    uploaded_at: null,
    status: 'PENDING',
    rejection_reason: null,
  }

  const gameIdLine = input.lines.find((l) => l.game_id)

  const order: Order = {
    id,
    order_number: orderNumber(),
    customer_id: input.customer_id ?? null,
    subtotal,
    discount_amount: 0,
    total_amount: subtotal,
    status: 'PENDING_PAYMENT',
    game_id: gameIdLine?.game_id ?? null,
    digital_delivery_note: null,
    customer_note: input.customer_note ?? null,
    created_at: now,
    updated_at: now,
    paid_at: null,
    delivered_at: null,
    display_name: input.display_name,
    phone_number: input.phone_number,
    items,
    payment,
  }

  const orders = read()
  orders.unshift(order)
  write(orders)
  return order
}

export function getOrderByNumber(orderNumberValue: string): Order | null {
  return read().find((o) => o.order_number === orderNumberValue) ?? null
}

export function listOrders(): Order[] {
  return read()
}

export function uploadPayment(
  orderNumberValue: string,
  imageDataUrl: string,
  transactionAmount: number | null = null,
  qrImagePath: string | null = null,
): Order | null {
  const orders = read()
  const order = orders.find((o) => o.order_number === orderNumberValue)
  if (!order || !order.payment) return null
  const now = new Date().toISOString()
  order.payment.qr_payment_image_url = imageDataUrl
  order.payment.qr_image_path = qrImagePath
  order.payment.transaction_amount = transactionAmount
  order.payment.uploaded_at = now
  order.payment.status = 'UPLOADED'
  order.status = 'PAYMENT_UPLOADED'
  order.updated_at = now
  write(orders)
  return order
}
