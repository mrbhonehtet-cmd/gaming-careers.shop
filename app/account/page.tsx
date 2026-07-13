'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { User, Phone, Mail, LogOut, CheckCircle2, ShieldAlert, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export default function AccountPage() {
  const { customer, logout } = useAuth()
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    if (customer) {
      setDisplayName(customer.display_name || '')
      setPhone(customer.phone_number || '')
    } else {
      router.push('/login?redirect=/account')
    }
  }, [customer, router])

  if (!customer) return null

  const isGuest = !customer.email

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!displayName.trim()) return setError('Name cannot be empty.')
    if (!phone.trim()) return setError('Phone number cannot be empty.')

    setUpdating(true)
    try {
      const { error: updateError } = await supabase
        .from('customer_profiles')
        .update({
          display_name: displayName.trim(),
          phone_number: phone.trim(),
        })
        .eq('id', customer.id)

      if (updateError) throw updateError
      setSuccess('Profile updated successfully!')
    } catch (err: any) {
      console.error('Error updating profile:', err)
      setError(err?.message || 'Failed to update profile.')
    } finally {
      setUpdating(false)
    }
  }

  async function handleLogout() {
    try {
      await logout()
      router.push('/')
    } catch (err: any) {
      console.error('Logout error:', err)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Home
        </Link>
      </div>

      <header className="mb-8">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Account settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isGuest ? 'Temporary guest profile.' : 'Manage your profile and communication details.'}
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-[1fr_280px]">
        {/* Profile Card */}
        <Card className="border-border bg-card/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="font-heading text-xl font-semibold">Profile details</CardTitle>
            <CardDescription>Update your contact name and delivery phone number.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid gap-1.5">
                <Label htmlFor="name">Display name</Label>
                <div className="relative">
                  <User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="pl-9"
                    disabled={updating}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="phone">Phone number</Label>
                <div className="relative">
                  <Phone className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-9"
                    disabled={updating}
                    required
                  />
                </div>
              </div>

              {!isGuest && (
                <div className="grid gap-1.5 opacity-70">
                  <Label htmlFor="email">Email address</Label>
                  <div className="relative">
                    <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      value={customer.email || ''}
                      className="pl-9 bg-muted/40 cursor-not-allowed"
                      disabled
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Email address cannot be changed. Contact support if needed.
                  </p>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                  <span className="leading-tight">{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2 rounded-lg bg-success/10 p-3 text-sm text-success-foreground">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="leading-tight">{success}</span>
                </div>
              )}

              <Button type="submit" disabled={updating} className="h-10">
                {updating ? 'Saving changes...' : 'Save changes'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Sidebar Actions */}
        <aside className="space-y-4">
          {isGuest && (
            <Card className="border-border bg-accent/5">
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-sm font-semibold">Guest Account</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground leading-relaxed">
                You are currently signed in as a guest. Register an account to save your orders permanently and track updates across devices.
                <Button size="sm" asChild className="mt-3.5 w-full h-8 text-xs font-semibold">
                  <Link href="/signup">Create permanent account</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-sm font-semibold flex items-center gap-1.5">
                <LogOut className="size-4 text-muted-foreground" />
                Sign out
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Sign out from this device. If you are on a guest account, your local session credentials may be lost.
              <Button
                variant="destructive"
                size="sm"
                onClick={handleLogout}
                className="mt-3.5 w-full h-8 text-xs font-semibold"
              >
                Sign out
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
