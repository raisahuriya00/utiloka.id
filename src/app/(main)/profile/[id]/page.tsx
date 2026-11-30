// src/app/(main)/profile/[id]/page.tsx
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, BookOpen, Star, Package } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSampleProfileById, SAMPLE_LISTINGS } from '@/lib/sample-listings'
import { getDevListings, getDevUser, devUserToProfile } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import ListingCard from '@/components/listings/ListingCard'
import { formatDate } from '@/lib/utils'
import type { Listing, Profile } from '@/lib/types'

interface Props { params: Promise<{ id: string }> }

export default async function PublicProfilePage({ params }: Props) {
  const { id } = await params
  let profile: Profile | null = null
  let listings: Listing[] = []
  let reviews: any[] = []

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: p } = await supabase.from('profiles').select('*').eq('user_id', id).single()
    profile = (p as Profile) || null

    if (profile) {
      const { data: l } = await supabase
        .from('listings')
        .select(`
          *,
          profiles(user_id, display_name, avatar_url),
          categories(id, name, slug),
          listing_images(id, listing_id, image_url, sort_order),
          listing_offers(id, listing_id, type, price, price_unit, is_active)
        `)
        .eq('owner_id', id)
        .eq('status', 'PUBLISHED')
        .order('created_at', { ascending: false })
      listings = (l as Listing[]) || []

      const { data: r } = await supabase
        .from('reviews')
        .select('*, reviewer:profiles!reviews_reviewer_id_fkey(user_id, display_name, avatar_url)')
        .eq('reviewee_id', id)
        .order('created_at', { ascending: false })
      reviews = r || []
    }
  } else {
    const sampleProfile = getSampleProfileById(id)
    if (sampleProfile) {
      profile = sampleProfile
      listings = SAMPLE_LISTINGS.filter((l) => l.owner_id === id && l.status === 'PUBLISHED')
    } else {
      const devUser = await getDevUser()
      if (devUser && devUser.id === id) {
        profile = devUserToProfile(devUser)
        listings = getDevListings(id).filter((l) => l.status === 'PUBLISHED')
      }
    }
  }

  if (!profile) notFound()

  const avgRating = reviews && reviews.length > 0
    ? (reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Profile header */}
      <Card className="mb-8">
        <div className="flex items-start gap-6">
          {profile.avatar_url ? (
            <Image src={profile.avatar_url} alt={profile.display_name || ''} width={80} height={80} className="rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-20 h-20 bg-[#D8F36A] rounded-full flex items-center justify-center text-2xl font-bold text-[#252A36] shrink-0">
              {profile.display_name?.[0]?.toUpperCase() || '?'}
            </div>
          )}
          <div className="flex-1">
            <h1 className="font-heading font-bold text-2xl text-[#252A36]">{profile.display_name || 'Anonymous'}</h1>
            {profile.campus && (
              <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                <BookOpen className="h-4 w-4" /> {profile.campus}
              </div>
            )}
            {profile.general_location && (
              <div className="flex items-center gap-1 text-sm text-gray-400 mt-0.5">
                <MapPin className="h-4 w-4" /> {profile.general_location}
              </div>
            )}
            <div className="flex items-center gap-4 mt-3">
              {avgRating && (
                <div className="flex items-center gap-1 text-sm font-semibold">
                  <Star className="h-4 w-4 fill-[#F2C75C] text-[#F2C75C]" />
                  {avgRating} ({reviews?.length} reviews)
                </div>
              )}
              <span className="text-sm text-gray-400">Member since {formatDate(profile.created_at)}</span>
            </div>
            {profile.bio && <p className="text-sm text-gray-600 mt-3 leading-relaxed">{profile.bio}</p>}
          </div>
        </div>
      </Card>

      {/* Listings */}
      <section className="mb-8">
        <h2 className="font-heading font-bold text-lg text-[#252A36] mb-4 flex items-center gap-2">
          <Package className="h-5 w-5" /> Listings ({listings?.length || 0})
        </h2>
        {!listings || listings.length === 0 ? (
          <p className="text-gray-500 text-sm">No active listings.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {listings.map((l: Listing) => <ListingCard key={l.id} listing={l} />)}
          </div>
        )}
      </section>

      {/* Reviews */}
      <section>
        <h2 className="font-heading font-bold text-lg text-[#252A36] mb-4 flex items-center gap-2">
          <Star className="h-5 w-5" /> Reviews ({reviews?.length || 0})
        </h2>
        {!reviews || reviews.length === 0 ? (
          <p className="text-gray-500 text-sm">No reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r: any) => (
              <Card key={r.id} padding="sm">
                <div className="flex items-center gap-3 mb-2">
                  {r.reviewer?.avatar_url ? (
                    <Image src={r.reviewer.avatar_url} alt="" width={32} height={32} className="rounded-full object-cover" />
                  ) : (
                    <div className="w-8 h-8 bg-[#D8F36A] rounded-full flex items-center justify-center text-xs font-bold text-[#252A36]">
                      {r.reviewer?.display_name?.[0]?.toUpperCase() || '?'}
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-sm text-[#252A36]">{r.reviewer?.display_name}</p>
                    <div className="flex">
                      {[1,2,3,4,5].map((s) => (
                        <Star key={s} className={`h-3 w-3 ${r.rating >= s ? 'fill-[#F2C75C] text-[#F2C75C]' : 'text-gray-300'}`} />
                      ))}
                    </div>
                  </div>
                  <span className="ml-auto text-xs text-gray-400">{formatDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="text-sm text-gray-600 leading-relaxed">{r.comment}</p>}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
