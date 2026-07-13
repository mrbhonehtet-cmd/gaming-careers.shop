import { createStaticClient } from '@/lib/supabase/server'
import type { Category, Product } from './types'

/**
 * Data access layer for the production site using Supabase.
 * Uses a static, cookie-free client to be safe for static site generation (generateStaticParams).
 */

function mapProduct(row: any): Product {
  return {
    id: row.id,
    seller_id: row.seller_id,
    category_id: row.category_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    product_type: row.product_type,
    base_price: Number(row.base_price),
    discount_price: row.discount_price != null ? Number(row.discount_price) : null,
    discount_start_date: row.discount_start_date,
    discount_end_date: row.discount_end_date,
    stock_quantity: Number(row.stock_quantity ?? 0),
    low_stock_threshold: Number(row.low_stock_threshold ?? 5),
    digital_delivery_type: row.digital_delivery_type,
    requires_game_id: !!row.requires_game_id,
    game_id_label: row.game_id_label,
    game_id_placeholder: row.game_id_placeholder,
    digital_instructions: row.digital_instructions,
    weight: row.weight != null ? Number(row.weight) : null,
    images: (() => {
      let raw = row.images;
      if (Array.isArray(raw)) {
        if (raw.length === 1 && typeof raw[0] === 'string' && raw[0].startsWith('[')) {
          try {
            return JSON.parse(raw[0]);
          } catch {
            return raw;
          }
        }
        return raw;
      }
      if (typeof raw === 'string') {
        if (raw.startsWith('[')) {
          try {
            return JSON.parse(raw);
          } catch {
            return [raw];
          }
        }
        return [raw];
      }
      return [];
    })(),
    is_active: !!row.is_active,
    is_featured: !!row.is_featured,
  }
}

function mapCategory(row: any): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image_url: row.image_url,
    is_active: !!row.is_active,
  }
}

export async function getCategories(): Promise<Category[]> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching categories:', error)
    return []
  }
  return (data || []).map(mapCategory)
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()

  if (error) {
    console.error(`Error fetching category ${slug}:`, error)
    return null
  }
  return data ? mapCategory(data) : null
}

export async function getProducts(): Promise<Product[]> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })

  if (error) {
    console.error('Error fetching products:', error)
    return []
  }
  return (data || []).map(mapProduct)
}

export async function getFeaturedProducts(): Promise<Product[]> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .eq('is_featured', true)

  if (error) {
    console.error('Error fetching featured products:', error)
    return []
  }
  return (data || []).map(mapProduct)
}

export async function getProductsByCategory(categoryId: string): Promise<Product[]> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('category_id', categoryId)
    .eq('is_active', true)
    .order('is_featured', { ascending: false })

  if (error) {
    console.error(`Error fetching products for category ${categoryId}:`, error)
    return []
  }
  return (data || []).map(mapProduct)
}

export async function getProductsByType(type: 'DIGITAL' | 'PHYSICAL'): Promise<Product[]> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('product_type', type)
    .eq('is_active', true)
    .order('is_featured', { ascending: false })

  if (error) {
    console.error(`Error fetching products for type ${type}:`, error)
    return []
  }
  return (data || []).map(mapProduct)
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()

  if (error) {
    console.error(`Error fetching product ${slug}:`, error)
    return null
  }
  return data ? mapProduct(data) : null
}

export async function getProductById(id: string): Promise<Product | null> {
  const supabase = createStaticClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error(`Error fetching product ID ${id}:`, error)
    return null
  }
  return data ? mapProduct(data) : null
}
