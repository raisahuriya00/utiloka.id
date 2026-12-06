// src/app/api/wishlist/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { ensureUserProfile, hydrateProfilesMap, isValidUuid } from '@/lib/supabase/queries'
import { getDevUser, getDevWishlist, toggleDevWishlist } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'
import type { Listing } from '@/lib/types'

export async function GET(_request: NextRequest) {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const listings = getDevWishlist(devUser.id)
    return NextResponse.json({ data: listings.map((l) => ({ listing_id: l.id, listings: l })) })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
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

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const items = data || []
  const ownerIds = items.map((i: any) => i.listings?.owner_id).filter(Boolean)
  const profileMap = await hydrateProfilesMap(supabase, ownerIds)
  const hydrated = items.map((i: any) =>
    i.listings
      ? {
          ...i,
          listings: {
            ...(i.listings as Listing),
            profiles: profileMap[i.listings.owner_id],
          },
        }
      : i
  )

  return NextResponse.json({ data: hydrated })
}

export async function POST(request: NextRequest) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'WISHLIST_ADD', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  const { listing_id } = await request.json()
  if (!listing_id) return NextResponse.json({ error: 'listing_id required' }, { status: 400 })

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
    toggleDevWishlist(devUser.id, listing_id, true)
    logSubmissionDiag({ feature: 'WISHLIST_ADD', userId: devUser.id, result: 'ok', recordId: listing_id })
    return NextResponse.json({ data: { user_id: devUser.id, listing_id } }, { status: 201 })
  }

  if (!isValidUuid(listing_id)) {
    return NextResponse.json(
      { error: 'Demo preview items cannot be saved to your Supabase wishlist. Save a published listing instead.' },
      { status: 400 }
    )
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })

  await ensureUserProfile(supabase, user)

  const { data: listing } = await supabase
    .from('listings')
    .select('id')
    .eq('id', listing_id)
    .maybeSingle()
  if (!listing) {
    return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
  }

  const { data, error } = await supabase
    .from('wishlist')
    .upsert({ user_id: user.id, listing_id }, { onConflict: 'user_id,listing_id' })
    .select()
    .single()

  if (error) {
    logSubmissionDiag({ feature: 'WISHLIST_ADD', userId: user.id, result: 'error', recordId: listing_id, error })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  logSubmissionDiag({ feature: 'WISHLIST_ADD', userId: user.id, result: 'ok', recordId: listing_id })
  return NextResponse.json({ data }, { status: 201 })
}
