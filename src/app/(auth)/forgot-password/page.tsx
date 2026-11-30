'use client'
// src/app/(auth)/forgot-password/page.tsx
import { useState } from 'react'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
    })
    if (error) setError(error.message)
    else setSent(true)
    setLoading(false)
  }

  if (sent) {
    return (
      <Card className="w-full max-w-md text-center">
        <div className="text-5xl mb-4">📬</div>
        <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">Check your email</h2>
        <p className="text-gray-500 text-sm mb-6">We sent a password reset link to <strong>{email}</strong>.</p>
        <Link href="/login"><Button className="w-full">Back to Sign In</Button></Link>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <div className="text-center mb-8">
        <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-2">Reset Password</h1>
        <p className="text-gray-500 text-sm">Enter your email and we'll send a reset link.</p>
      </div>

      {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          required
          leftIcon={<Mail className="h-4 w-4" />}
        />
        <Button type="submit" className="w-full" size="lg" loading={loading}>Send Reset Link</Button>
      </form>

      <div className="mt-6 text-center text-sm text-gray-500">
        <Link href="/login" className="text-[#3049C7] font-semibold hover:underline">Back to Sign In</Link>
      </div>
    </Card>
  )
}
