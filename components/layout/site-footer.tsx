import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2 md:col-span-1">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ShoppingBag className="size-4" />
            </span>
            <span className="font-heading text-lg font-semibold">Gaming Careers.Shop</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Game top-ups, gift cards, and gaming gear. Pay by QR transfer and track your order every step of the way.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Shop</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link href="/category/game-top-ups" className="hover:text-foreground">Game Top-Ups</Link></li>
            <li><Link href="/category/accessories" className="hover:text-foreground">Accessories</Link></li>
            <li><Link href="/category/apparel" className="hover:text-foreground">Apparel</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Help</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link href="/orders" className="hover:text-foreground">Track an order</Link></li>
            <li><span>How QR payment works</span></li>
            <li><span>Delivery times</span></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Payment</h3>
          <p className="mt-3 text-sm text-muted-foreground">
            We accept QR bank transfer. Upload your payment screenshot after checkout and we verify it fast.
          </p>
        </div>
      </div>
      <div className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        {`© ${new Date().getFullYear()} Gaming Careers.Shop. All rights reserved.`}
      </div>
    </footer>
  )
}
