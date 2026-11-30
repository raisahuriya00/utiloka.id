'use client'
// src/app/(auth)/login/page.tsx
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect') || '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const supabase = createClient()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError('Invalid email or password. Please try again.')
    } else {
      router.push(redirect)
      router.refresh()
    }
    setLoading(false)
  }

  const handleDevLogin = async () => {
    setError('')
    setLoading(true)
    const res = await fetch('/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'dev-student-1',
        email: email.trim() || 'alex.mahasiswa@campus.ac.id',
        display_name: 'Alex Mahasiswa',
        campus: 'UI Depok',
      }),
    })
    if (res.ok) {
      window.location.href = redirect
    } else {
      setError('Demo login is only available when Supabase is not configured.')
    }
    setLoading(false)
  }

  return (
    <Card className="w-full max-w-md">
      <div className="text-center mb-8">
        <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-2">Welcome back!</h1>
        <p className="text-gray-500 text-sm">Sign in to your Utiloka account</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          required
          autoComplete="email"
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
          required
          autoComplete="current-password"
          leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="pointer-events-auto">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-xs text-[#3049C7] hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Sign In
        </Button>

        <div className="pt-2 border-t border-gray-100">
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            size="md"
            loading={loading}
            onClick={handleDevLogin}
          >
            Demo Student Sign In (Dev Mode)
          </Button>
          <p className="text-[11px] text-gray-400 text-center mt-1.5">
            Use when Supabase credentials are not configured locally.
          </p>
        </div>
      </form>

      <div className="mt-6 text-center text-sm text-gray-500">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="text-[#3049C7] font-semibold hover:underline">
          Create one free
        </Link>
      </div>
    </Card>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-md h-96 bg-white rounded-2xl animate-pulse" />}>
      <LoginForm />
    </Suspense>
  )
}
