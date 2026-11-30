'use client'
// src/app/(main)/listings/[id]/request/page.tsx
import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import { Card } from '@/components/ui/Card'
import { formatPrice } from '@/lib/utils'
import { TransactionTypeBadge } from '@/components/ui/Badge'

interface Props { params: Promise<{ id: string }> }

function RequestForm({ params }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const offerId = searchParams.get('offerId')
  const offerType = searchParams.get('type')

  const [listingId, setListingId] = useState('')
  const [offer, setOffer] = useState<any>(null)
  const [listing, setListing] = useState<any>(null)
  const [form, setForm] = useState({ start_date: '', end_date: '', note: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const supabase = createClient()

  useEffect(() => {
    params.then(({ id }) => setListingId(id))
  }, [params])

  useEffect(() => {
    if (!offerId || !listingId) return
    const fetchOffer = async () => {
      try {
        const res = await fetch(`/api/listings/${listingId}`)
        if (res.ok) {
          const json = await res.json()
          const item = json.data
          const foundOffer = item?.listing_offers?.find((o: any) => o.id === offerId)
          if (item && foundOffer) {
            setOffer(foundOffer)
            setListing(item)
            return
          }
        }
      } catch {
        // fallback to supabase client
      }

      const { data } = await supabase
        .from('listing_offers')
        .select('*, listings(id, title, general_location, listing_images(image_url, sort_order))')
        .eq('id', offerId)
        .single()
      if (data) {
        setOffer(data)
        setListing((data as any).listings)
      }
    }
    fetchOffer()
  }, [offerId, listingId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const body: any = { offer_id: offerId, note: form.note }
    if (offerType !== 'BUY') {
      body.start_date = form.start_date
      body.end_date = form.end_date
    }

    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to submit request.')
    } else {
      router.push(`/transactions/${json.data.id}`)
    }
    setLoading(false)
  }

  if (!offer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto" />
          <div className="h-32 bg-gray-200 rounded" />
        </div>
      </div>
    )
  }

  const image = listing?.listing_images?.sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">
      <Link href={`/listings/${listingId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#3049C7] mb-6 transition-colors">
        <ChevronLeft className="h-4 w-4" /> Back to listing
      </Link>

      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-6">Submit a Request</h1>

      {/* Item summary */}
      <Card className="mb-6 flex items-center gap-4" padding="sm">
        {image ? (
          <img src={image.image_url} alt={listing.title} className="w-16 h-16 rounded-xl object-cover shrink-0" />
        ) : (
          <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center text-2xl shrink-0">📦</div>
        )}
        <div>
          <p className="font-semibold text-sm text-[#252A36] mb-1">{listing?.title}</p>
          <div className="flex items-center gap-2">
            <TransactionTypeBadge type={offer.type} />
            <span className="text-sm font-bold text-[#3049C7]">
              {offer.type === 'BORROW' ? 'Free' : formatPrice(offer.price, offer.price_unit)}
            </span>
          </div>
        </div>
      </Card>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {offerType !== 'BUY' && (
          <>
            <Input
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              required
              min={new Date().toISOString().split('T')[0]}
              leftIcon={<Calendar className="h-4 w-4" />}
            />
            <Input
              label="End Date"
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              required
              min={form.start_date || new Date().toISOString().split('T')[0]}
              leftIcon={<Calendar className="h-4 w-4" />}
            />
          </>
        )}

        <Textarea
          label="Message to Owner (optional)"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="Introduce yourself, ask questions, or share any details..."
          rows={4}
        />

        {offer.terms && (
          <Card padding="sm" className="bg-[#F7F1E7] border-0">
            <p className="text-xs font-semibold text-gray-500 mb-1">Owner&apos;s Terms</p>
            <p className="text-xs text-gray-600 leading-relaxed">{offer.terms}</p>
          </Card>
        )}

        <p className="text-xs text-gray-400">
          By submitting, you agree to the owner&apos;s terms. Payment and handover are arranged directly between both parties.
        </p>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Submit Request
        </Button>
      </form>
    </div>
  )
}

export default function RequestPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="max-w-lg mx-auto px-4 py-16 h-96 bg-white rounded-2xl animate-pulse" />}>
      <RequestForm params={params} />
    </Suspense>
  )
}
