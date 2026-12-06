// src/app/(main)/my-listings/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Plus, Edit, Eye, Package, ImageOff, Video } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevListings, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { Badge, TransactionTypeBadge } from '@/components/ui/Badge'
import { CONDITION_LABELS, LISTING_STATUS_LABELS, formatDate } from '@/lib/utils'
import type { Listing, ListingStatus } from '@/lib/types'
import MyListingActions from '@/components/listings/MyListingActions'

export const dynamic = 'force-dynamic'

export default async function MyListingsPage() {
  let listings: Listing[] = []

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/my-listings')

    const { data } = await supabase
      .from('listings')
      .select(`
        *,
        categories(id, name, slug),
        listing_images(image_url, media_type, sort_order),
        listing_offers(id, type, price, price_unit, is_active)
      `)
      .eq('owner_id', user.id)
      .neq('status', 'ARCHIVED')
      .order('created_at', { ascending: false })
    listings = (data as Listing[]) || []
  } else {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/my-listings')
    listings = getDevListings(devUser.id)
  }

  const statusColor: Record<ListingStatus, 'success' | 'default' | 'warning' | 'error'> = {
    PUBLISHED: 'success',
    DRAFT: 'default',
    PAUSED: 'warning',
    ARCHIVED: 'error',
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8 pb-5 border-b border-[#E5DDD0]">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">My Listings</h1>
          <p className="text-[#5E6472] text-sm mt-1">
            {listings.length} active or paused listing{listings.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link href="/listings/new">
          <Button size="sm">
            <Plus className="h-4 w-4" /> New Listing
          </Button>
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-dashed border-[#D8D0C2]">
          <Package className="h-10 w-10 mx-auto text-[#B5AEA0] mb-3" />
          <p className="font-heading font-semibold text-[#252A36] mb-1">No listings yet</p>
          <p className="text-sm text-[#5E6472] mb-6">
            Add photos, videos, condition details, and offers to list your first item.
          </p>
          <Link href="/listings/new">
            <Button>Create Your First Listing</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((listing: Listing) => {
            const media = (listing.listing_images || []).sort((a, b) => a.sort_order - b.sort_order)
            const primaryImage = media.find((m) => m.media_type !== 'video')
            const hasVideo = media.some((m) => m.media_type === 'video')
            const activeOffers = (listing.listing_offers || []).filter((o) => o.is_active)
            const isUnopt = Boolean(
              primaryImage?.image_url &&
                (primaryImage.image_url.startsWith('data:') ||
                  primaryImage.image_url.startsWith('/api/storage/file'))
            )

            return (
              <Card key={listing.id} padding="sm" className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#EFE9DE] border border-[#E5DDD0]">
                  {primaryImage ? (
                    <Image
                      src={primaryImage.image_url}
                      alt={listing.title}
                      fill
                      unoptimized={isUnopt}
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#8A8375]">
                      <ImageOff className="h-5 w-5" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <Badge variant={statusColor[listing.status]}>
                      {LISTING_STATUS_LABELS[listing.status]}
                    </Badge>
                    {activeOffers.map((o) => (
                      <TransactionTypeBadge key={o.id} type={o.type} />
                    ))}
                    <span className="text-[11px] text-[#5E6472] bg-[#F7F1E7] px-1.5 py-0.5 rounded">
                      {CONDITION_LABELS[listing.condition]}
                    </span>
                    {hasVideo && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#3049C7] font-medium">
                        <Video className="h-3 w-3" /> Video
                      </span>
                    )}
                  </div>
                  <Link href={`/listings/${listing.id}`} className="font-heading font-semibold text-sm text-[#252A36] hover:text-[#3049C7] truncate block">
                    {listing.title}
                  </Link>
                  <p className="text-xs text-[#7A7E89] mt-0.5">
                    {listing.general_location} · {media.length} media file{media.length === 1 ? '' : 's'} · Listed {formatDate(listing.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <Link href={`/listings/${listing.id}`} title="View listing">
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/listings/${listing.id}/edit`} title="Edit listing">
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                  </Link>
                  <MyListingActions listingId={listing.id} currentStatus={listing.status} />
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
