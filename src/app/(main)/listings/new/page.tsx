'use client'
// src/app/(main)/listings/new/page.tsx
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ChevronLeft, Eye, Edit3, MapPin, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Select from '@/components/ui/Select'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge, TransactionTypeBadge } from '@/components/ui/Badge'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import { CATEGORIES, CONDITION_LABELS, formatPrice } from '@/lib/utils'
import type { EvidenceMediaItem, ItemCondition, TransactionType } from '@/lib/types'
import Link from 'next/link'

const CONDITION_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'LIKE_NEW', label: 'Like New' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
]

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))

const OFFER_TYPE_OPTIONS = [
  { value: 'BORROW', label: 'Borrow (Free)' },
  { value: 'RENT', label: 'Rent (Paid)' },
  { value: 'BUY', label: 'Buy / Sell' },
]

const PRICE_UNIT_OPTIONS = [
  { value: 'per day', label: 'Per Day' },
  { value: 'per hour', label: 'Per Hour' },
  { value: 'per week', label: 'Per Week' },
  { value: 'per month', label: 'Per Month' },
  { value: 'per session', label: 'Per Session' },
]

interface OfferForm {
  type: string
  price: string
  price_unit: string
  deposit_amount: string
  availability_note: string
  terms: string
}

const emptyOffer = (): OfferForm => ({
  type: 'BORROW',
  price: '',
  price_unit: 'per day',
  deposit_amount: '',
  availability_note: '',
  terms: '',
})

export default function NewListingPage() {
  const router = useRouter()
  const supabase = createClient()

  const [authChecked, setAuthChecked] = useState(false)
  const [isDevMode, setIsDevMode] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'lab-essentials',
    condition: 'GOOD',
    damage_notes: '',
    included_accessories: '',
    general_location: '',
  })
  const [offers, setOffers] = useState<OfferForm[]>([emptyOffer()])
  const [media, setMedia] = useState<EvidenceMediaItem[]>([])
  const [previewMode, setPreviewMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/dev-auth')
        const devData = await res.json()
        if (devData.enabled) {
          setIsDevMode(true)
          if (!devData.user) {
            router.replace('/login?redirect=/listings/new')
            return
          }
          setAuthChecked(true)
          return
        }
      } catch {
        // continue to supabase
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login?redirect=/listings/new')
        return
      }
      setAuthChecked(true)
    }
    checkAuth()
  }, [])

  const updateField =
    (field: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((p) => ({ ...p, [field]: e.target.value }))

  const updateOffer =
    (index: number, field: keyof OfferForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setOffers((prev) => prev.map((o, i) => (i === index ? { ...o, [field]: e.target.value } : o)))
    }

  const addOffer = () => setOffers((p) => [...p, emptyOffer()])
  const removeOffer = (index: number) => setOffers((p) => p.filter((_, i) => i !== index))

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!form.title.trim()) e.title = 'Title is required'
    if (!form.description.trim()) e.description = 'Description is required'
    if (!form.category) e.category = 'Category is required'
    if (!form.condition) e.condition = 'Condition is required'
    if (!form.general_location.trim()) e.general_location = 'Public/campus handover area is required'
    if (offers.length === 0) e.offers = 'At least one offer is required'
    for (let i = 0; i < offers.length; i++) {
      if (offers[i].type === 'RENT' && (!offers[i].price || parseFloat(offers[i].price) <= 0)) {
        e[`offer_${i}_price`] = 'Price required for Rent'
      }
      if (offers[i].type === 'BUY' && (!offers[i].price || parseFloat(offers[i].price) <= 0)) {
        e[`offer_${i}_price`] = 'Price required for Buy'
      }
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleTogglePreview = () => {
    if (!previewMode && !validate()) return
    setPreviewMode(!previewMode)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    if (!validate()) return
    setLoading(true)
    setSubmitError('')

    try {
      let category_id: string | null = null
      if (!isDevMode) {
        const { data: cats } = await supabase.from('categories').select('id, slug').eq('slug', form.category)
        category_id = cats?.[0]?.id || null
      }

      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        category_id,
        category_slug: form.category,
        condition: form.condition,
        damage_notes: form.damage_notes.trim() || null,
        included_accessories: form.included_accessories.trim() || null,
        general_location: form.general_location.trim(),
        offers: offers.map((o) => ({
          type: o.type,
          price: o.type === 'BORROW' ? null : o.price ? parseFloat(o.price) : null,
          price_unit: o.type === 'RENT' ? o.price_unit : null,
          deposit_amount: o.deposit_amount ? parseFloat(o.deposit_amount) : null,
          availability_note: o.availability_note || null,
          terms: o.terms || null,
        })),
        media,
        imageUrls: media.filter((m) => m.media_type === 'image').map((m) => m.url),
      }

      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))

      if (!res.ok || !json?.data?.id) {
        setSubmitError(json.error || 'Failed to create listing. Please try again.')
        setLoading(false)
        return
      }

      router.push(`/listings/${json.data.id}`)
      router.refresh()
    } catch {
      setSubmitError('Network error while publishing listing. Please try again.')
      setLoading(false)
    }
  }

  if (!authChecked) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 bg-white rounded-xl border border-[#E5DDD0] animate-pulse" />
      </div>
    )
  }

  const selectedCat = CATEGORIES.find((c) => c.slug === form.category)
  const firstImage = media.find((m) => m.media_type === 'image')

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link
        href="/my-listings"
        className="inline-flex items-center gap-1 text-sm text-[#5E6472] hover:text-[#3049C7] mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" /> My Listings
      </Link>

      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">Create a New Listing</h1>
          <p className="text-sm text-[#5E6472] mt-1">
            Document your item accurately with real photos, videos, condition details, and offer options.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleTogglePreview}>
          {previewMode ? (
            <>
              <Edit3 className="h-4 w-4" /> Edit
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" /> Preview
            </>
          )}
        </Button>
      </div>

      {submitError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {submitError}
        </div>
      )}

      {previewMode ? (
        <div className="space-y-6">
          <Card>
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFE9DE] mb-4 flex items-center justify-center border border-[#E5DDD0]">
              {firstImage ? (
                <img src={firstImage.url} alt={form.title} className="w-full h-full object-cover" />
              ) : media[0]?.media_type === 'video' ? (
                <video src={media[0].url} controls className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-[#7A7E89]">No media uploaded yet</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              <Badge>{CONDITION_LABELS[form.condition as ItemCondition]}</Badge>
              {selectedCat && <Badge variant="outline">{selectedCat.name}</Badge>}
            </div>
            <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">{form.title}</h2>
            <p className="text-sm text-[#5E6472] flex items-center gap-1 mb-4">
              <MapPin className="h-4 w-4" /> {form.general_location}
            </p>
            <p className="text-sm text-[#4B505C] whitespace-pre-wrap mb-4">{form.description}</p>
            {form.damage_notes && (
              <p className="text-xs text-[#5E6472] mb-1">
                <strong>Wear / Defects:</strong> {form.damage_notes}
              </p>
            )}
            {form.included_accessories && (
              <p className="text-xs text-[#5E6472] mb-4">
                <strong>Included Accessories:</strong> {form.included_accessories}
              </p>
            )}

            <div className="space-y-2.5 border-t border-[#F0EAE0] pt-4">
              <h3 className="font-heading font-semibold text-sm text-[#252A36]">Offers ({offers.length})</h3>
              {offers.map((offer, i) => (
                <div key={i} className="border border-[#E5DDD0] rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <TransactionTypeBadge type={offer.type as TransactionType} />
                    {offer.terms && <p className="text-xs text-[#5E6472] mt-1">{offer.terms}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#252A36]">
                      {offer.type === 'BORROW'
                        ? 'Free'
                        : formatPrice(parseFloat(offer.price || '0'), offer.type === 'RENT' ? offer.price_unit : null)}
                    </p>
                    {offer.deposit_amount && (
                      <p className="text-xs text-[#7A7E89]">
                        Deposit: {formatPrice(parseFloat(offer.deposit_amount))}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex gap-3">
            <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => setPreviewMode(false)}>
              Back to Edit
            </Button>
            <Button type="button" size="lg" className="flex-1" loading={loading} onClick={handleSubmit}>
              Publish Listing
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader title="Item Details" description="Give accurate details so agreements match what you hand over." />
            <div className="space-y-4">
              <Input
                label="Item Name"
                value={form.title}
                onChange={updateField('title')}
                placeholder="e.g. White Cotton Lab Coat Size M"
                required
                error={errors.title}
              />
              <Textarea
                label="Description"
                value={form.description}
                onChange={updateField('description')}
                placeholder="Describe usage history, sizing/specs, and suitability..."
                rows={4}
                required
                error={errors.description}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Category"
                  value={form.category}
                  onChange={updateField('category')}
                  options={CATEGORY_OPTIONS}
                  error={errors.category}
                />
                <Select
                  label="Condition"
                  value={form.condition}
                  onChange={updateField('condition')}
                  options={CONDITION_OPTIONS}
                  error={errors.condition}
                />
              </div>
              <Textarea
                label="Existing Damage, Scuffs, or Defects"
                value={form.damage_notes}
                onChange={updateField('damage_notes')}
                placeholder="e.g. Tiny scratch on screen corner, or 'No known defects'"
                rows={2}
              />
              <Input
                label="Included Accessories & Completeness"
                value={form.included_accessories}
                onChange={updateField('included_accessories')}
                placeholder="e.g. Original slide cover, USB-C cable, storage pouch"
              />
              <div>
                <Input
                  label="General Campus Handover Area"
                  value={form.general_location}
                  onChange={updateField('general_location')}
                  placeholder="e.g. Central Library Lobby, UI Depok"
                  required
                  error={errors.general_location}
                />
                <p className="text-[11px] text-[#5E6472] mt-1 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3049C7]" />
                  For privacy and safety, enter a public or campus meeting area rather than your private home address.
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Photos & Condition Video"
              description="Upload multiple photos, take live camera shots, or record a quick condition video."
            />
            <MediaCaptureUploader
              bucket="listing-images"
              value={media}
              onChange={setMedia}
              maxItems={6}
              allowVideo={true}
              label=""
            />
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-heading font-semibold text-base text-[#252A36]">Offer Options</h3>
                <p className="text-xs text-[#5E6472] mt-0.5">
                  A single item can be offered for Borrow, Rent, and/or Buy simultaneously.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addOffer}>
                <Plus className="h-4 w-4" /> Add Offer
              </Button>
            </div>
            {errors.offers && <p className="text-xs text-red-600 mb-3">{errors.offers}</p>}
            <div className="space-y-4">
              {offers.map((offer, i) => (
                <div key={i} className="border border-[#E5DDD0] rounded-lg p-4 space-y-3 bg-[#FCFBF8]">
                  <div className="flex items-center justify-between">
                    <Select
                      value={offer.type}
                      onChange={updateOffer(i, 'type')}
                      options={OFFER_TYPE_OPTIONS}
                      className="w-44"
                    />
                    {offers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeOffer(i)}
                        className="text-[#7A7E89] hover:text-[#D94E34]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {offer.type !== 'BORROW' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Price (IDR)"
                        type="number"
                        value={offer.price}
                        onChange={updateOffer(i, 'price')}
                        placeholder="e.g. 15000"
                        min="0"
                        error={errors[`offer_${i}_price`]}
                      />
                      {offer.type === 'RENT' && (
                        <Select
                          label="Rate Unit"
                          value={offer.price_unit}
                          onChange={updateOffer(i, 'price_unit')}
                          options={PRICE_UNIT_OPTIONS}
                        />
                      )}
                    </div>
                  )}

                  {offer.type !== 'BUY' && (
                    <Input
                      label="Optional Security Deposit (IDR)"
                      type="number"
                      value={offer.deposit_amount}
                      onChange={updateOffer(i, 'deposit_amount')}
                      placeholder="e.g. 50000"
                      min="0"
                      hint="Recorded in the digital agreement and verified via payment evidence if set."
                    />
                  )}

                  <Input
                    label="Availability Note"
                    value={offer.availability_note}
                    onChange={updateOffer(i, 'availability_note')}
                    placeholder="e.g. Weekdays 09:00-17:00 at campus library"
                  />

                  <Textarea
                    label="Transaction Terms"
                    value={offer.terms}
                    onChange={updateOffer(i, 'terms')}
                    placeholder="e.g. Return clean and with all included accessories..."
                    rows={2}
                  />
                </div>
              ))}
            </div>
          </Card>

          <div className="flex gap-3">
            <Button type="button" variant="outline" size="lg" className="flex-1" onClick={handleTogglePreview}>
              <Eye className="h-4 w-4" /> Preview Listing
            </Button>
            <Button type="submit" size="lg" className="flex-1" loading={loading}>
              Publish Listing
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
