import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronRight, Info, Zap, Truck } from 'lucide-react'
import { getProductBySlug, getProducts } from '@/lib/data'
import { ProductTypeBadge } from '@/components/product/product-type-badge'
import { Price } from '@/components/product/price'
import { AddToCart } from '@/components/product/add-to-cart'
import { Badge } from '@/components/ui/badge'
import { discountPercent, hasDiscount } from '@/lib/format'

import { ProductImageGallery } from '@/components/product/product-image-gallery'

export async function generateStaticParams() {
  const products = await getProducts()
  return products.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const decodedSlug = decodeURIComponent(slug)
  const product = await getProductBySlug(decodedSlug)
  return { title: product ? `${product.name} — Kya Zin Store` : 'Product' }
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const decodedSlug = decodeURIComponent(slug)
  const product = await getProductBySlug(decodedSlug)
  if (!product) notFound()

  const isDigital = product.product_type === 'DIGITAL'

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav className="mb-6 flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="size-4" />
        <Link href="/products" className="hover:text-foreground">Products</Link>
        <ChevronRight className="size-4" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <ProductImageGallery
          images={product.images}
          productName={product.name}
          discountNode={
            hasDiscount(product) ? (
              <span className="absolute right-3 top-3">
                <Badge variant="destructive">-{discountPercent(product)}%</Badge>
              </span>
            ) : null
          }
        />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <ProductTypeBadge type={product.product_type} />
            <h1 className="text-balance font-heading text-3xl font-semibold leading-tight tracking-tight">
              {product.name}
            </h1>
            <Price product={product} className="text-lg" />
          </div>

          {product.description && (
            <p className="leading-relaxed text-muted-foreground">{product.description}</p>
          )}

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {isDigital ? (
              <>
                <Zap className="size-4 text-accent" />
                Delivered digitally after payment is verified
              </>
            ) : (
              <>
                <Truck className="size-4" />
                Ships within 2 business days
              </>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <AddToCart product={product} />
          </div>

          {product.digital_instructions && (
            <div className="flex gap-3 rounded-lg border border-border bg-secondary/40 p-4">
              <Info className="size-4 shrink-0 text-primary" />
              <div>
                <h3 className="text-sm font-semibold">How delivery works</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {product.digital_instructions}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
