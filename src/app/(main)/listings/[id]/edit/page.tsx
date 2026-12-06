'use client'
// src/app/(main)/listings/[id]/edit/page.tsx
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Plus, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Select from '@/components/ui/Select'
import { Card, CardHeader } from '@/components/ui/Card'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import { CATEGORIES } from '@/lib/utils'
import type { EvidenceMediaItem } from '@/lib/types'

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

const OFFER_TYPE_OPTIONS = [
  { value: 'BORROW', label: 'Borrow (Free)' },
  { value: 'RENT', label: 'Rent (Paid)' },
  { value: 'BUY', label: 'Buy / Sell' },
]

const PRICE_UNIT_OPTIONS = [
  { value: 'per day', label: 'Per Day' },
  { value: 'per week', label: 'Per Week' },
  { value: 'per month', label: 'Per Month' },
  { value: 'per session', label: 'Per Session' },
]

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))

interface OfferForm {
  id?: string
  type: string
  price: string
  price_unit: string
  deposit_amount: string
  availability_note: string
  terms: string
}

interface Props {
  params: Promise<{ id: string }>
}

export default function EditListingPage({ params }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [listingId, setListingId] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    condition: 'GOOD',
    damage_notes: '',
    included_accessories: '',
    general_location: '',
    status: 'PUBLISHED',
  })
  const [media, setMedia] = useState<EvidenceMediaItem[]>([])
  const [offers, setOffers] = useState<OfferForm[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    params.then(({ id }) => setListingId(id))
  }, [params])

  useEffect(() => {
    if (!listingId) return
    const loadListing = async () => {
      let currentUserId = ''
      let isDev = false
      try {
        const devRes = await fetch('/api/dev-auth')
        const devData = await devRes.json()
        if (devData.enabled) {
          isDev = true
          if (!devData.user) {
            router.push(`/login?redirect=/listings/${listingId}/edit`)
            return
          }
          currentUserId = devData.user.id
        }
      } catch {
        // continue
      }

      if (!isDev) {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) {
          router.push(`/login?redirect=/listings/${listingId}/edit`)
          return
        }
        currentUserId = user.id
      }

      const res = await fetch(`/api/listings/${listingId}`)
      const json = await res.json()
      const listing = json.data
      if (!listing || listing.owner_id !== currentUserId) {
        router.push('/my-listings')
        return
      }

      setForm({
        title: listing.title || '',
        description: listing.description || '',
        category: listing.categories?.slug || '',
        condition: listing.condition || 'GOOD',
        damage_notes: listing.damage_notes || '',
        included_accessories: listing.included_accessories || '',
        general_location: listing.general_location || '',
        status: listing.status || 'PUBLISHED',
      })
      setMedia(
        (listing.listing_images || [])
          .sort((a: any, b: any) => a.sort_order - b.sort_order)
          .map((m: any) => ({ url: m.image_url, media_type: m.media_type === 'video' ? 'video' : 'image' }))
      )
      setOffers(
        (listing.listing_offers || [])
          .filter((o: any) => o.is_active)
          .map((o: any) => ({
            id: o.id,
            type: o.type,
            price: o.price !== null && o.price !== undefined ? String(o.price) : '',
            price_unit: o.price_unit || 'per day',
            deposit_amount: o.deposit_amount !== null && o.deposit_amount !== undefined ? String(o.deposit_amount) : '',
            availability_note: o.availability_note || '',
            terms: o.terms || '',
          }))
      )
      setLoading(false)
    }
    loadListing()
  }, [listingId])

  const updateField =
    (field: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((p) => ({ ...p, [field]: e.target.value }))

  const updateOffer =
    (index: number, field: keyof OfferForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setOffers((prev) => prev.map((o, i) => (i === index ? { ...o, [field]: e.target.value } : o)))
    }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    let category_id: string | null = null
    if (form.category) {
      try {
        const { data: cats } = await supabase.from('categories').select('id').eq('slug', form.category)
        category_id = cats?.[0]?.id || null
      } catch {
        // ignored in dev mode
      }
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
        damage_notes: form.damage_notes || null,
        included_accessories: form.included_accessories || null,
        general_location: form.general_location,
        status: form.status,
        media,
        offers: offers.map((o) => ({
          id: o.id,
          type: o.type,
          price: o.type === 'BORROW' ? null : o.price ? parseFloat(o.price) : null,
          price_unit: o.type === 'RENT' ? o.price_unit : null,
          deposit_amount: o.deposit_amount ? parseFloat(o.deposit_amount) : null,
          availability_note: o.availability_note || null,
          terms: o.terms || null,
        })),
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
        <div className="h-96 bg-white rounded-xl border border-[#E5DDD0] animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link
        href="/my-listings"
        className="inline-flex items-center gap-1 text-sm text-[#5E6472] hover:text-[#3049C7] mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" /> My Listings
      </Link>

      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-[#252A36]">Edit Listing</h1>
        <p className="text-xs text-[#5E6472] mt-1">
          Note: Editing a listing will not modify existing transaction agreements already created for past or active orders.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader title="Item Details" />
          <div className="space-y-4">
            <Input label="Title" value={form.title} onChange={updateField('title')} required />
            <Textarea label="Description" value={form.description} onChange={updateField('description')} rows={4} required />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="Category" value={form.category} onChange={updateField('category')} options={CATEGORY_OPTIONS} placeholder="Select category" />
              <Select label="Condition" value={form.condition} onChange={updateField('condition')} options={CONDITION_OPTIONS} />
            </div>
            <Textarea label="Existing Wear / Defects" value={form.damage_notes} onChange={updateField('damage_notes')} rows={2} />
            <Input label="Included Accessories" value={form.included_accessories} onChange={updateField('included_accessories')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Public Handover Area" value={form.general_location} onChange={updateField('general_location')} required />
              <Select label="Status" value={form.status} onChange={updateField('status')} options={STATUS_OPTIONS} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Photos & Video" />
          <MediaCaptureUploader bucket="listing-images" value={media} onChange={setMedia} maxItems={6} allowVideo={true} label="" />
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-semibold text-base text-[#252A36]">Offers</h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setOffers((p) => [
                  ...p,
                  { type: 'BORROW', price: '', price_unit: 'per day', deposit_amount: '', availability_note: '', terms: '' },
                ])
              }
            >
              <Plus className="h-4 w-4" /> Add Offer
            </Button>
          </div>
          <div className="space-y-3">
            {offers.map((offer, i) => (
              <div key={i} className="border border-[#E5DDD0] rounded-lg p-3.5 space-y-3 bg-[#FCFBF8]">
                <div className="flex items-center justify-between">
                  <Select value={offer.type} onChange={updateOffer(i, 'type')} options={OFFER_TYPE_OPTIONS} className="w-40" />
                  {offers.length > 1 && (
                    <button type="button" onClick={() => setOffers((p) => p.filter((_, idx) => idx !== i))} className="text-[#7A7E89] hover:text-[#D94E34]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {offer.type !== 'BORROW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label="Price (IDR)" type="number" value={offer.price} onChange={updateOffer(i, 'price')} />
                    {offer.type === 'RENT' && (
                      <Select label="Rate Unit" value={offer.price_unit} onChange={updateOffer(i, 'price_unit')} options={PRICE_UNIT_OPTIONS} />
                    )}
                  </div>
                )}
                {offer.type !== 'BUY' && (
                  <Input label="Deposit (IDR)" type="number" value={offer.deposit_amount} onChange={updateOffer(i, 'deposit_amount')} />
                )}
                <Textarea label="Terms" value={offer.terms} onChange={updateOffer(i, 'terms')} rows={2} />
              </div>
            ))}
          </div>
        </Card>

        <div className="flex gap-3">
          <Link href={`/listings/${listingId}`} className="flex-1">
            <Button type="button" variant="outline" size="lg" className="w-full">
              Cancel
            </Button>
          </Link>
          <Button type="submit" size="lg" className="flex-1" loading={saving}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  )
}
