'use client'
// src/app/(main)/profile/page.tsx
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, User, MapPin, BookOpen, Phone, ShieldCheck, CheckCircle2, Lock } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import { Card, CardHeader } from '@/components/ui/Card'
import Image from 'next/image'
import Link from 'next/link'

export default function ProfilePage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)

  const [userId, setUserId] = useState('')
  const [email, setEmail] = useState('')
  const [emailVerified, setEmailVerified] = useState(false)
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [form, setForm] = useState({
    display_name: '',
    bio: '',
    campus: '',
    general_location: '',
    phone: '',
  })
  const [avatar, setAvatar] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      const res = await fetch('/api/profile')
      if (res.status === 401) {
        router.push('/login?redirect=/profile')
        return
      }
      if (!res.ok) return
      const json = await res.json()
      const p = json.data
      if (p) {
        setUserId(p.user_id || '')
        setEmail(p.email || '')
        setEmailVerified(Boolean(p.email_verified))
        setPhoneVerified(Boolean(p.phone_verified))
        setForm({
          display_name: p.display_name || '',
          bio: p.bio || '',
          campus: p.campus || '',
          general_location: p.general_location || '',
          phone: p.phone || '',
        })
        setAvatar(p.avatar_url || null)
      }
    }
    load()
  }, [])

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingAvatar(true)
    setError('')
    const fd = new FormData()
    fd.append('file', file)
    fd.append('bucket', 'avatars')
    const res = await fetch('/api/storage/upload', { method: 'POST', body: fd })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Avatar upload failed')
    } else {
      setAvatar(json.url)
    }
    setUploadingAvatar(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        display_name: form.display_name,
        bio: form.bio,
        campus: form.campus,
        general_location: form.general_location,
        avatar_url: avatar,
        phone: form.phone,
        verify_phone: Boolean(form.phone && form.phone.trim().length >= 8),
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to save profile')
    } else {
      setSuccess(true)
      setPhoneVerified(Boolean(json.data?.phone_verified))
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">Profile &amp; Trust Settings</h1>
          <p className="text-xs text-[#5E6472] mt-1">Manage your public campus profile and optional contact verification.</p>
        </div>
        {userId && (
          <Link href={`/profile/${userId}`} className="text-xs font-semibold text-[#3049C7] hover:underline">
            View Public Profile →
          </Link>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}
      {success && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm">
          Profile and trust details saved.
        </div>
      )}

      {/* Trust Status Banner */}
      <Card padding="sm" className="mb-6 bg-[#FCFBF8]">
        <p className="font-heading font-semibold text-sm text-[#252A36] mb-2">Verification Status</p>
        <div className="flex flex-wrap gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded ${
              emailVerified ? 'bg-[#3049C7]/10 text-[#3049C7] font-semibold' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Email {emailVerified ? `Verified (${email})` : 'Pending'}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded ${
              phoneVerified ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Phone {phoneVerified ? 'Verified (Private)' : 'Optional — Not Verified'}
          </span>
        </div>
        <p className="text-[11px] text-[#7A7E89] mt-2">
          Utiloka does not require government ID (KTP) or selfies for regular student accounts. Optional verification may be requested for higher-value rentals or disputes.
        </p>
      </Card>

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader title="Profile Photo" />
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatar ? (
                <Image
                  src={avatar}
                  alt="Avatar"
                  width={68}
                  height={68}
                  unoptimized={avatar.startsWith('/api/storage/file') || avatar.startsWith('data:')}
                  className="w-[68px] h-[68px] rounded-xl object-cover border border-[#E5DDD0]"
                />
              ) : (
                <div className="w-[68px] h-[68px] bg-[#D8F36A] rounded-xl flex items-center justify-center text-xl font-bold text-[#252A36]">
                  {form.display_name?.[0]?.toUpperCase() || '?'}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1 -right-1 bg-[#3049C7] text-white rounded-md p-1.5 hover:bg-[#2439A6] transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <div>
              <p className="text-sm font-medium text-[#252A36]">
                {uploadingAvatar ? 'Uploading photo...' : 'Upload profile photo'}
              </p>
              <p className="text-xs text-[#7A7E89]">JPG, PNG, or WebP, max 2MB</p>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarPick} className="hidden" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Public Campus Info" />
          <div className="space-y-4">
            <Input
              label="Display Name"
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              placeholder="Your name"
              leftIcon={<User className="h-4 w-4" />}
            />
            <Textarea
              label="Bio"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Faculty, major, or items you typically share..."
              rows={3}
            />
            <Input
              label="Campus"
              value={form.campus}
              onChange={(e) => setForm({ ...form, campus: e.target.value })}
              placeholder="e.g. UI Depok, ITB Ganesha"
              leftIcon={<BookOpen className="h-4 w-4" />}
            />
            <Input
              label="Preferred Public Handover Area"
              value={form.general_location}
              onChange={(e) => setForm({ ...form, general_location: e.target.value })}
              placeholder="e.g. Central Library / Engineering Canteen"
              leftIcon={<MapPin className="h-4 w-4" />}
              hint="Avoid putting your private home address."
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Private Contact & Optional Verification"
            description="Your phone number is stored privately and never displayed on your public profile."
          />
          <div className="space-y-2">
            <Input
              label="Phone / WhatsApp Number (Private)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. +62 812 xxxx xxxx"
              leftIcon={<Phone className="h-4 w-4" />}
            />
            <p className="text-[11px] text-[#5E6472] flex items-center gap-1">
              <Lock className="h-3 w-3 text-[#3049C7]" />
              Only the verified status badge (not your phone number) is shown publicly.
            </p>
          </div>
        </Card>

        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Save Profile &amp; Trust Settings
        </Button>
      </form>
    </div>
  )
}
