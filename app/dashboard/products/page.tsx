import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export default async function ProductsDashboardPage() {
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

  const { data: products = [] } = await adminClient
    .from('products')
    .select('id, name, slug, product_type, is_active')
    .order('created_at', { ascending: false })

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add new items or edit existing physical and digital products.
          </p>
        </div>
        <Link
          href="/dashboard/products/new"
          className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Add product
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[1.5fr_1fr_1fr_auto] gap-3 border-b border-border px-4 py-3 text-sm font-medium">
          <span>Name</span>
          <span>Slug</span>
          <span>Type</span>
          <span />
        </div>
        {products.length === 0 ? (
          <div className="px-4 py-10 text-sm text-muted-foreground">No products yet.</div>
        ) : (
          products.map((product: any) => (
            <div
              key={product.id}
              className="grid grid-cols-[1.5fr_1fr_1fr_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-0"
            >
              <span className="font-medium">{product.name}</span>
              <span className="text-sm text-muted-foreground">{product.slug}</span>
              <span className="text-sm text-muted-foreground">{product.product_type}</span>
              <Link
                href={`/dashboard/products/${product.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                Edit
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
