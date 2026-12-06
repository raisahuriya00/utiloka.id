// src/app/(main)/listings/[id]/page.tsx
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import {
  MapPin,
  Tag,
  ArrowLeft,
  Flag,
  ShieldCheck,
  Star,
  CheckCircle2,
  AlertTriangle,
  PackageCheck,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevListingById, getDevProfileWithTrust, getDevUser } from '@/lib/dev-store'
import { Badge, TransactionTypeBadge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import ListingMediaGallery from '@/components/listings/ListingMediaGallery'
import WishlistButton from '@/components/listings/WishlistButton'
import {
  formatPrice,
  formatDate,
  CONDITION_LABELS,
  getInitials,
} from '@/lib/utils'
import type { Listing, ListingOffer } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ListingDetailPage({ params }: Props) {
  const { id } = await params
  let listing: Listing | null = null
  let currentUserId: string | null = null

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    currentUserId = user?.id || null

    const { data } = await supabase
      .from('listings')
      .select(`
        *,
        profiles ( user_id, display_name, avatar_url, campus, bio, email_verified, phone_verified, completed_transactions_count, created_at ),
        categories ( id, name, slug ),
        listing_images ( id, listing_id, image_url, media_type, sort_order ),
        listing_offers ( * )
      `)
      .eq('id', id)
      .single()

    if (data) {
      listing = data as Listing
      // Fetch owner reviews for rating summary
      const { data: ownerReviews } = await supabase
        .from('reviews')
        .select('rating')
        .eq('reviewee_id', listing.owner_id)
      if (listing.profiles && ownerReviews && ownerReviews.length > 0) {
        const avg = ownerReviews.reduce((s, r) => s + r.rating, 0) / ownerReviews.length
        listing.profiles.avg_rating = Number(avg.toFixed(1))
        listing.profiles.review_count = ownerReviews.length
      }
    }
  } else {
    const devUser = await getDevUser()
    currentUserId = devUser?.id || null
  }

  if (!listing) {
    listing = getDevListingById(id) || null
    if (listing) {
      const enriched = getDevProfileWithTrust(listing.owner_id)
      if (enriched) listing = { ...listing, profiles: enriched }
    }
  }

  const isOwner = Boolean(currentUserId && listing && currentUserId === listing.owner_id)

  if (!listing || (listing.status !== 'PUBLISHED' && !isOwner)) {
    notFound()
  }

  const images = listing.listing_images || []
  const activeOffers = (listing.listing_offers || []).filter((o: ListingOffer) => o.is_active)
  const user = currentUserId ? { id: currentUserId } : null

  return (
    <div className="min-h-screen bg-[#F7F1E7]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-sm text-[#5E6472] hover:text-[#3049C7] mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Marketplace
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: Gallery + Condition & Accessories + Description */}
          <div className="lg:col-span-7 space-y-5">
            <ListingMediaGallery title={listing.title} media={images} />

            <Card>
              <h2 className="font-heading font-semibold text-base text-[#252A36] mb-3">
                Item Description
              </h2>
              <p className="text-sm text-[#4B505C] leading-relaxed whitespace-pre-wrap">
                {listing.description}
              </p>

              {/* Condition, Defects & Included Accessories */}
              <div className="mt-5 pt-5 border-t border-[#F0EAE0] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-[#F7F1E7] border border-[#E5DDD0]">
                  <p className="text-xs font-semibold text-[#252A36] flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#F08062]" />
                    Condition &amp; Existing Wear
                  </p>
                  <p className="text-xs text-[#4B505C] leading-relaxed">
                    {listing.damage_notes || `Listed as ${CONDITION_LABELS[listing.condition]}. Inspect details during handover.`}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F7F1E7] border border-[#E5DDD0]">
                  <p className="text-xs font-semibold text-[#252A36] flex items-center gap-1.5 mb-1">
                    <PackageCheck className="h-3.5 w-3.5 text-[#3049C7]" />
                    Included Accessories
                  </p>
                  <p className="text-xs text-[#4B505C] leading-relaxed">
                    {listing.included_accessories || 'Main item only unless noted in offer terms.'}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* RIGHT: Title, Offers, Owner Trust & Safety */}
          <div className="lg:col-span-5 space-y-4">
            <Card>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="default">{CONDITION_LABELS[listing.condition]}</Badge>
                  {listing.categories && (
                    <Badge variant="outline">{listing.categories.name}</Badge>
                  )}
                </div>
                <WishlistButton listingId={listing.id} size="md" />
              </div>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#252A36] mb-3">
                {listing.title}
              </h1>

              <div className="space-y-1.5 text-xs text-[#5E6472]">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#3049C7]" />
                  <span>Handover Area: {listing.general_location}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 shrink-0 text-[#7A7E89]" />
                  <span>Listed {formatDate(listing.created_at)}</span>
                </div>
              </div>
            </Card>

            {/* Available Offers */}
            <Card>
              <h2 className="font-heading font-semibold text-base text-[#252A36] mb-3">
                Transaction Options
              </h2>

              {activeOffers.length === 0 ? (
                <p className="text-sm text-[#7A7E89]">No active offers on this item.</p>
              ) : (
                <div className="space-y-3">
                  {activeOffers.map((offer: ListingOffer) => (
                    <div
                      key={offer.id}
                      className="border border-[#E5DDD0] rounded-lg p-3.5 space-y-2 bg-[#FCFBF8]"
                    >
                      <div className="flex items-center justify-between">
                        <TransactionTypeBadge type={offer.type} />
                        {offer.type !== 'BORROW' && offer.price !== null ? (
                          <span className="font-heading font-bold text-[#252A36] text-sm">
                            {formatPrice(offer.price, offer.price_unit)}
                          </span>
                        ) : offer.type === 'BORROW' ? (
                          <span className="font-heading font-bold text-emerald-700 text-sm">
                            Free to Borrow
                          </span>
                        ) : null}
                      </div>

                      {offer.deposit_amount !== null && offer.deposit_amount > 0 && (
                        <p className="text-xs text-[#5E6472]">
                          Agreed Deposit:{' '}
                          <span className="font-semibold text-[#252A36]">
                            {formatPrice(offer.deposit_amount)}
                          </span>
                        </p>
                      )}
                      {offer.availability_note && (
                        <p className="text-xs text-[#5E6472]">
                          Availability: {offer.availability_note}
                        </p>
                      )}
                      {offer.terms && (
                        <p className="text-xs text-[#5E6472] bg-white border border-[#EAE3D5] rounded px-2.5 py-1.5">
                          {offer.terms}
                        </p>
                      )}

                      {user && !isOwner && (
                        <Link
                          href={`/listings/${listing.id}/request?offerId=${offer.id}&type=${offer.type}`}
                          className="block pt-1"
                        >
                          <Button size="sm" className="w-full">
                            Request to {offer.type === 'BORROW' ? 'Borrow' : offer.type === 'RENT' ? 'Rent' : 'Buy'}
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!user && (
                <div className="mt-4 pt-3 border-t border-[#F0EAE0] text-center">
                  <p className="text-xs text-[#5E6472] mb-2">Sign in to submit a transaction request</p>
                  <Link href={`/login?redirect=/listings/${listing.id}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      Sign In to Request
                    </Button>
                  </Link>
                </div>
              )}

              {isOwner && (
                <div className="mt-4 pt-3 border-t border-[#F0EAE0]">
                  <Link href={`/listings/${listing.id}/edit`}>
                    <Button variant="outline" size="sm" className="w-full">
                      Edit This Listing
                    </Button>
                  </Link>
                </div>
              )}
            </Card>

            {/* Owner Trust Card */}
            {listing.profiles && (
              <Card>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-heading font-semibold text-sm text-[#252A36]">Listed By</h2>
                  <Link
                    href={`/profile/${listing.profiles.user_id}`}
                    className="text-xs font-semibold text-[#3049C7] hover:underline"
                  >
                    View Profile →
                  </Link>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#3049C7] flex items-center justify-center text-white font-bold overflow-hidden shrink-0">
                    {listing.profiles.avatar_url ? (
                      <Image
                        src={listing.profiles.avatar_url}
                        alt={listing.profiles.display_name || ''}
                        width={44}
                        height={44}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <span>{getInitials(listing.profiles.display_name)}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-[#252A36] truncate">
                      {listing.profiles.display_name || 'Campus Student'}
                    </p>
                    {listing.profiles.campus && (
                      <p className="text-xs text-[#5E6472]">{listing.profiles.campus}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {listing.profiles.email_verified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3049C7] bg-[#3049C7]/10 px-2 py-0.5 rounded">
                          <ShieldCheck className="h-3 w-3" /> Email Verified
                        </span>
                      )}
                      {listing.profiles.phone_verified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          <CheckCircle2 className="h-3 w-3" /> Phone Verified
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-2 text-xs text-[#5E6472]">
                      {listing.profiles.avg_rating ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#252A36]">
                          <Star className="h-3.5 w-3.5 fill-[#F2C75C] text-[#F2C75C]" />
                          {listing.profiles.avg_rating} ({listing.profiles.review_count || 0})
                        </span>
                      ) : (
                        <span>New member</span>
                      )}
                      <span>·</span>
                      <span>{listing.profiles.completed_transactions_count || 0} completed</span>
                    </div>
                  </div>
                </div>
              </Card>
            )}

            {/* Report */}
            {user && !isOwner && (
              <div className="text-center pt-1">
                <Link
                  href={`/report?type=listing&id=${listing.id}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[#5E6472] hover:text-[#D94E34] transition-colors"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report this listing
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
