// src/app/admin/listings/page.tsx
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevAdminStats } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Package } from 'lucide-react'
import { formatDate, LISTING_STATUS_LABELS } from '@/lib/utils'
import Image from 'next/image'
import Link from 'next/link'
import AdminListingActions from '@/components/admin/AdminListingActions'
import type { ListingStatus } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function AdminListingsPage() {
  let listings: any[] = []

  if (!isSupabaseConfigured()) {
    listings = getDevAdminStats().listings.filter((l) => l.status !== 'ARCHIVED')
  } else {
    const supabase = await createClient()
    const { data } = await supabase
      .from('listings')
      .select(`
        id, title, status, condition, general_location, created_at,
        profiles(user_id, display_name),
        listing_images(image_url, media_type, sort_order)
      `)
      .neq('status', 'ARCHIVED')
      .order('created_at', { ascending: false })
    listings = data || []
  }

  const statusBadge: Record<ListingStatus, 'success' | 'default' | 'warning' | 'error'> = {
    PUBLISHED: 'success',
    DRAFT: 'default',
    PAUSED: 'warning',
    ARCHIVED: 'error',
  }

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8 flex items-center gap-2">
        <Package className="h-5 w-5 text-[#3049C7]" /> Listings ({listings.length})
      </h1>

      <div className="space-y-2.5">
        {listings.map((listing: any) => {
          const image = (listing.listing_images || [])
            .filter((m: any) => m.media_type !== 'video')
            .sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
          const unopt = Boolean(
            image?.image_url && (image.image_url.startsWith('data:') || image.image_url.startsWith('/api/storage/file'))
          )
          return (
            <Card key={listing.id} padding="sm" className="flex items-center gap-4">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-[#EFE9DE] border border-[#E5DDD0]">
                {image ? (
                  <Image src={image.image_url} alt={listing.title} fill unoptimized={unopt} className="object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-[#7A7E89]">No img</div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <Link href={`/listings/${listing.id}`} className="font-semibold text-sm text-[#252A36] hover:text-[#3049C7] truncate block">
                  {listing.title}
                </Link>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={statusBadge[listing.status as ListingStatus]}>
                    {LISTING_STATUS_LABELS[listing.status as ListingStatus]}
                  </Badge>
                  <span className="text-xs text-[#5E6472]">{listing.profiles?.display_name}</span>
                  <span className="text-xs text-[#7A7E89]">{formatDate(listing.created_at)}</span>
                </div>
              </div>
              <AdminListingActions listingId={listing.id} currentStatus={listing.status} />
            </Card>
          )
        })}
      </div>
    </div>
  )
}
