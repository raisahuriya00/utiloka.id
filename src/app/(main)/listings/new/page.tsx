'use client'
// src/app/(main)/listings/new/page.tsx
import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Upload, ChevronLeft, Eye, Edit3, MapPin } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Select from '@/components/ui/Select'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge, TransactionTypeBadge } from '@/components/ui/Badge'
import { CATEGORIES, CONDITION_LABELS, formatPrice } from '@/lib/utils'
import type { ItemCondition, TransactionType } from '@/lib/types'
import Link from 'next/link'

const CONDITION_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'LIKE_NEW', label: 'Like New' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
]

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c.slug, label: `${c.icon} ${c.name}` }))

const OFFER_TYPE_OPTIONS = [
  { value: 'BORROW', label: 'Borrow (free)' },
  { value: 'RENT', label: 'Rent (paid)' },
  { value: 'BUY', label: 'Buy / Sell' },
]

const PRICE_UNIT_OPTIONS = [
  { value: 'per day', label: 'Per Day' },
  { value: 'per hour', label: 'Per Hour' },
  { value: 'per week', label: 'Per Week' },
  { value: 'per month', label: 'Per Month' },
  { value: 'per session', label: 'Per Session' },
]

interface Offer {
  type: string
  price: string
  price_unit: string
  deposit_amount: string
  availability_note: string
  terms: string
}

const emptyOffer = (): Offer => ({
  type: 'BORROW',
  price: '',
  price_unit: 'per day',
  deposit_amount: '',
  availability_note: '',
  terms: '',
})

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function NewListingPage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [authChecked, setAuthChecked] = useState(false)
  const [isDevMode, setIsDevMode] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'lab-essentials',
    condition: 'GOOD',
    general_location: '',
  })
  const [offers, setOffers] = useState<Offer[]>([emptyOffer()])
  const [images, setImages] = useState<File[]>([])
  const [previewMode, setPreviewMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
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

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login?redirect=/listings/new')
        return
      }
      setAuthChecked(true)
    }
    checkAuth()
  }, [])

  const updateField = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((p) => ({ ...p, [field]: e.target.value }))

  const updateOffer = (index: number, field: keyof Offer) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setOffers((prev) => prev.map((o, i) => i === index ? { ...o, [field]: e.target.value } : o))
  }

  const addOffer = () => setOffers((p) => [...p, emptyOffer()])
  const removeOffer = (index: number) => setOffers((p) => p.filter((_, i) => i !== index))

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setImages((prev) => [...prev, ...files].slice(0, 5))
  }

  const removeImage = (index: number) => setImages((p) => p.filter((_, i) => i !== index))

  const uploadImages = async (): Promise<string[]> => {
    if (images.length === 0) return []
    setUploading(true)
    const urls: string[] = []

    if (isDevMode) {
      for (const file of images) {
        const dataUrl = await fileToDataUrl(file)
        urls.push(dataUrl)
      }
      setUploading(false)
      return urls
    }

    for (const file of images) {
      const ext = file.name.split('.').pop()
      const path = `listings/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { data, error } = await supabase.storage.from('listing-images').upload(path, file)
      if (!error && data) {
        const { data: { publicUrl } } = supabase.storage.from('listing-images').getPublicUrl(data.path)
        urls.push(publicUrl)
      }
    }
    setUploading(false)
    return urls
  }

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!form.title.trim()) e.title = 'Title is required'
    if (!form.description.trim()) e.description = 'Description is required'
    if (!form.category) e.category = 'Category is required'
    if (!form.condition) e.condition = 'Condition is required'
    if (!form.general_location.trim()) e.general_location = 'Location is required'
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
    if (!validate()) return
    setLoading(true)
    setSubmitError('')

    let category_id: string | null = null
    if (!isDevMode) {
      const { data: cats } = await supabase.from('categories').select('id, slug').eq('slug', form.category)
      category_id = cats?.[0]?.id || null
    }

    const uploadedUrls = await uploadImages()

    const body = {
      title: form.title.trim(),
      description: form.description.trim(),
      category_id,
      category_slug: form.category,
      condition: form.condition,
      general_location: form.general_location.trim(),
      offers: offers.map((o) => ({
        type: o.type,
        price: o.type === 'BORROW' ? null : o.price ? parseFloat(o.price) : null,
        price_unit: o.type === 'RENT' ? o.price_unit : null,
        deposit_amount: o.deposit_amount ? parseFloat(o.deposit_amount) : null,
        availability_note: o.availability_note || null,
        terms: o.terms || null,
      })),
      imageUrls: uploadedUrls,
    }

    const res = await fetch('/api/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json()

    if (!res.ok) {
      setSubmitError(json.error || 'Failed to create listing.')
    } else {
      router.push(`/listings/${json.data.id}`)
      router.refresh()
    }
    setLoading(false)
  }

  if (!authChecked) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 bg-white rounded-2xl animate-pulse" />
      </div>
    )
  }

  const selectedCat = CATEGORIES.find((c) => c.slug === form.category)

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link href="/my-listings" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#3049C7] mb-6 transition-colors">
        <ChevronLeft className="h-4 w-4" /> My Listings
      </Link>

      <div className="flex items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">Create a New Listing</h1>
          <p className="text-sm text-gray-500 mt-1">Share campus items for borrowing, renting, or buying.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleTogglePreview}>
          {previewMode ? (
            <><Edit3 className="h-4 w-4" /> Edit</>
          ) : (
            <><Eye className="h-4 w-4" /> Preview</>
          )}
        </Button>
      </div>

      {submitError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{submitError}</div>
      )}

      {previewMode ? (
        <div className="space-y-6">
          <Card>
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-gray-100 mb-4 flex items-center justify-center">
              {images[0] ? (
                <img src={URL.createObjectURL(images[0])} alt={form.title} className="w-full h-full object-cover" />
              ) : (
                <span className="text-6xl opacity-30">📦</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              <Badge>{CONDITION_LABELS[form.condition as ItemCondition]}</Badge>
              {selectedCat && <Badge variant="outline">{selectedCat.icon} {selectedCat.name}</Badge>}
            </div>
            <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">{form.title}</h2>
            <p className="text-sm text-gray-500 flex items-center gap-1 mb-4">
              <MapPin className="h-4 w-4" /> {form.general_location}
            </p>
            <p className="text-sm text-gray-600 whitespace-pre-wrap mb-6">{form.description}</p>

            <div className="space-y-3 border-t border-gray-100 pt-4">
              <h3 className="font-heading font-semibold text-sm text-[#252A36]">Offers ({offers.length})</h3>
              {offers.map((offer, i) => (
                <div key={i} className="border border-gray-100 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <TransactionTypeBadge type={offer.type as TransactionType} />
                    {offer.terms && <p className="text-xs text-gray-500 mt-1">{offer.terms}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#252A36]">
                      {offer.type === 'BORROW' ? 'Free' : formatPrice(parseFloat(offer.price || '0'), offer.type === 'RENT' ? offer.price_unit : null)}
                    </p>
                    {offer.deposit_amount && (
                      <p className="text-xs text-gray-400">Deposit: {formatPrice(parseFloat(offer.deposit_amount))}</p>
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
            <Button type="button" size="lg" className="flex-1" loading={loading || uploading} onClick={handleSubmit}>
              {uploading ? 'Uploading photos...' : 'Publish Listing'}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic info */}
          <Card>
            <CardHeader title="Item Details" />
            <div className="space-y-4">
              <Input label="Title" value={form.title} onChange={updateField('title')} placeholder="e.g. Lab Coat Size M" required error={errors.title} />
              <Textarea label="Description" value={form.description} onChange={updateField('description')} placeholder="Describe your item — condition details, age, any extras..." rows={4} required error={errors.description} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select label="Category" value={form.category} onChange={updateField('category')} options={CATEGORY_OPTIONS} placeholder="Select category" error={errors.category} />
                <Select label="Condition" value={form.condition} onChange={updateField('condition')} options={CONDITION_OPTIONS} error={errors.condition} />
              </div>
              <Input label="General Location" value={form.general_location} onChange={updateField('general_location')} placeholder="e.g. FMIPA Building, UI Depok" required error={errors.general_location} />
            </div>
          </Card>

          {/* Photos */}
          <Card>
            <CardHeader title="Photos" description="Add up to 5 photos. Clear photos get more requests!" />
            <div className="flex flex-wrap gap-3 mb-3">
              {images.map((file, i) => (
                <div key={i} className="relative w-24 h-24 rounded-xl overflow-hidden border border-gray-200 group">
                  <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {images.length < 5 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#3049C7] flex flex-col items-center justify-center gap-1 text-gray-400 hover:text-[#3049C7] transition-colors"
                >
                  <Upload className="h-5 w-5" />
                  <span className="text-xs">Add photo</span>
                </button>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImagePick} className="hidden" />
            <p className="text-xs text-gray-400">JPG, PNG, WebP — max 5MB each</p>
          </Card>

          {/* Offers */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-heading font-semibold text-[#252A36]">Offers</h3>
                <p className="text-xs text-gray-500 mt-0.5">Add Borrow, Rent, or Buy options separately</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addOffer}>
                <Plus className="h-4 w-4" /> Add Offer
              </Button>
            </div>
            {errors.offers && <p className="text-xs text-red-600 mb-3">{errors.offers}</p>}
            <div className="space-y-4">
              {offers.map((offer, i) => (
                <div key={i} className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Select
                      value={offer.type}
                      onChange={updateOffer(i, 'type')}
                      options={OFFER_TYPE_OPTIONS}
                      className="w-44"
                    />
                    {offers.length > 1 && (
                      <button type="button" onClick={() => removeOffer(i)} className="text-red-400 hover:text-red-600">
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
                          label="Price Unit"
                          value={offer.price_unit}
                          onChange={updateOffer(i, 'price_unit')}
                          options={PRICE_UNIT_OPTIONS}
                        />
                      )}
                    </div>
                  )}

                  <Input
                    label="Deposit (optional, IDR)"
                    type="number"
                    value={offer.deposit_amount}
                    onChange={updateOffer(i, 'deposit_amount')}
                    placeholder="e.g. 50000"
                    min="0"
                    hint="Deposit is handled between parties, not collected by Utiloka"
                  />

                  <Input
                    label="Availability Note"
                    value={offer.availability_note}
                    onChange={updateOffer(i, 'availability_note')}
                    placeholder="e.g. Available weekdays after 2PM"
                  />

                  <Textarea
                    label="Terms & Conditions"
                    value={offer.terms}
                    onChange={updateOffer(i, 'terms')}
                    placeholder="e.g. Must return in same condition..."
                    rows={2}
                  />
                </div>
              ))}
            </div>
          </Card>

          <div className="flex gap-3">
            <Button type="button" variant="outline" size="lg" className="flex-1" onClick={handleTogglePreview}>
              <Eye className="h-4 w-4" /> Preview
            </Button>
            <Button type="submit" size="lg" className="flex-1" loading={loading || uploading}>
              {uploading ? 'Uploading photos...' : 'Publish Listing'}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
