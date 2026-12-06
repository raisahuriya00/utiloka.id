// src/app/(main)/profile/[id]/page.tsx
import { notFound } from 'next/navigation'
import Image from 'next/image'
import { MapPin, BookOpen, Star, Package, ShieldCheck, CheckCircle2, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { SAMPLE_LISTINGS } from '@/lib/sample-listings'
import { getDevListings, getDevProfileWithTrust, getDevReviewsForUser, getDevUser, devUserToProfile } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import ListingCard from '@/components/listings/ListingCard'
import { formatDate } from '@/lib/utils'
import type { Listing, Profile, Review } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PublicProfilePage({ params }: Props) {
  const { id } = await params
  let profile: Profile | null = null
  let listings: Listing[] = []
  let reviews: Review[] = []

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: p } = await supabase.from('profiles').select('*').eq('user_id', id).single()
    profile = (p as Profile) || null

    if (profile) {
      const [{ data: l }, { data: r }, { count: completedCount }] = await Promise.all([
        supabase
          .from('listings')
          .select(`
            *,
            profiles(user_id, display_name, avatar_url, email_verified, phone_verified),
            categories(id, name, slug),
            listing_images(id, listing_id, image_url, media_type, sort_order),
            listing_offers(id, listing_id, type, price, price_unit, is_active)
          `)
          .eq('owner_id', id)
          .eq('status', 'PUBLISHED')
          .order('created_at', { ascending: false }),
        supabase
          .from('reviews')
          .select('*, reviewer:profiles!reviews_reviewer_id_fkey(user_id, display_name, avatar_url)')
          .eq('reviewee_id', id)
          .order('created_at', { ascending: false }),
        supabase
          .from('transactions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'COMPLETED')
          .or(`owner_id.eq.${id},requester_id.eq.${id}`),
      ])

      listings = (l as Listing[]) || []
      reviews = (r as Review[]) || []
      if (completedCount !== null) {
        profile.completed_transactions_count = completedCount
      }
    }
  } else {
    const trustProfile = getDevProfileWithTrust(id)
    if (trustProfile) {
      profile = trustProfile
      const sampleOwned = SAMPLE_LISTINGS.filter((l) => l.owner_id === id && l.status === 'PUBLISHED')
      const userOwned = getDevListings(id).filter((l) => l.status === 'PUBLISHED')
      listings = [...userOwned, ...sampleOwned]
      reviews = getDevReviewsForUser(id)
    } else {
      const devUser = await getDevUser()
      if (devUser && devUser.id === id) {
        profile = devUserToProfile(devUser)
        listings = getDevListings(id).filter((l) => l.status === 'PUBLISHED')
        reviews = getDevReviewsForUser(id)
      }
    }
  }

  if (!profile) notFound()

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : profile.avg_rating
        ? profile.avg_rating.toFixed(1)
        : null

  const reviewCount = reviews.length || profile.review_count || 0
  const completedTx = profile.completed_transactions_count || 0

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Trust Profile Header */}
      <Card>
        <div className="flex flex-col sm:flex-row items-start gap-6">
          {profile.avatar_url ? (
            <Image
              src={profile.avatar_url}
              alt={profile.display_name || ''}
              width={80}
              height={80}
              unoptimized={profile.avatar_url.startsWith('/api/storage/file') || profile.avatar_url.startsWith('data:')}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[#E5DDD0]"
            />
          ) : (
            <div className="w-20 h-20 bg-[#D8F36A] rounded-xl flex items-center justify-center text-2xl font-bold text-[#252A36] shrink-0">
              {profile.display_name?.[0]?.toUpperCase() || '?'}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h1 className="font-heading font-bold text-2xl text-[#252A36]">
              {profile.display_name || 'Campus Student'}
            </h1>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5E6472] mt-1.5">
              {profile.campus && (
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-[#3049C7]" /> {profile.campus}
                </span>
              )}
              {profile.general_location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#7A7E89]" /> {profile.general_location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#7A7E89]" /> Member since {formatDate(profile.created_at)}
              </span>
            </div>

            {/* Verification & Trust Metrics */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded ${
                  profile.email_verified ? 'bg-[#3049C7]/10 text-[#3049C7]' : 'bg-gray-100 text-gray-500'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.email_verified ? 'Email Verified' : 'Email Unverified'}
              </span>

              {profile.phone_verified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Phone Verified
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#F7F1E7] text-[#252A36]">
                {completedTx} Completed Transaction{completedTx === 1 ? '' : 's'}
              </span>

              {avgRating && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#F2C75C]/25 text-[#252A36]">
                  <Star className="h-3.5 w-3.5 fill-[#F2C75C] text-[#F2C75C]" />
                  {avgRating} ({reviewCount} review{reviewCount === 1 ? '' : 's'})
                </span>
              )}
            </div>

            {profile.bio && (
              <p className="text-sm text-[#4B505C] mt-3 leading-relaxed">{profile.bio}</p>
            )}
          </div>
        </div>
      </Card>

      {/* Active Listings */}
      <section>
        <h2 className="font-heading font-bold text-lg text-[#252A36] mb-4 flex items-center gap-2">
          <Package className="h-5 w-5 text-[#3049C7]" /> Active Listings ({listings.length})
        </h2>
        {listings.length === 0 ? (
          <p className="text-[#5E6472] text-sm">No active listings right now.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </section>

      {/* Verified Reviews */}
      <section>
        <h2 className="font-heading font-bold text-lg text-[#252A36] mb-4 flex items-center gap-2">
          <Star className="h-5 w-5 text-[#F2C75C]" /> Transaction Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <Card padding="sm" className="border-dashed">
            <p className="text-[#5E6472] text-xs">
              {reviewCount > 0
                ? `${reviewCount} verified community review(s) recorded across completed campus transactions.`
                : 'No written reviews yet.'}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <Card key={r.id} padding="sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 bg-[#D8F36A] rounded-lg flex items-center justify-center text-xs font-bold text-[#252A36]">
                    {r.reviewer?.display_name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-[#252A36]">
                      {r.reviewer?.display_name || 'Student'}
                    </p>
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3 w-3 ${r.rating >= s ? 'fill-[#F2C75C] text-[#F2C75C]' : 'text-gray-300'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <span className="ml-auto text-xs text-[#7A7E89]">{formatDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="text-sm text-[#4B505C] leading-relaxed">{r.comment}</p>}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
