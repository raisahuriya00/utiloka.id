'use client'
// src/app/(main)/profile/page.tsx
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, User, MapPin, BookOpen } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import { Card, CardHeader } from '@/components/ui/Card'
import Image from 'next/image'

export default function ProfilePage() {
  const router = useRouter()
  const supabase = createClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const [userId, setUserId] = useState('')
  const [form, setForm] = useState({ display_name: '', bio: '', campus: '', general_location: '' })
  const [avatar, setAvatar] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setUserId(user.id)
      const { data: profile } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
      if (profile) {
        setForm({
          display_name: profile.display_name || '',
          bio: profile.bio || '',
          campus: profile.campus || '',
          general_location: profile.general_location || '',
        })
        setAvatar(profile.avatar_url)
      }
    }
    load()
  }, [])

  const handleAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAvatarFile(file)
      setAvatar(URL.createObjectURL(file))
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    let avatar_url = avatar

    // Upload avatar if changed
    if (avatarFile) {
      const ext = avatarFile.name.split('.').pop()
      const path = `avatars/${userId}.${ext}`
      const { data, error: upError } = await supabase.storage.from('avatars').upload(path, avatarFile, { upsert: true })
      if (!upError && data) {
        const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(data.path)
        avatar_url = publicUrl
      }
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ ...form, avatar_url })
      .eq('user_id', userId)

    if (updateError) setError(updateError.message)
    else setSuccess(true)
    setLoading(false)
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8">Edit Profile</h1>

      {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>}
      {success && <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">Profile updated successfully!</div>}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader title="Profile Photo" />
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatar ? (
                <Image src={avatar} alt="Avatar" width={72} height={72} className="rounded-full object-cover" />
              ) : (
                <div className="w-18 h-18 w-[72px] h-[72px] bg-[#D8F36A] rounded-full flex items-center justify-center text-2xl font-bold text-[#252A36]">
                  {form.display_name?.[0]?.toUpperCase() || '?'}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 bg-[#3049C7] text-white rounded-full p-1.5 hover:bg-[#2438a8] transition-colors"
              >
                <Camera className="h-3 w-3" />
              </button>
            </div>
            <div>
              <p className="text-sm font-medium text-[#252A36]">Upload a photo</p>
              <p className="text-xs text-gray-400">JPG or PNG, max 2MB</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarPick} className="hidden" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Basic Info" />
          <div className="space-y-4">
            <Input
              label="Display Name"
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              placeholder="Your name or nickname"
              leftIcon={<User className="h-4 w-4" />}
            />
            <Textarea
              label="Bio"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Tell others a bit about yourself..."
              rows={3}
            />
            <Input
              label="Campus"
              value={form.campus}
              onChange={(e) => setForm({ ...form, campus: e.target.value })}
              placeholder="e.g. UI Depok, ITB Bandung"
              leftIcon={<BookOpen className="h-4 w-4" />}
            />
            <Input
              label="General Location"
              value={form.general_location}
              onChange={(e) => setForm({ ...form, general_location: e.target.value })}
              placeholder="e.g. Near Faculty of Engineering"
              leftIcon={<MapPin className="h-4 w-4" />}
            />
          </div>
        </Card>

        <Button type="submit" size="lg" className="w-full" loading={loading}>Save Profile</Button>
      </form>
    </div>
  )
}
