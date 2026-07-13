// Types aligned 1:1 with the Supabase schema for the production site.
// When you connect Supabase, these map directly onto your table rows.

export type ProductType = 'PHYSICAL' | 'DIGITAL'

export type DigitalDeliveryType = 'GAME_ITEM' | 'GIFT_CARD' | 'ACCOUNT' | 'CODE'

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_UPLOADED'
  | 'PAYMENT_VERIFIED'
  | 'PROCESSING'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED'

export type PaymentStatus = 'PENDING' | 'UPLOADED' | 'APPROVED' | 'REJECTED'

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  image_url: string | null
  is_active: boolean
}

export interface Product {
  id: string
  seller_id: string
  category_id: string | null
  name: string
  slug: string
  description: string | null
  product_type: ProductType
  base_price: number
  discount_price: number | null
  discount_start_date: string | null
  discount_end_date: string | null
  stock_quantity: number
  low_stock_threshold: number
  digital_delivery_type: DigitalDeliveryType | null
  requires_game_id: boolean
  game_id_label: string | null
  game_id_placeholder: string | null
  digital_instructions: string | null
  weight: number | null
  images: string[]
  is_active: boolean
  is_featured: boolean
}

export interface CartLine {
  productId: string
  slug: string
  name: string
  product_type: ProductType
  unit_price: number
  quantity: number
  image: string | null
  // digital only
  game_id?: string | null
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string
  product_name: string
  product_type: ProductType
  quantity: number
  unit_price: number
  total_price: number
  game_id: string | null
  digital_code: string | null
  digital_delivered: boolean
}

export interface Payment {
  id: string
  order_id: string
  payment_method: string
  amount: number
  currency: string
  transaction_amount: number | null
  qr_image_path: string | null
  qr_payment_image_url: string | null
  uploaded_at: string | null
  status: PaymentStatus
  rejection_reason: string | null
}

export interface Order {
  id: string
  order_number: string
  customer_id: string | null
  subtotal: number
  discount_amount: number
  total_amount: number
  status: OrderStatus
  game_id: string | null
  digital_delivery_note: string | null
  customer_note: string | null
  created_at: string
  updated_at: string
  paid_at: string | null
  delivered_at: string | null
  // Contact captured at checkout (guest or member)
  display_name: string
  phone_number: string
  items: OrderItem[]
  payment: Payment | null
}

export interface Customer {
  id: string
  display_name: string | null
  phone_number: string | null
  email?: string | null
}
