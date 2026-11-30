// src/app/(main)/wishlist/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Heart } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import ListingCard from '@/components/listings/ListingCard'
import Button from '@/components/ui/Button'
import type { Listing } from '@/lib/types'

export default async function WishlistPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirect=/wishlist')

  const { data: items } = await supabase
    .from('wishlist')
    .select(`
      *,
      listings(
        *,
        profiles(user_id, display_name, avatar_url, general_location),
        categories(id, name, slug),
        listing_images(id, listing_id, image_url, sort_order),
        listing_offers(id, listing_id, type, price, price_unit, is_active)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const listings = (items || [])
    .map((item: any) => item.listings)
    .filter((l: Listing | null) => l && l.status === 'PUBLISHED') as Listing[]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="font-heading font-bold text-2xl text-[#252A36] flex items-center gap-2">
          <Heart className="h-6 w-6 text-red-400 fill-red-400" /> Wishlist
        </h1>
        <p className="text-gray-500 text-sm mt-1">{listings.length} saved item{listings.length !== 1 ? 's' : ''}</p>
      </div>

      {listings.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
          <Heart className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="font-heading font-semibold text-gray-700 mb-2">Your wishlist is empty</p>
          <p className="text-sm text-gray-500 mb-6">Save listings you like by tapping the heart icon.</p>
          <Link href="/shop"><Button>Browse Listings</Button></Link>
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
