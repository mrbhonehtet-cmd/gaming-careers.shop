'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  QrCode,
  Upload,
  Coins,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatMMK } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { OrderStatusBadge } from '@/components/order/order-status-badge'
import type { Order } from '@/lib/types'

interface PaymentClientProps {
  initialOrder: Order
  initialSignedReceiptUrl: string | null
}

export function PaymentClient({ initialOrder, initialSignedReceiptUrl }: PaymentClientProps) {
  const [order, setOrder] = useState<Order>(initialOrder)
  const [signedReceiptUrl, setSignedReceiptUrl] = useState<string | null>(initialSignedReceiptUrl)
  const [transactionAmount, setTransactionAmount] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const supabase = createClient()
  const payment = order.payment
  const phoneNumber = '09784047681'

  const copyPhoneNumber = async () => {
    try {
      await navigator.clipboard.writeText(phoneNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy phone number:', err)
    }
  }

  // 1. Subscribe to real-time updates on the orders table
  useEffect(() => {
    const channel = supabase
      .channel(`order-status-realtime-${order.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${order.id}`,
        },
        async (payload) => {
          const updatedOrder = payload.new as any

          // Re-fetch payment details when order status changes to sync state
          const { data: newPayment } = await supabase
            .from('payments')
            .select('*')
            .eq('order_id', order.id)
            .maybeSingle()

          let newReceiptUrl = null
          if (newPayment?.qr_image_path) {
            const { data } = await supabase.storage
              .from('payment-qr')
              .createSignedUrl(newPayment.qr_image_path, 86400)
            newReceiptUrl = data?.signedUrl || null
          }

          setSignedReceiptUrl(newReceiptUrl)
          setOrder((prev) => ({
            ...prev,
            status: updatedOrder.status,
            paid_at: updatedOrder.paid_at,
            delivered_at: updatedOrder.delivered_at,
            payment: newPayment
              ? {
                id: newPayment.id,
                order_id: newPayment.order_id,
                payment_method: 'QR_TRANSFER',
                amount: Number(newPayment.amount),
                currency: newPayment.currency || 'MMK',
                qr_payment_image_url: newReceiptUrl,
                uploaded_at: newPayment.uploaded_at,
                status: newPayment.status,
                rejection_reason: newPayment.rejection_reason,
              }
              : prev.payment,
          }))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [order.id, supabase])

  // 2. Handle payment submission
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!file) return setError('Please select a payment screenshot.')
    if (!transactionAmount.trim() || isNaN(Number(transactionAmount)) || Number(transactionAmount) <= 0) {
      return setError('Please enter a valid transfer amount.')
    }

    setUploading(true)
    try {
      // Get the authenticated/anonymous user ID
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Auth session not found. Please refresh the page.')

      // Upload file to the private payment-qr storage bucket
      const fileExt = file.name.split('.').pop()
      const fileName = `${Date.now()}.${fileExt}`
      const filePath = `${user.id}/${order.id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('payment-qr')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
        })

      if (uploadError) throw new Error('File upload failed: ' + uploadError.message)

      // Update the payment record (all non-null fields enforced by Payments RLS policy)
      const { error: updatePaymentError } = await supabase
        .from('payments')
        .update({
          status: 'UPLOADED',
          qr_image_path: filePath,
          transaction_amount: Number(transactionAmount),
          uploaded_at: new Date().toISOString(),
        })
        .eq('order_id', order.id)

      if (updatePaymentError) throw new Error('Failed to update payment record: ' + updatePaymentError.message)

      // Update the order status to PAYMENT_UPLOADED directly
      // In case the DB trigger handles this, we wrap it in a silent check
      try {
        await supabase
          .from('orders')
          .update({ status: 'PAYMENT_UPLOADED' })
          .eq('id', order.id)
      } catch (err) {
        console.warn('Orders update failed (expected if db triggers are active):', err)
      }

      // Invoke the notify-seller Supabase Edge Function to alert the store owner on Telegram
      try {
        await supabase.functions.invoke('notify-seller', {
          body: { order_id: order.id },
        })
      } catch (funcError) {
        console.error('Failed to trigger seller notification webhook:', funcError)
        // We do not throw here, as the DB status was successfully updated
      }

      // Generate a signed URL for client review
      const { data: signedData } = await supabase.storage
        .from('payment-qr')
        .createSignedUrl(filePath, 86400)

      setSignedReceiptUrl(signedData?.signedUrl || null)
      setSuccessMsg('Your payment receipt has been uploaded successfully! The status will update in real-time once verified.')

      // Update local state
      setOrder((prev) => ({
        ...prev,
        status: 'PAYMENT_UPLOADED',
        payment: prev.payment
          ? {
            ...prev.payment,
            status: 'UPLOADED',
            qr_payment_image_url: signedData?.signedUrl || null,
            uploaded_at: new Date().toISOString(),
          }
          : null,
      }))
    } catch (err: any) {
      console.error('Upload flow error:', err)
      setError(err?.message || 'Failed to submit payment details.')
    } finally {
      setUploading(false)
    }
  }

  const showPaymentForm = !payment || payment.status === 'PENDING' || payment.status === 'REJECTED'

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          My Orders
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Order status:</span>
          <OrderStatusBadge status={order.status} />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Left Column: Payment Upload & Status Details */}
        <div className="space-y-6">
          {payment?.status === 'APPROVED' && (
            <div className="flex items-start gap-3.5 rounded-xl border border-success/30 bg-success/10 p-5 text-success-foreground">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
              <div>
                <h3 className="font-heading text-lg font-semibold leading-tight">Payment Verified</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your payment has been successfully approved! We are processing your items.
                </p>
                {order.items.some((i) => i.product_type === 'DIGITAL') && (
                  <div className="mt-4 rounded-lg border border-success/20 bg-background/50 p-4 text-foreground dark:bg-card/40">
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                      <Sparkles className="size-4 text-accent" />
                      Digital Delivery Code / Account Details
                    </h4>
                    <ul className="mt-2.5 space-y-2">
                      {order.items
                        .filter((i) => i.product_type === 'DIGITAL')
                        .map((item) => (
                          <li key={item.id} className="border-t border-border pt-2 first:border-0 first:pt-0">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              {item.product_name}
                            </span>
                            <div className="mt-1 flex items-center justify-between text-sm">
                              {item.digital_delivered && item.digital_code ? (
                                <div className="rounded border border-success/30 bg-success/5 px-2.5 py-1 font-mono text-success-foreground">
                                  {item.digital_code}
                                </div>
                              ) : (
                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                  <Clock className="size-3.5 text-accent animate-pulse" />
                                  Seller is preparing your code...
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {payment?.status === 'UPLOADED' && (
            <div className="flex items-start gap-3.5 rounded-xl border border-accent/30 bg-accent/10 p-5 text-accent-foreground">
              <Clock className="mt-0.5 size-5 shrink-0 text-accent animate-pulse" />
              <div>
                <h3 className="font-heading text-lg font-semibold leading-tight">Awaiting Verification</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your payment screenshots are currently being reviewed by the seller. We'll update the page in real-time as soon as the status changes.
                </p>
              </div>
            </div>
          )}

          {payment?.status === 'REJECTED' && (
            <div className="flex items-start gap-3.5 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-destructive-foreground">
              <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div>
                <h3 className="font-heading text-lg font-semibold leading-tight">Payment Rejected</h3>
                {payment.rejection_reason && (
                  <p className="mt-1.5 rounded-md bg-background/50 px-3 py-2 text-sm font-medium text-destructive dark:bg-card/40">
                    Reason: {payment.rejection_reason}
                  </p>
                )}
                <p className="mt-3 text-sm text-muted-foreground">
                  Please review the transfer information, check your banking app, and re-upload the receipt details below.
                </p>
              </div>
            </div>
          )}

          {showPaymentForm && (
            <Card className="border-border bg-card/60 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="font-heading text-xl font-semibold flex items-center gap-2">
                  <QrCode className="size-5 text-primary" />
                  Scan QR & Upload Receipt
                </CardTitle>
                <CardDescription>
                  Make a transfer of exactly <span className="font-semibold text-foreground">{formatMMK(order.total_amount)}</span> using the QR code below, then upload the receipt.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-border bg-secondary/30 p-6">
                  <div className="flex flex-wrap items-center justify-center gap-6">
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">KBZPay</p>
                      <div className="relative size-40 overflow-hidden rounded-lg border border-border bg-background p-2">
                        <Image
                          src="/payment-qr/kpay.jpg"
                          alt="KBZPay QR"
                          fill
                          className="object-contain p-1.5"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">WavePay</p>
                      <div className="relative size-40 overflow-hidden rounded-lg border border-border bg-background p-2">
                        <Image
                          src="/payment-qr/wavepay.jpg"
                          alt="WavePay QR"
                          fill
                          className="object-contain p-1.5"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2 text-center">
                    <p className="text-sm font-semibold">Payment Details</p>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p>Bank: KBZPay / WavePay</p>
                      <p>Account Name: Gaming Careers.Shop</p>
                      <div className="flex items-center justify-center gap-1.5">
                        <p>Phone:</p>
                        <button
                          type="button"
                          onClick={copyPhoneNumber}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          {phoneNumber}
                          {copied ? (
                            <Check className="size-3 text-success" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="transaction-amount">Exact Amount Transferred (MMK)</Label>
                    <div className="relative">
                      <Coins className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="transaction-amount"
                        type="number"
                        placeholder="e.g. 45000"
                        value={transactionAmount}
                        onChange={(e) => setTransactionAmount(e.target.value)}
                        className="pl-9"
                        disabled={uploading}
                        required
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Enter the exact digit amount you transferred to make verification instant.
                    </p>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="receipt-screenshot">Screenshot of Receipt</Label>
                    <div className="relative">
                      <div className="flex w-full items-center justify-center rounded-lg border-2 border-dashed border-input bg-background/50 py-4 px-2 hover:bg-muted/40 transition-colors">
                        <label
                          htmlFor="receipt-screenshot"
                          className="flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center text-sm font-medium"
                        >
                          <Upload className="size-5 text-muted-foreground" />
                          <span>{file ? file.name : 'Choose receipt image'}</span>
                          <span className="text-xs text-muted-foreground font-normal">PNG, JPG up to 10MB</span>
                        </label>
                        <input
                          id="receipt-screenshot"
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              setFile(e.target.files[0])
                            }
                          }}
                          className="hidden"
                          disabled={uploading}
                        />
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span className="leading-tight">{error}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="flex items-start gap-2 rounded-lg bg-success/10 p-3 text-sm text-success-foreground">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                      <span className="leading-tight">{successMsg}</span>
                    </div>
                  )}

                  <Button type="submit" size="lg" className="h-11 w-full" disabled={uploading}>
                    {uploading ? 'Uploading payment details...' : 'Submit Payment Details'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Render uploaded image review */}
          {signedReceiptUrl && (
            <Card className="border-border bg-card/60">
              <CardHeader>
                <CardTitle className="font-heading text-lg font-semibold flex items-center gap-2">
                  <CheckCircle2 className="size-5 text-success" />
                  Your Uploaded Receipt
                </CardTitle>
                {payment?.transaction_amount && (
                  <CardDescription>
                    You claimed you transferred: <span className="font-semibold text-foreground">{formatMMK(payment.transaction_amount)}</span>
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex justify-center">
                <div className="relative aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-xl border border-border shadow-sm">
                  <Image
                    src={signedReceiptUrl}
                    alt="Uploaded Receipt Screenshot"
                    fill
                    className="object-cover"
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Order Summary */}
        <aside className="h-fit space-y-6">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="font-heading text-lg font-semibold">Order Summary</CardTitle>
              <CardDescription className="font-mono text-xs">{order.order_number}</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <ul className="space-y-3.5">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 text-sm">
                    <div className="flex-1">
                      <p className="font-medium line-clamp-2">{item.product_name}</p>
                      <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                      {item.game_id && (
                        <p className="mt-0.5 rounded bg-secondary/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground w-fit">
                          ID: {item.game_id}
                        </p>
                      )}
                    </div>
                    <span className="font-medium shrink-0">
                      {formatMMK(item.total_price)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-border pt-3.5 flex justify-between items-baseline">
                <span className="font-semibold">Total Amount</span>
                <span className="font-heading text-lg font-semibold text-primary">
                  {formatMMK(order.total_amount)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-sm font-semibold">Contact & Shipping</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">Name</p>
                <p className="mt-0.5">{order.display_name}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">Phone number</p>
                <p className="mt-0.5">{order.phone_number}</p>
              </div>
              {order.customer_note && (
                <div>
                  <p className="font-semibold text-foreground">Customer Note</p>
                  <p className="mt-0.5 italic leading-relaxed">"{order.customer_note}"</p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
