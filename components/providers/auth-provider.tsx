'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Customer } from '@/lib/types'

interface AuthContextValue {
  customer: Customer | null
  isLoggedIn: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (input: { email: string; password: string; display_name: string; phone_number: string }) => Promise<any>
  logout: () => Promise<void>
  signInAnonymously: (displayName: string, phoneNumber: string) => Promise<Customer>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    // Check active session on mount
    async function getInitialSession() {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (session?.user) {
          await syncProfile(session.user)
        }
      } catch (err) {
        console.error('Error checking active session:', err)
      } finally {
        setLoading(false)
      }
    }
    getInitialSession()

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          await syncProfile(session.user)
        } else {
          setCustomer(null)
        }
        setLoading(false)
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase])

  async function syncProfile(user: any) {
    try {
      const { data: profile, error } = await supabase
        .from('customer_profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (profile) {
        setCustomer({
          id: profile.id,
          display_name: profile.display_name,
          phone_number: profile.phone_number,
          email: user.email || null,
        })
      } else {
        // Fallback or create on the fly if profile doesn't exist yet
        const name = user.user_metadata?.display_name || user.email?.split('@')[0] || 'Customer'
        const phone = user.user_metadata?.phone_number || null
        
        const { data: newProfile } = await supabase
          .from('customer_profiles')
          .insert({
            user_id: user.id,
            display_name: name,
            phone_number: phone,
          })
          .select()
          .maybeSingle()

        setCustomer({
          id: newProfile?.id || user.id,
          display_name: newProfile?.display_name || name,
          phone_number: newProfile?.phone_number || phone,
          email: user.email || null,
        })
      }
    } catch (err) {
      console.error('Error syncing customer profile:', err)
    }
  }

  async function login(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
  }

  async function signup(input: {
    email: string;
    password: string;
    display_name: string;
    phone_number: string;
  }) {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: typeof window !== 'undefined'
          ? `${window.location.origin}/login?confirmed=1`
          : undefined,
        data: {
          display_name: input.display_name,
          phone_number: input.phone_number,
        },
      },
    })
    if (error) {
      if ((error as any)?.status === 429 || /rate limit/i.test(error.message)) {
        throw new Error('Too many signup attempts. Please wait a few minutes and try again or use a different email address.')
      }
      throw error
    }

    if (data.user) {
      const { error: profileError } = await supabase
        .from('customer_profiles')
        .insert({
          user_id: data.user.id,
          display_name: input.display_name,
          phone_number: input.phone_number,
        })
      if (profileError) {
        console.error('Error inserting customer profile during signup:', profileError)
      }
    }

    return data
  }

  async function logout() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setCustomer(null)
  }

  async function signInAnonymously(displayName: string, phoneNumber: string): Promise<Customer> {
    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          display_name: displayName,
          phone_number: phoneNumber,
        },
      },
    })
    if (error) throw error
    if (!data.user) throw new Error('Anonymous sign-in returned no user')

    // Create the profile row
    const { data: profile } = await supabase
      .from('customer_profiles')
      .insert({
        user_id: data.user.id,
        display_name: displayName,
        phone_number: phoneNumber,
      })
      .select()
      .maybeSingle()

    const cust: Customer = {
      id: profile?.id || data.user.id,
      display_name: displayName,
      phone_number: phoneNumber,
      email: null,
    }
    setCustomer(cust)
    return cust
  }

  return (
    <AuthContext.Provider
      value={{
        customer,
        isLoggedIn: customer !== null && !loading,
        login,
        signup,
        logout,
        signInAnonymously,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
