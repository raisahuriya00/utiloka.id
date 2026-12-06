// src/app/(main)/wishlist/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Heart } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getDevUser, getDevWishlist } from '@/lib/dev-store'
import ListingCard from '@/components/listings/ListingCard'
import Button from '@/components/ui/Button'
import type { Listing } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function WishlistPage() {
  let listings: Listing[] = []

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/wishlist')
    listings = getDevWishlist(devUser.id)
  } else {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/wishlist')

    const { data: items } = await supabase
      .from('wishlist')
      .select(`
        *,
        listings(
          *,
          categories(id, name, slug),
          listing_images(id, listing_id, image_url, media_type, sort_order),
          listing_offers(id, listing_id, type, price, price_unit, is_active)
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    const rawListings = (items || [])
      .map((item: any) => item.listings)
      .filter((l: Listing | null) => l && l.status === 'PUBLISHED') as Listing[]

    const profileMap = await hydrateProfilesMap(
      supabase,
      rawListings.map((l) => l.owner_id)
    )
    listings = rawListings.map((l) => ({ ...l, profiles: profileMap[l.owner_id] }))
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 pb-5 border-b border-[#E5DDD0] flex items-center justify-between">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36] flex items-center gap-2">
            <Heart className="h-5 w-5 text-[#F08062] fill-[#F08062]" /> Saved Items
          </h1>
          <p className="text-[#5E6472] text-sm mt-1">
            {listings.length} saved listing{listings.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link href="/shop">
          <Button variant="outline" size="sm">
            Browse Shop
          </Button>
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-dashed border-[#D8D0C2]">
          <Heart className="h-10 w-10 mx-auto text-[#B5AEA0] mb-3" />
          <p className="font-heading font-semibold text-[#252A36] mb-1">No saved items yet</p>
          <p className="text-sm text-[#5E6472] mb-6">
            Tap the heart icon on any listing to keep track of items you need.
          </p>
          <Link href="/shop">
            <Button>Browse Listings</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  )
}
