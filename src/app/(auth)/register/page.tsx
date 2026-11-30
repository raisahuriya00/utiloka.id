'use client'
// src/app/(auth)/register/page.tsx
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Mail, Lock, User, Eye, EyeOff, MapPin } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
    campus: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const supabase = createClient()

  const update = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }))

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: { display_name: form.displayName, campus: form.campus },
      },
    })

    if (signUpError) {
      setError(signUpError.message)
    } else if (data.user) {
      // Create profile
      await supabase.from('profiles').upsert({
        user_id: data.user.id,
        display_name: form.displayName,
        campus: form.campus,
      })
      setSuccess(true)
    }
    setLoading(false)
  }

  if (success) {
    return (
      <Card className="w-full max-w-md text-center">
        <div className="text-5xl mb-4">📬</div>
        <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">Check your email!</h2>
        <p className="text-gray-500 text-sm mb-6">
          We sent a confirmation link to <strong>{form.email}</strong>. Click it to activate your account.
        </p>
        <Link href="/login">
          <Button className="w-full">Go to Sign In</Button>
        </Link>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <div className="text-center mb-8">
        <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-2">Join Utiloka</h1>
        <p className="text-gray-500 text-sm">Create your free campus marketplace account</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <Input
          label="Display Name"
          type="text"
          value={form.displayName}
          onChange={update('displayName')}
          placeholder="e.g. Alex M."
          required
          leftIcon={<User className="h-4 w-4" />}
        />
        <Input
          label="Campus / Area"
          type="text"
          value={form.campus}
          onChange={update('campus')}
          placeholder="e.g. UI Depok, ITB Bandung"
          leftIcon={<MapPin className="h-4 w-4" />}
        />
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={update('email')}
          placeholder="your@email.com"
          required
          autoComplete="email"
          leftIcon={<Mail className="h-4 w-4" />}
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          value={form.password}
          onChange={update('password')}
          placeholder="Minimum 8 characters"
          required
          autoComplete="new-password"
          leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="pointer-events-auto">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />
        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          value={form.confirmPassword}
          onChange={update('confirmPassword')}
          placeholder="Repeat your password"
          required
          leftIcon={<Lock className="h-4 w-4" />}
        />

        <p className="text-xs text-gray-400">
          By registering you agree to our{' '}
          <Link href="/terms" className="text-[#3049C7] underline">Terms</Link>
          {' '}and{' '}
          <Link href="/privacy" className="text-[#3049C7] underline">Privacy Policy</Link>.
        </p>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Create Account
        </Button>
      </form>

      <div className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link href="/login" className="text-[#3049C7] font-semibold hover:underline">
          Sign in
        </Link>
      </div>
    </Card>
  )
}
