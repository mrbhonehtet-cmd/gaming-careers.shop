'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { LogIn, KeyRound, Mail, ArrowRight, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/components/providers/auth-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export default function LoginPage() {
  const { login } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect') || '/'
  const confirmed = searchParams.get('confirmed') === '1'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(confirmed ? 'Email confirmed. Please sign in.' : null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!email.trim() || !password.trim()) {
      return setError('Please enter both email and password.')
    }

    setLoading(true)
    try {
      await login(email.trim(), password)
      router.push(redirect)
    } catch (err: any) {
      console.error('Login error:', err)
      const message = err?.message?.toString() || 'Invalid email or password.'
      if (message.toLowerCase().includes('confirm')) {
        setError('Please confirm your email before signing in. Check your inbox and click the link.')
      } else {
        setError(message)
      }
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <Card className="border-border bg-card/60 shadow-lg backdrop-blur-md">
        <CardHeader className="space-y-1.5 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LogIn className="size-6" />
          </div>
          <CardTitle className="font-heading text-2xl font-semibold tracking-tight">Welcome back</CardTitle>
          <CardDescription>
            Enter your credentials to access your account and orders.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  disabled={loading}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
              </div>
              <div className="relative">
                <KeyRound className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  disabled={loading}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <span className="leading-tight">{error}</span>
              </div>
            )}
            {info && (
              <div className="flex items-start gap-2 rounded-lg bg-primary/10 p-3 text-sm text-primary">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <span className="leading-tight">{info}</span>
              </div>
            )}

            <Button type="submit" className="mt-2 h-11 w-full" disabled={loading}>
              {loading ? 'Signing in...' : (
                <>
                  Sign in
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-wrap items-center justify-center gap-1.5 border-t border-border pt-4 text-sm text-muted-foreground">
          Don't have an account?{' '}
          <Link
            href={redirect !== '/' ? `/signup?redirect=${encodeURIComponent(redirect)}` : '/signup'}
            className="font-medium text-primary hover:underline"
          >
            Create account
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
