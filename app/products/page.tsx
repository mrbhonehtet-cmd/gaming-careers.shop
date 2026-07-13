import { getProducts } from '@/lib/data'
import { ProductGrid } from '@/components/product/product-grid'

export const metadata = {
  title: 'All Products — Kya Zin Store',
}

export default async function ProductsPage() {
  const products = await getProducts()
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">All products</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {products.length} items across digital top-ups, gift cards, and gaming gear.
        </p>
      </header>
      <ProductGrid products={products} />
    </div>
  )
}
