import type { Product } from './types'

// Prices in the schema are DECIMAL amounts in MMK (Myanmar Kyat).
export function formatMMK(amount: number): string {
  return `${new Intl.NumberFormat('en-US').format(Math.round(amount))} MMK`
}

// Returns the price a customer actually pays, honoring an active discount window.
export function effectivePrice(product: Product): number {
  if (product.discount_price == null) return product.base_price
  const now = Date.now()
  const startOk = !product.discount_start_date || new Date(product.discount_start_date).getTime() <= now
  const endOk = !product.discount_end_date || new Date(product.discount_end_date).getTime() >= now
  return startOk && endOk ? product.discount_price : product.base_price
}

export function hasDiscount(product: Product): boolean {
  return effectivePrice(product) < product.base_price
}

export function discountPercent(product: Product): number {
  if (!hasDiscount(product)) return 0
  return Math.round(((product.base_price - effectivePrice(product)) / product.base_price) * 100)
}

export function isInStock(product: Product): boolean {
  // Digital products are always available; physical depends on stock.
  return product.product_type === 'DIGITAL' || product.stock_quantity > 0
}

export function statusLabel(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}
