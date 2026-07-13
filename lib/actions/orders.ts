'use server'

import { createClient } from '@/lib/supabase/server'
import type { CartLine, Order } from '@/lib/types'

export interface CreateOrderInput {
  lines: CartLine[]
  display_name: string
  phone_number: string
  customer_note?: string
  customer_id: string // UUID from customer_profiles.id
}

function generateOrderNumber(): string {
  const d = new Date()
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate(),
  ).padStart(2, '0')}`
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `KZS-${stamp}-${rand}`
}

export async function createOrderAction(input: CreateOrderInput) {
  const supabase = await createClient()

  // 1. Fetch products from database to prevent price tampering and verify stock
  const productIds = input.lines.map((l) => l.productId)
  const { data: dbProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, name, product_type, base_price, discount_price, stock_quantity, seller_id, is_active')
    .in('id', productIds)

  if (fetchError || !dbProducts) {
    throw new Error('Failed to verify products: ' + (fetchError?.message || 'Not found'))
  }

  // 2. Map and validate items
  const itemsToInsert = []
  let calculatedSubtotal = 0

  for (const line of input.lines) {
    const dbProduct = dbProducts.find((p) => p.id === line.productId)
    if (!dbProduct) {
      throw new Error(`Product "${line.name}" is no longer available.`)
    }
    if (!dbProduct.is_active) {
      throw new Error(`Product "${dbProduct.name}" is currently inactive.`)
    }

    // Determine unit price securely from DB
    const unitPrice = dbProduct.discount_price != null ? Number(dbProduct.discount_price) : Number(dbProduct.base_price)
    const totalPrice = unitPrice * line.quantity
    calculatedSubtotal += totalPrice

    // Verify stock for PHYSICAL products
    if (dbProduct.product_type === 'PHYSICAL') {
      if (dbProduct.stock_quantity < line.quantity) {
        throw new Error(
          `Insufficient stock for "${dbProduct.name}". Only ${dbProduct.stock_quantity} left.`
        )
      }
    }

    itemsToInsert.push({
      product_id: dbProduct.id,
      seller_id: dbProduct.seller_id,
      product_name: dbProduct.name,
      product_type: dbProduct.product_type,
      quantity: line.quantity,
      unit_price: unitPrice,
      total_price: totalPrice,
      game_id: line.game_id || null,
      digital_code: null,
      digital_delivered: false,
    })
  }

  // 3. Insert order header
  const orderNumber = generateOrderNumber()
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      order_number: orderNumber,
      customer_id: input.customer_id,
      subtotal: calculatedSubtotal,
      discount_amount: 0,
      total_amount: calculatedSubtotal,
      status: 'PENDING_PAYMENT',
      customer_note: input.customer_note || null,
    })
    .select()
    .single()

  if (orderError || !order) {
    throw new Error('Failed to create order: ' + (orderError?.message || 'Unknown error'))
  }

  // 4. Insert order items (linked to order.id)
  const items = itemsToInsert.map((item) => ({
    ...item,
    order_id: order.id,
  }))

  const { error: itemsError } = await supabase
    .from('order_items')
    .insert(items)

  if (itemsError) {
    // Delete order on item insertion failure to roll back (nested transactions are complex in raw Supabase JS)
    await supabase.from('orders').delete().eq('id', order.id)
    throw new Error('Failed to create order items: ' + itemsError.message)
  }

  // 5. Insert payment row
  const { error: paymentError } = await supabase
    .from('payments')
    .insert({
      order_id: order.id,
      amount: calculatedSubtotal,
      currency: 'MMK',
      status: 'PENDING',
    })

  if (paymentError) {
    // Rollback items and order
    await supabase.from('order_items').delete().eq('order_id', order.id)
    await supabase.from('orders').delete().eq('id', order.id)
    throw new Error('Failed to initialize payment: ' + paymentError.message)
  }

  return {
    order_id: order.id,
    order_number: order.order_number,
    total_amount: order.total_amount,
  }
}
