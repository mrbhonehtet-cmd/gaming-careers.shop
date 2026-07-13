import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Zap, ShieldCheck, Upload } from 'lucide-react'
import { getCategories, getFeaturedProducts, getProducts } from '@/lib/data'
import { ProductGrid } from '@/components/product/product-grid'

export default async function HomePage() {
  const [categories, featured, all] = await Promise.all([
    getCategories(),
    getFeaturedProducts(),
    getProducts(),
  ])

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:py-20">
          <div className="flex flex-col gap-5">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
              <Zap className="size-3.5 text-accent" />
              Instant digital delivery + doorstep shipping
            </span>
            <h1 className="text-balance font-heading text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
              Top up your game or grab your gear, all in one place.
            </h1>
            <p className="max-w-md text-pretty leading-relaxed text-muted-foreground">
              Buy game currency, gift cards, and gaming accessories. Pay securely by QR transfer and track every order from payment to delivery.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Shop all products
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/category/game-top-ups"
                className="inline-flex h-11 items-center rounded-lg border border-border bg-background px-5 text-sm font-medium hover:bg-muted"
              >
                Browse top-ups
              </Link>
            </div>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Image
              src="/hero-goods.png"
              alt="Gaming gear and digital gift cards"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* Trust badges */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Zap, title: 'Fast delivery', body: 'Digital items delivered minutes after payment is verified.' },
            { icon: ShieldCheck, title: 'Secure QR payment', body: 'Pay by bank QR transfer and upload your receipt.' },
            { icon: Upload, title: 'Track your order', body: 'Follow your order status from payment to delivery.' },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <f.icon className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold">{f.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Shop by category</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/category/${c.slug}`}
              className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-xl border border-border p-4"
            >
              <Image
                src={c.image_url || '/placeholder.svg'}
                alt={c.name}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/70 to-transparent" />
              <span className="relative font-heading text-lg font-semibold text-background">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Featured</h2>
          <Link href="/products" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <ProductGrid products={featured} />
      </section>

      {/* All products */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="mb-5 font-heading text-2xl font-semibold tracking-tight">All products</h2>
        <ProductGrid products={all} />
      </section>
    </div>
  )
}
