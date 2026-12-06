'use client'
// src/app/(main)/listings/[id]/request/page.tsx
import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Calendar, Truck, MapPin, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Select from '@/components/ui/Select'
import { Card } from '@/components/ui/Card'
import { COURIER_OPTIONS, computeDays, formatPrice } from '@/lib/utils'
import { TransactionTypeBadge } from '@/components/ui/Badge'
import type { HandoverMethod } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

function RequestForm({ params }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const offerId = searchParams.get('offerId')
  const offerType = searchParams.get('type')

  const [listingId, setListingId] = useState('')
  const [offer, setOffer] = useState<any>(null)
  const [listing, setListing] = useState<any>(null)
  const [form, setForm] = useState({
    start_date: '',
    end_date: '',
    handover_method: 'MEETUP' as HandoverMethod,
    courier_name: 'GoSend',
    delivery_fee: '',
    handover_location: '',
    handover_time: '',
    note: '',
  })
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
            setForm((prev) => ({
              ...prev,
              handover_location: item.general_location || '',
            }))
            return
          }
        }
      } catch {
        // fallback to supabase
      }

      const { data } = await supabase
        .from('listing_offers')
        .select('*, listings(id, title, general_location, listing_images(image_url, sort_order))')
        .eq('id', offerId)
        .single()
      if (data) {
        setOffer(data)
        setListing((data as any).listings)
        setForm((prev) => ({
          ...prev,
          handover_location: (data as any).listings?.general_location || '',
        }))
      }
    }
    fetchOffer()
  }, [offerId, listingId])

  const estimateItemTotal = (): number => {
    if (!offer) return 0
    if (offer.type === 'BORROW') return 0
    if (offer.type === 'BUY') return Number(offer.price || 0)
    if (offer.type === 'RENT' && offer.price) {
      const days = computeDays(form.start_date, form.end_date)
      if (offer.price_unit === 'per week') return Number(offer.price) * Math.max(1, Math.ceil(days / 7))
      if (offer.price_unit === 'per month') return Number(offer.price) * Math.max(1, Math.ceil(days / 30))
      return Number(offer.price) * days
    }
    return 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)

    try {
      const body: Record<string, unknown> = {
        offer_id: offerId,
        note: form.note,
        handover_method: form.handover_method,
        handover_location: form.handover_location,
        handover_time: form.handover_time,
      }
      if (form.handover_method === 'DELIVERY') {
        body.courier_name = form.courier_name
        body.delivery_fee = form.delivery_fee ? Number(form.delivery_fee) : 0
      }
      if (offerType !== 'BUY') {
        body.start_date = form.start_date
        body.end_date = form.end_date
      }

      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.data?.id) {
        setError(json.error || 'Failed to submit request. Please try again.')
        setLoading(false)
        return
      }
      router.push(`/transactions/${json.data.id}`)
      router.refresh()
    } catch {
      setError('Network error while submitting request. Please try again.')
      setLoading(false)
    }
  }

  if (!offer) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="h-64 bg-white rounded-xl border border-[#E5DDD0] animate-pulse" />
      </div>
    )
  }

  const image = listing?.listing_images?.sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
  const itemTotal = estimateItemTotal()
  const deliveryCost = form.handover_method === 'DELIVERY' ? Number(form.delivery_fee || 0) : 0
  const depositCost = offer.type !== 'BUY' ? Number(offer.deposit_amount || 0) : 0

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8">
      <Link
        href={`/listings/${listingId}`}
        className="inline-flex items-center gap-1 text-sm text-[#5E6472] hover:text-[#3049C7] mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" /> Back to listing
      </Link>

      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-1">Request Transaction</h1>
      <p className="text-sm text-[#5E6472] mb-6">
        Once accepted, both parties review and sign an immutable digital agreement before proceeding.
      </p>

      {/* Item summary */}
      <Card className="mb-6 flex items-center gap-4" padding="sm">
        {image ? (
          <img src={image.image_url} alt={listing.title} className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#E5DDD0]" />
        ) : (
          <div className="w-16 h-16 rounded-lg bg-[#EFE9DE] flex items-center justify-center text-xs text-[#7A7E89] shrink-0">
            No photo
          </div>
        )}
        <div className="min-w-0">
          <p className="font-heading font-semibold text-sm text-[#252A36] mb-1 truncate">{listing?.title}</p>
          <div className="flex flex-wrap items-center gap-2">
            <TransactionTypeBadge type={offer.type} />
            <span className="text-sm font-bold text-[#3049C7]">
              {offer.type === 'BORROW' ? 'Free to Borrow' : formatPrice(offer.price, offer.price_unit)}
            </span>
          </div>
        </div>
      </Card>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {offerType !== 'BUY' && (
          <Card padding="sm" className="space-y-4">
            <h2 className="font-heading font-semibold text-sm text-[#252A36]">Duration &amp; Return Deadline</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                label="Return Date"
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                required
                min={form.start_date || new Date().toISOString().split('T')[0]}
                leftIcon={<Calendar className="h-4 w-4" />}
              />
            </div>
          </Card>
        )}

        {/* Handover & Delivery */}
        <Card padding="sm" className="space-y-4">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#3049C7]" />
            <h2 className="font-heading font-semibold text-sm text-[#252A36]">Handover &amp; Delivery Option</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { value: 'MEETUP', label: 'Meet-up / Direct', note: 'No delivery fee' },
              { value: 'SELF_PICKUP', label: 'Self Pick-up', note: 'No delivery fee' },
              { value: 'DELIVERY', label: 'Courier Delivery', note: 'Record delivery fee' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setForm({ ...form, handover_method: opt.value as HandoverMethod })}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  form.handover_method === opt.value
                    ? 'border-[#3049C7] bg-[#3049C7]/5'
                    : 'border-[#E5DDD0] bg-white hover:border-[#C7BFA9]'
                }`}
              >
                <p className="text-xs font-semibold text-[#252A36]">{opt.label}</p>
                <p className="text-[11px] text-[#5E6472] mt-0.5">{opt.note}</p>
              </button>
            ))}
          </div>

          {form.handover_method === 'DELIVERY' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F0EAE0]">
              <Select
                label="Preferred Courier"
                value={form.courier_name}
                onChange={(e) => setForm({ ...form, courier_name: e.target.value })}
                options={COURIER_OPTIONS.map((c) => ({ value: c, label: c }))}
              />
              <Input
                label="Agreed Delivery Fee (IDR)"
                type="number"
                min="0"
                value={form.delivery_fee}
                onChange={(e) => setForm({ ...form, delivery_fee: e.target.value })}
                placeholder="e.g. 15000"
                hint="Owner arranges courier manually."
              />
            </div>
          )}

          <div>
            <Input
              label={form.handover_method === 'DELIVERY' ? 'Drop-off Campus / Public Landmark' : 'Agreed Campus / Public Location'}
              value={form.handover_location}
              onChange={(e) => setForm({ ...form, handover_location: e.target.value })}
              placeholder="e.g. Central Library Lobby, Student Center"
              required
              leftIcon={<MapPin className="h-4 w-4" />}
            />
            <p className="text-[11px] text-[#5E6472] mt-1 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#3049C7]" />
              Meet in public campus areas. Private home addresses are never exposed on listings.
            </p>
          </div>

          <Input
            label="Preferred Handover Time"
            value={form.handover_time}
            onChange={(e) => setForm({ ...form, handover_time: e.target.value })}
            placeholder="e.g. Tomorrow 13:00 WIB after class"
          />
        </Card>

        <Textarea
          label="Note to Owner (optional)"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="Mention which practicum/course you need this for, or ask about accessories..."
          rows={3}
        />

        {/* Cost Summary */}
        <Card padding="sm" className="bg-[#FCFBF8] space-y-1.5 text-xs">
          <p className="font-heading font-semibold text-[#252A36] mb-1">Summary Before Agreement</p>
          <div className="flex justify-between text-[#5E6472]">
            <span>{offer.type === 'BORROW' ? 'Borrowing Fee' : offer.type === 'RENT' ? 'Estimated Rental Fee' : 'Purchase Price'}</span>
            <span className="font-semibold text-[#252A36]">{itemTotal > 0 ? formatPrice(itemTotal) : 'Free'}</span>
          </div>
          {depositCost > 0 && (
            <div className="flex justify-between text-[#5E6472]">
              <span>Agreed Deposit (Refundable)</span>
              <span className="font-semibold text-[#252A36]">{formatPrice(depositCost)}</span>
            </div>
          )}
          {form.handover_method === 'DELIVERY' && (
            <div className="flex justify-between text-[#5E6472]">
              <span>Delivery Fee ({form.courier_name})</span>
              <span className="font-semibold text-[#252A36]">{deliveryCost > 0 ? formatPrice(deliveryCost) : 'To be confirmed'}</span>
            </div>
          )}
        </Card>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Submit Transaction Request
        </Button>
      </form>
    </div>
  )
}

export default function RequestPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="max-w-xl mx-auto px-4 py-16 h-96 bg-white rounded-xl animate-pulse" />}>
      <RequestForm params={params} />
    </Suspense>
  )
}
