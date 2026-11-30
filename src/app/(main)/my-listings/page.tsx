// src/app/(main)/my-listings/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Plus, Edit, Eye, Package } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevListings, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LISTING_STATUS_LABELS, formatDate } from '@/lib/utils'
import type { Listing, ListingStatus } from '@/lib/types'
import MyListingActions from '@/components/listings/MyListingActions'

export const dynamic = 'force-dynamic'

export default async function MyListingsPage() {
  let listings: Listing[] = []

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/my-listings')

    const { data } = await supabase
      .from('listings')
      .select(`
        *,
        categories(id, name, slug),
        listing_images(image_url, sort_order),
        listing_offers(id, type, is_active)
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

  const statusColor: Record<ListingStatus, string> = {
    PUBLISHED: 'success',
    DRAFT: 'default',
    PAUSED: 'warning',
    ARCHIVED: 'error',
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">My Listings</h1>
          <p className="text-gray-500 text-sm mt-1">{listings.length} listing{listings.length !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/listings/new">
          <Button size="sm"><Plus className="h-4 w-4" /> New Listing</Button>
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
          <Package className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="font-heading font-semibold text-gray-700 mb-2">No listings yet</p>
          <p className="text-sm text-gray-500 mb-6">Share something useful with your campus community.</p>
          <Link href="/listings/new"><Button>Create Your First Listing</Button></Link>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((listing: Listing) => {
            const image = (listing.listing_images || []).sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
            const activeOffers = (listing.listing_offers || []).filter((o: any) => o.is_active)
            const isUnopt = Boolean(image?.image_url && (image.image_url.startsWith('data:') || image.image_url.endsWith('.svg')))
            return (
              <Card key={listing.id} padding="sm" className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-gray-100">
                  {image ? (
                    <Image src={image.image_url} alt={listing.title} fill unoptimized={isUnopt} className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl">📦</div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge variant={statusColor[listing.status as ListingStatus] as any}>
                      {LISTING_STATUS_LABELS[listing.status as ListingStatus]}
                    </Badge>
                    {activeOffers.map((o: any) => (
                      <Badge key={o.id} variant={o.type.toLowerCase() as any} size="sm">{o.type}</Badge>
                    ))}
                  </div>
                  <p className="font-semibold text-sm text-[#252A36] truncate">{listing.title}</p>
                  <p className="text-xs text-gray-400">{formatDate(listing.created_at)}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/listings/${listing.id}`} title="View listing">
                    <Button variant="ghost" size="sm"><Eye className="h-4 w-4" /></Button>
                  </Link>
                  <Link href={`/listings/${listing.id}/edit`} title="Edit listing">
                    <Button variant="ghost" size="sm"><Edit className="h-4 w-4" /></Button>
                  </Link>
                  <MyListingActions listingId={listing.id} currentStatus={listing.status as ListingStatus} />
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
