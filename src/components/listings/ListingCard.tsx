// src/components/listings/ListingCard.tsx
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Star, ShieldCheck, ImageOff } from 'lucide-react'
import { cn, formatPrice, CONDITION_LABELS } from '@/lib/utils'
import { TransactionTypeBadge } from '@/components/ui/Badge'
import type { Listing, ListingOffer } from '@/lib/types'
import WishlistButton from './WishlistButton'

interface ListingCardProps {
  listing: Listing
  className?: string
}

function getDisplayOffer(offers: ListingOffer[]): ListingOffer | null {
  if (!offers || offers.length === 0) return null
  return (
    offers.find((o) => o.type === 'RENT' && o.is_active) ||
    offers.find((o) => o.type === 'BUY' && o.is_active) ||
    offers.find((o) => o.type === 'BORROW' && o.is_active) ||
    null
  )
}

export default function ListingCard({ listing, className }: ListingCardProps) {
  const images = (listing.listing_images || [])
    .filter((m) => m.media_type !== 'video')
    .sort((a, b) => a.sort_order - b.sort_order)
  const primaryImage = images[0]?.image_url
  const offers = listing.listing_offers || []
  const activeOffers = offers.filter((o) => o.is_active)
  const displayOffer = getDisplayOffer(activeOffers)
  const isUnoptimized = Boolean(
    primaryImage &&
      (primaryImage.startsWith('data:') ||
        primaryImage.startsWith('/api/storage/file') ||
        primaryImage.endsWith('.svg'))
  )

  return (
    <article
      className={cn(
        'listing-card bg-white rounded-xl overflow-hidden border border-[#E5DDD0] group flex flex-col',
        className
      )}
    >
      <div className="relative aspect-[4/3] bg-[#EFE9DE] overflow-hidden">
        <Link href={`/listings/${listing.id}`} className="block w-full h-full">
          {primaryImage ? (
            <Image
              src={primaryImage}
              alt={listing.title}
              fill
              unoptimized={isUnoptimized}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#EFE9DE] text-[#8A8375]">
              <ImageOff className="h-7 w-7 mb-1.5 opacity-60" />
              <span className="text-[11px] font-medium">No photo uploaded</span>
            </div>
          )}
        </Link>

        {/* Clean transaction type labels */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1 max-w-[75%] pointer-events-none">
          {activeOffers.slice(0, 3).map((offer) => (
            <TransactionTypeBadge key={offer.id} type={offer.type} />
          ))}
        </div>

        {/* Subtle favorite button */}
        <div className="absolute top-2.5 right-2.5">
          <WishlistButton listingId={listing.id} />
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            {listing.categories?.name ? (
              <span className="text-[11px] font-medium text-[#3049C7] truncate">
                {listing.categories.name}
              </span>
            ) : (
              <span className="text-[11px] text-[#7A7E89]">Campus Supply</span>
            )}
            <span className="text-[11px] font-medium text-[#5E6472] bg-[#F7F1E7] px-1.5 py-0.5 rounded shrink-0">
              {CONDITION_LABELS[listing.condition]}
            </span>
          </div>

          <Link href={`/listings/${listing.id}`}>
            <h3 className="font-heading font-semibold text-sm text-[#252A36] line-clamp-2 leading-snug group-hover:text-[#3049C7] transition-colors">
              {listing.title}
            </h3>
          </Link>
        </div>

        <div>
          {/* Primary Price / Rate */}
          {displayOffer && (
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              {displayOffer.type === 'BORROW' ? (
                <span className="text-sm font-bold text-[#252A36]">Free to Borrow</span>
              ) : (
                <span className="text-sm font-bold text-[#252A36]">
                  {formatPrice(displayOffer.price, displayOffer.price_unit)}
                </span>
              )}
              {activeOffers.length > 1 && (
                <span className="text-[11px] text-[#7A7E89]">
                  +{activeOffers.length - 1} option{activeOffers.length > 2 ? 's' : ''}
                </span>
              )}
            </div>
          )}

          {/* Location & owner trust summary */}
          <div className="pt-2.5 border-t border-[#F0EAE0] flex items-center justify-between gap-2 text-xs text-[#5E6472]">
            <div className="flex items-center gap-1 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8A8E99]" />
              <span className="truncate">{listing.general_location}</span>
            </div>
            {listing.profiles?.display_name && (
              <Link
                href={`/profile/${listing.profiles.user_id}`}
                className="flex items-center gap-1 shrink-0 text-[#5E6472] hover:text-[#3049C7] transition-colors"
              >
                {listing.profiles.email_verified && (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3049C7]" />
                )}
                <span className="truncate max-w-[78px] font-medium">
                  {listing.profiles.display_name.split(' ')[0]}
                </span>
                {listing.profiles.avg_rating ? (
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-[#252A36] font-semibold">
                    <Star className="h-3 w-3 fill-[#F2C75C] text-[#F2C75C]" />
                    {listing.profiles.avg_rating}
                  </span>
                ) : null}
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
