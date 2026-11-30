// src/app/admin/listings/page.tsx
import { createClient } from '@/lib/supabase/server'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Package } from 'lucide-react'
import { formatDate, LISTING_STATUS_LABELS } from '@/lib/utils'
import Image from 'next/image'
import Link from 'next/link'
import AdminListingActions from '@/components/admin/AdminListingActions'
import type { ListingStatus } from '@/lib/types'

export default async function AdminListingsPage() {
  const supabase = await createClient()
  const { data: listings } = await supabase
    .from('listings')
    .select(`
      id, title, status, condition, general_location, created_at,
      profiles(user_id, display_name),
      listing_images(image_url, sort_order)
    `)
    .neq('status', 'ARCHIVED')
    .order('created_at', { ascending: false })

  const statusBadge: Record<ListingStatus, any> = {
    PUBLISHED: 'success',
    DRAFT: 'default',
    PAUSED: 'warning',
    ARCHIVED: 'error',
  }

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8 flex items-center gap-2">
        <Package className="h-6 w-6" /> Listings
      </h1>

      <div className="space-y-2">
        {(listings || []).map((listing: any) => {
          const image = (listing.listing_images || []).sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
          return (
            <Card key={listing.id} padding="sm" className="flex items-center gap-4">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-gray-100">
                {image ? (
                  <Image src={image.image_url} alt={listing.title} fill className="object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xl">📦</div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <Link href={`/listings/${listing.id}`} className="font-semibold text-sm text-[#252A36] hover:text-[#3049C7] truncate block">{listing.title}</Link>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={statusBadge[listing.status as ListingStatus]}>{LISTING_STATUS_LABELS[listing.status as ListingStatus]}</Badge>
                  <span className="text-xs text-gray-400">{listing.profiles?.display_name}</span>
                  <span className="text-xs text-gray-400">{formatDate(listing.created_at)}</span>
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
