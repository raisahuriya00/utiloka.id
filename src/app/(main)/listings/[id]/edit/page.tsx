'use client'
// src/app/(main)/listings/[id]/edit/page.tsx
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Select from '@/components/ui/Select'
import { Card, CardHeader } from '@/components/ui/Card'
import { CATEGORIES } from '@/lib/utils'

const CONDITION_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'LIKE_NEW', label: 'Like New' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
]

const STATUS_OPTIONS = [
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'DRAFT', label: 'Draft' },
]

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c.slug, label: `${c.icon} ${c.name}` }))

interface Props { params: Promise<{ id: string }> }

export default function EditListingPage({ params }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [listingId, setListingId] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    condition: 'GOOD',
    general_location: '',
    status: 'PUBLISHED',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    params.then(({ id }) => setListingId(id))
  }, [params])

  useEffect(() => {
    if (!listingId) return
    const loadListing = async () => {
      try {
        const devRes = await fetch('/api/dev-auth')
        const devData = await devRes.json()
        if (devData.enabled) {
          if (!devData.user) {
            router.push(`/login?redirect=/listings/${listingId}/edit`)
            return
          }
          const res = await fetch(`/api/listings/${listingId}`)
          const json = await res.json()
          const listing = json.data
          if (!listing || listing.owner_id !== devData.user.id) {
            router.push('/my-listings')
            return
          }
          setForm({
            title: listing.title || '',
            description: listing.description || '',
            category: listing.categories?.slug || '',
            condition: listing.condition || 'GOOD',
            general_location: listing.general_location || '',
            status: listing.status || 'PUBLISHED',
          })
          setLoading(false)
          return
        }
      } catch {
        // continue to supabase
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/login?redirect=/listings/${listingId}/edit`)
        return
      }
      const { data: listing } = await supabase
        .from('listings')
        .select('*, categories(id, slug)')
        .eq('id', listingId)
        .single()

      if (!listing || listing.owner_id !== user.id) {
        router.push('/my-listings')
        return
      }

      setForm({
        title: listing.title || '',
        description: listing.description || '',
        category: (listing.categories as any)?.slug || '',
        condition: listing.condition || 'GOOD',
        general_location: listing.general_location || '',
        status: listing.status || 'PUBLISHED',
      })
      setLoading(false)
    }
    loadListing()
  }, [listingId])

  const updateField = (field: string) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => setForm((p) => ({ ...p, [field]: e.target.value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    let category_id: string | null = null
    if (form.category) {
      const { data: cats } = await supabase.from('categories').select('id').eq('slug', form.category)
      category_id = cats?.[0]?.id || null
    }

    const res = await fetch(`/api/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        description: form.description,
        category_id,
        category_slug: form.category,
        condition: form.condition,
        general_location: form.general_location,
        status: form.status,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to update listing.')
    } else {
      router.push(`/listings/${listingId}`)
      router.refresh()
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="h-96 bg-white rounded-2xl animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link href="/my-listings" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#3049C7] mb-6 transition-colors">
        <ChevronLeft className="h-4 w-4" /> My Listings
      </Link>

      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8">Edit Listing</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader title="Item Details" />
          <div className="space-y-4">
            <Input label="Title" value={form.title} onChange={updateField('title')} required />
            <Textarea label="Description" value={form.description} onChange={updateField('description')} rows={4} required />
            <div className="grid grid-cols-2 gap-4">
              <Select label="Category" value={form.category} onChange={updateField('category')} options={CATEGORY_OPTIONS} placeholder="Select category" />
              <Select label="Condition" value={form.condition} onChange={updateField('condition')} options={CONDITION_OPTIONS} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="General Location" value={form.general_location} onChange={updateField('general_location')} required />
              <Select label="Status" value={form.status} onChange={updateField('status')} options={STATUS_OPTIONS} />
            </div>
          </div>
        </Card>

        <div className="flex gap-3">
          <Link href={`/listings/${listingId}`} className="flex-1">
            <Button type="button" variant="outline" size="lg" className="w-full">Cancel</Button>
          </Link>
          <Button type="submit" size="lg" className="flex-1" loading={saving}>Save Changes</Button>
        </div>
      </form>
    </div>
  )
}
