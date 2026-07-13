'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Lock, ArrowRight } from 'lucide-react'
import { useCart } from '@/components/providers/cart-provider'
import { useAuth } from '@/components/providers/auth-provider'
import { createOrderAction } from '@/lib/actions/orders'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { formatMMK } from '@/lib/format'

export default function CheckoutPage() {
  const { lines, subtotal, clear, count } = useCart()
  const { customer, isLoggedIn, signInAnonymously } = useAuth()
  const router = useRouter()

  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (customer?.display_name) setDisplayName(customer.display_name)
    if (customer?.phone_number) setPhone(customer.phone_number)
  }, [customer])

  // Redirect to cart if empty (but not while we're submitting/clearing).
  useEffect(() => {
    if (count === 0 && !submitting) router.replace('/cart')
  }, [count, submitting, router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!displayName.trim()) return setError('Please enter your name.')
    if (!phone.trim()) return setError('Please enter a phone number we can reach you at.')

    setSubmitting(true)
    try {
      let activeCustomer = customer
      if (!activeCustomer) {
        activeCustomer = await signInAnonymously(displayName.trim(), phone.trim())
      }

      const result = await createOrderAction({
        lines,
        display_name: displayName.trim(),
        phone_number: phone.trim(),
        customer_note: note.trim() || undefined,
        customer_id: activeCustomer.id,
      })

      clear()
      router.push(`/payment/${result.order_number}`)
    } catch (err: any) {
      console.error('Checkout error:', err)
      setError(err?.message || 'Something went wrong while placing your order.')
      setSubmitting(false)
    }
  }

  if (count === 0) return null

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-6 font-heading text-3xl font-semibold tracking-tight">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          {!isLoggedIn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 p-4 text-sm">
              <span className="text-muted-foreground">
                Checking out as a guest. Have an account?
              </span>
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </div>
          )}

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">Contact details</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We use these to send order updates and confirm delivery.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aung Aung"
                  autoComplete="name"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">Phone number</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  inputMode="tel"
                  autoComplete="tel"
                />
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-1.5">
              <Label htmlFor="note">Order note (optional)</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Anything we should know about your order or delivery?"
              />
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">Payment method</h2>
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-primary bg-primary/5 p-4">
              <span className="mt-0.5 flex size-4 items-center justify-center rounded-full border-4 border-primary" />
              <div>
                <p className="text-sm font-medium">QR bank transfer</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  After placing your order, scan our QR code, pay, and upload your payment screenshot. We verify it and process your order.
                </p>
              </div>
            </div>
          </section>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <aside className="h-fit rounded-xl border border-border bg-card p-5">
          <h2 className="font-heading text-lg font-semibold">Order summary</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {lines.map((line) => (
              <li key={`${line.productId}-${line.game_id ?? ''}`} className="flex gap-3">
                <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border bg-secondary/40">
                  <Image
                    src={line.image || '/placeholder.svg'}
                    alt={line.name}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {line.quantity}
                  </span>
                </div>
                <div className="flex flex-1 flex-col">
                  <span className="line-clamp-1 text-sm font-medium">{line.name}</span>
                  {line.game_id && (
                    <span className="text-xs text-muted-foreground">ID: {line.game_id}</span>
                  )}
                </div>
                <span className="text-sm font-medium">
                  {formatMMK(line.unit_price * line.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex justify-between border-t border-border pt-4">
            <span className="font-semibold">Total</span>
            <span className="font-heading text-lg font-semibold">{formatMMK(subtotal)}</span>
          </div>

          <Button type="submit" size="lg" className="mt-5 h-11 w-full">
            Place order <ArrowRight className="size-4" />
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3" />
            Your order is created as pending until payment is verified.
          </p>
        </aside>
      </form>
    </div>
  )
}
