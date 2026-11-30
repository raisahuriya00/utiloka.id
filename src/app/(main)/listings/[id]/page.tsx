// src/app/(main)/listings/[id]/page.tsx
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Tag, Package, User, ArrowLeft, Flag } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevListingById, getDevUser } from '@/lib/dev-store'
import { Badge, TransactionTypeBadge } from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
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
      .select(
        `
        *,
        profiles ( user_id, display_name, avatar_url, campus, bio ),
        categories ( id, name, slug, icon ),
        listing_images ( id, image_url, sort_order ),
        listing_offers ( * )
      `
      )
      .eq('id', id)
      .single()

    if (data) {
      listing = data as Listing
    }
  } else {
    const devUser = await getDevUser()
    currentUserId = devUser?.id || null
  }

  if (!listing) {
    listing = getDevListingById(id) || null
  }

  const isOwner = Boolean(currentUserId && listing && currentUserId === listing.owner_id)

  if (!listing || (listing.status !== 'PUBLISHED' && !isOwner)) {
    notFound()
  }

  const images = (listing.listing_images || []).sort(
    (a: { sort_order: number }, b: { sort_order: number }) =>
      a.sort_order - b.sort_order
  )
  const activeOffers = (listing.listing_offers || []).filter(
    (o: ListingOffer) => o.is_active
  )
  const user = currentUserId ? { id: currentUserId } : null

  const conditionColors: Record<string, string> = {
    NEW: 'bg-green-100 text-green-800',
    LIKE_NEW: 'bg-teal-100 text-teal-800',
    GOOD: 'bg-blue-100 text-blue-800',
    FAIR: 'bg-yellow-100 text-yellow-800',
  }

  return (
    <div className="min-h-screen bg-[#F7F1E7]">
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Back link */}
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#3049C7] mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to listings
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT: Images + Description */}
          <div className="lg:col-span-2 space-y-4">
            {/* Primary Image */}
            <div className="relative aspect-[4/3] bg-gray-100 rounded-2xl overflow-hidden shadow-sm">
              {images.length > 0 ? (
                <Image
                  src={images[0].image_url}
                  alt={listing.title}
                  fill
                  unoptimized={images[0].image_url.startsWith('data:') || images[0].image_url.endsWith('.svg')}
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  priority
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F7F1E7] to-gray-200">
                  <span className="text-7xl opacity-30">📦</span>
                </div>
              )}
            </div>

            {/* Thumbnail gallery */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.slice(1).map((img: { id: string; image_url: string }) => (
                  <div
                    key={img.id}
                    className="relative w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden border-2 border-gray-200"
                  >
                    <Image
                      src={img.image_url}
                      alt={listing.title}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Description */}
            <Card>
              <h2 className="font-heading font-semibold text-[#252A36] mb-3">
                Description
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                {listing.description}
              </p>
            </Card>
          </div>

          {/* RIGHT: Info + Offers + Owner */}
          <div className="space-y-4">
            {/* Title & Meta */}
            <Card>
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge
                  className={conditionColors[listing.condition] || ''}
                >
                  {CONDITION_LABELS[listing.condition as keyof typeof CONDITION_LABELS]}
                </Badge>
                {listing.categories && (
                  <Badge variant="outline">
                    {listing.categories.icon} {listing.categories.name}
                  </Badge>
                )}
                {listing.is_demo && (
                  <Badge className="bg-[#252A36] text-[#D8F36A]">
                    Sample Listing
                  </Badge>
                )}
              </div>

              <h1 className="font-heading text-xl font-bold text-[#252A36] mb-2">
                {listing.title}
              </h1>

              <div className="flex items-center gap-1.5 text-sm text-gray-500">
                <MapPin className="h-4 w-4 flex-shrink-0" />
                <span>{listing.general_location}</span>
              </div>

              <div className="flex items-center gap-1.5 text-sm text-gray-400 mt-1">
                <Tag className="h-3.5 w-3.5" />
                <span>Listed {formatDate(listing.created_at)}</span>
              </div>
            </Card>

            {/* Offers */}
            <Card>
              <h2 className="font-heading font-semibold text-[#252A36] mb-3">
                Available Offers
              </h2>

              {activeOffers.length === 0 ? (
                <p className="text-sm text-gray-400">No active offers.</p>
              ) : (
                <div className="space-y-3">
                  {activeOffers.map((offer: ListingOffer) => (
                    <div
                      key={offer.id}
                      className="border border-gray-100 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <TransactionTypeBadge type={offer.type} />
                        {offer.type !== 'BORROW' && offer.price !== null ? (
                          <span className="font-bold text-[#252A36] text-sm">
                            {formatPrice(offer.price, offer.price_unit)}
                          </span>
                        ) : offer.type === 'BORROW' ? (
                          <span className="font-bold text-green-700 text-sm">
                            Free
                          </span>
                        ) : null}
                      </div>

                      {offer.deposit_amount !== null &&
                        offer.deposit_amount > 0 && (
                          <p className="text-xs text-gray-500">
                            Deposit:{' '}
                            <span className="font-medium text-[#252A36]">
                              {formatPrice(offer.deposit_amount)}
                            </span>
                          </p>
                        )}
                      {offer.availability_note && (
                        <p className="text-xs text-gray-500">
                          Availability: {offer.availability_note}
                        </p>
                      )}
                      {offer.terms && (
                        <p className="text-xs text-gray-400 italic">
                          {offer.terms}
                        </p>
                      )}

                      {/* Request button per offer */}
                      {user && !isOwner && (
                        <Link
                          href={`/listings/${listing.id}/request?offerId=${offer.id}&type=${offer.type}`}
                        >
                          <Button size="sm" className="w-full mt-1">
                            Request {offer.type === 'BORROW' ? 'to Borrow' : offer.type === 'RENT' ? 'to Rent' : 'to Buy'}
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!user && (
                <div className="mt-3 text-center">
                  <p className="text-xs text-gray-500 mb-2">
                    Sign in to request this item
                  </p>
                  <Link href="/login">
                    <Button variant="outline" size="sm" className="w-full">
                      Sign In
                    </Button>
                  </Link>
                </div>
              )}

              {isOwner && (
                <div className="mt-3">
                  <Link href={`/listings/${listing.id}/edit`}>
                    <Button variant="outline" size="sm" className="w-full">
                      Edit Listing
                    </Button>
                  </Link>
                </div>
              )}
            </Card>

            {/* Owner Card */}
            {listing.profiles && (
              <Card>
                <h2 className="font-heading font-semibold text-[#252A36] mb-3 flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Owner
                </h2>
                <Link
                  href={`/profile/${listing.profiles.user_id}`}
                  className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                >
                  <div className="w-12 h-12 rounded-full bg-[#3049C7] flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0">
                    {listing.profiles.avatar_url ? (
                      <Image
                        src={listing.profiles.avatar_url}
                        alt={listing.profiles.display_name || ''}
                        width={48}
                        height={48}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <span>
                        {getInitials(listing.profiles.display_name)}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-[#252A36] text-sm">
                      {listing.profiles.display_name || 'Anonymous'}
                    </p>
                    {listing.profiles.campus && (
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Package className="h-3 w-3" />
                        {listing.profiles.campus}
                      </p>
                    )}
                  </div>
                </Link>
              </Card>
            )}

            {/* Report */}
            {user && !isOwner && (
              <div className="text-center">
                <Link
                  href={`/report?type=listing&id=${listing.id}`}
                  className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Flag className="h-3 w-3" />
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
