// src/components/listings/ListingCard.tsx
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, User } from 'lucide-react'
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
  // Priority: RENT > BUY > BORROW or first active offer
  return (
    offers.find((o) => o.type === 'RENT' && o.is_active) ||
    offers.find((o) => o.type === 'BUY' && o.is_active) ||
    offers.find((o) => o.type === 'BORROW' && o.is_active) ||
    null
  )
}

export default function ListingCard({ listing, className }: ListingCardProps) {
  const primaryImage = listing.listing_images?.[0]?.image_url
  const offers = listing.listing_offers || []
  const activeOffers = offers.filter((o) => o.is_active)
  const displayOffer = getDisplayOffer(activeOffers)
  const isUnoptimized = Boolean(
    primaryImage && (primaryImage.startsWith('data:') || primaryImage.endsWith('.svg'))
  )

  return (
    <div className={cn('listing-card bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm group flex flex-col', className)}>
      <Link href={`/listings/${listing.id}`}>
        <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
          {primaryImage ? (
            <Image
              src={primaryImage}
              alt={listing.title}
              fill
              unoptimized={isUnoptimized}
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F7F1E7] to-gray-200">
              <span className="text-5xl opacity-30">📦</span>
            </div>
          )}

          {/* Type badges overlay */}
          <div className="absolute top-2 left-2 flex flex-wrap gap-1 max-w-[75%]">
            {activeOffers.slice(0, 2).map((offer) => (
              <TransactionTypeBadge key={offer.id} type={offer.type} />
            ))}
            {activeOffers.length > 2 && (
              <span className="text-xs bg-white/90 text-gray-700 px-1.5 py-0.5 rounded-full font-semibold">
                +{activeOffers.length - 2}
              </span>
            )}
          </div>

          {/* Demo / Sample indicator */}
          {listing.is_demo && (
            <span className="absolute bottom-2 left-2 text-[10px] font-semibold uppercase tracking-wide bg-[#252A36]/80 text-[#D8F36A] px-2 py-0.5 rounded-full backdrop-blur-sm">
              Sample
            </span>
          )}

          {/* Wishlist button */}
          <div className="absolute top-2 right-2">
            <WishlistButton listingId={listing.id} />
          </div>
        </div>
      </Link>

      <div className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            {listing.categories?.name && (
              <span className="text-[11px] font-medium text-[#3049C7] truncate">
                {listing.categories.name}
              </span>
            )}
            <span className="text-[11px] text-gray-400 shrink-0">
              {CONDITION_LABELS[listing.condition]}
            </span>
          </div>

          <Link href={`/listings/${listing.id}`}>
            <h3 className="font-heading font-semibold text-sm text-[#252A36] line-clamp-2 leading-snug hover:text-[#3049C7] transition-colors mb-1.5">
              {listing.title}
            </h3>
          </Link>
        </div>

        <div>
          {/* Price */}
          {displayOffer && (
            <div className="mt-1">
              {displayOffer.type === 'BORROW' ? (
                <span className="text-sm font-bold text-green-700">Free to Borrow</span>
              ) : (
                <span className="text-sm font-bold text-[#252A36]">
                  {formatPrice(displayOffer.price, displayOffer.price_unit)}
                </span>
              )}
              {activeOffers.length > 1 && (
                <span className="text-[11px] text-gray-400 ml-1.5">
                  +{activeOffers.length - 1} option{activeOffers.length > 2 ? 's' : ''}
                </span>
              )}
            </div>
          )}

          {/* Location & owner */}
          <div className="mt-2 pt-2 border-t border-gray-50 flex items-center justify-between gap-2 text-xs text-gray-500">
            <div className="flex items-center gap-1 min-w-0">
              <MapPin className="h-3 w-3 shrink-0 text-gray-400" />
              <span className="truncate">{listing.general_location}</span>
            </div>
            {listing.profiles?.display_name && (
              <div className="flex items-center gap-1 shrink-0 text-gray-400">
                <User className="h-3 w-3" />
                <span className="truncate max-w-[80px]">{listing.profiles.display_name}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
