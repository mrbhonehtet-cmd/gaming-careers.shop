'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { normalizeProductImages } from '@/lib/admin/product-images'
import type { ProductType } from '@/lib/types'

export interface SaveProductState {
  error: string | null
}

function toNumber(value: FormDataEntryValue | null, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function toString(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value.trim() : ''
}

export async function saveProductAction(
  _prevState: SaveProductState,
  formData: FormData,
): Promise<SaveProductState | never> {
  const sessionClient = await createClient()
  const {
    data: { user },
  } = await sessionClient.auth.getUser()

  if (!user) {
    return { error: 'You must be logged in as an admin to save products.' }
  }

  const adminClient = createAdminClient()
  const { data: sellerProfile, error: sellerError } = await adminClient
    .from('seller_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (sellerError || !sellerProfile) {
    return { error: 'Your account is not registered as a seller/admin.' }
  }

  const productId = toString(formData.get('id'))
  const productType = toString(formData.get('product_type')) as ProductType
  const name = toString(formData.get('name'))
  const slug = toString(formData.get('slug'))
  const description = toString(formData.get('description')) || null
  const categoryId = toString(formData.get('category_id')) || null
  const basePrice = toNumber(formData.get('base_price'))
  const discountPriceRaw = toString(formData.get('discount_price'))
  const discountPrice = discountPriceRaw ? Number(discountPriceRaw) : null
  const discountStartDate = toString(formData.get('discount_start_date')) || null
  const discountEndDate = toString(formData.get('discount_end_date')) || null
  const stockQuantity = toNumber(formData.get('stock_quantity'))
  const lowStockThreshold = toNumber(formData.get('low_stock_threshold'), 5)
  const digitalDeliveryType = toString(formData.get('digital_delivery_type')) || null
  const requiresGameId = formData.get('requires_game_id') === 'on'
  const gameIdLabel = toString(formData.get('game_id_label')) || null
  const gameIdPlaceholder = toString(formData.get('game_id_placeholder')) || null
  const digitalInstructions = toString(formData.get('digital_instructions')) || null
  const weightRaw = toString(formData.get('weight'))
  const weight = weightRaw ? Number(weightRaw) : null
  const isActive = formData.get('is_active') === 'on'
  const isFeatured = formData.get('is_featured') === 'on'

  if (!name) return { error: 'Product name is required.' }
  if (!slug) return { error: 'Product slug is required.' }
  if (!productType || !['PHYSICAL', 'DIGITAL'].includes(productType)) {
    return { error: 'Please choose a valid product type.' }
  }
  if (!basePrice || basePrice < 0) return { error: 'Base price must be a valid number.' }
  if (discountPrice != null && discountPrice < 0) {
    return { error: 'Discount price cannot be negative.' }
  }
  if (productType === 'PHYSICAL' && stockQuantity < 0) {
    return { error: 'Stock quantity cannot be negative.' }
  }
  let images: string[]
  try {
    images = normalizeProductImages(
      formData
        .getAll('images')
        .map((value) => (typeof value === 'string' ? value : ''))
        .filter(Boolean),
      productType,
    )
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Invalid product images.' }
  }

  const payload = {
    category_id: categoryId,
    name,
    slug,
    description,
    product_type: productType,
    images,
    is_active: isActive,
    is_featured: isFeatured,
    base_price: basePrice,
    discount_price: discountPrice,
    discount_start_date: discountStartDate,
    discount_end_date: discountEndDate,
    stock_quantity: productType === 'PHYSICAL' ? stockQuantity : 0,
    low_stock_threshold: productType === 'PHYSICAL' ? lowStockThreshold : 5,
    digital_delivery_type: productType === 'DIGITAL' ? digitalDeliveryType : null,
    requires_game_id: productType === 'DIGITAL' ? requiresGameId : false,
    game_id_label: productType === 'DIGITAL' ? gameIdLabel : null,
    game_id_placeholder: productType === 'DIGITAL' ? gameIdPlaceholder : null,
    digital_instructions: productType === 'DIGITAL' ? digitalInstructions : null,
    weight: productType === 'PHYSICAL' ? weight : null,
  }

  const baseQuery = adminClient.from('products')

  if (productId && productId !== 'new') {
    const { error } = await baseQuery.update(payload).eq('id', productId)
    if (error) return { error: error.message }
    revalidatePath('/dashboard/products')
    revalidatePath('/products')
    revalidatePath(`/product/${slug}`)
    revalidatePath(`/dashboard/products/${productId}`)
    redirect(`/dashboard/products/${productId}`)
  }

  const { data, error } = await baseQuery
    .insert({
      ...payload,
      seller_id: sellerProfile.id,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { error: error?.message || 'Failed to create product.' }
  }

  revalidatePath('/dashboard/products')
  revalidatePath('/products')
  revalidatePath(`/dashboard/products/${data.id}`)
  redirect(`/dashboard/products/${data.id}`)
}
