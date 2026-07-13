import { notFound } from 'next/navigation'
import { getCategories, getCategoryBySlug, getProductsByCategory, getProductsByType } from '@/lib/data'
import { ProductGrid } from '@/components/product/product-grid'

export async function generateStaticParams() {
  const categories = await getCategories()
  return [
    ...categories.map((c) => ({ slug: c.slug })),
    { slug: 'game-top-ups' },
    { slug: 'accessories' }
  ]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  if (slug === 'game-top-ups') return { title: 'Game Top-Ups — Kya Zin Store' }
  if (slug === 'accessories') return { title: 'Accessories — Kya Zin Store' }
  
  const category = await getCategoryBySlug(slug)
  return { title: category ? `${category.name} — Kya Zin Store` : 'Category' }
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  
  let products = []
  let title = ''
  let description = ''

  if (slug === 'game-top-ups') {
    products = await getProductsByType('DIGITAL')
    title = 'Game Top-Ups'
    description = 'Browse all our digital game top-ups and gift cards.'
  } else if (slug === 'accessories') {
    products = await getProductsByType('PHYSICAL')
    title = 'Accessories'
    description = 'Browse all our physical gaming accessories.'
  } else {
    const category = await getCategoryBySlug(slug)
    if (!category) notFound()
    products = await getProductsByCategory(category.id)
    title = category.name
    description = category.description || ''
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </header>
      <ProductGrid products={products} />
    </div>
  )
}
