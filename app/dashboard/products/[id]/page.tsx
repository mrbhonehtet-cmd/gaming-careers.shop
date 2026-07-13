import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Category, Product } from '@/lib/types'
import { ProductEditorForm } from './product-editor-form'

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

export default async function ProductEditorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const sessionClient = await createClient()
  const {
    data: { user },
  } = await sessionClient.auth.getUser()

  if (!user) {
    notFound()
  }

  const adminClient = createAdminClient()
  const { data: sellerProfile } = await adminClient
    .from('seller_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!sellerProfile) {
    notFound()
  }

  const { data: categories = [] } = await adminClient
    .from('categories')
    .select('*')
    .order('name', { ascending: true })

  let product: Product | null = null
  if (id !== 'new') {
    const { data: productRow } = await adminClient
      .from('products')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (!productRow) {
      notFound()
    }

    product = mapProduct(productRow)
  }

  return <ProductEditorForm product={product} categories={categories.map(mapCategory)} />
}
