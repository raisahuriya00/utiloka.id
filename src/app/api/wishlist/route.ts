// src/app/api/wishlist/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevUser, getDevWishlist, toggleDevWishlist } from '@/lib/dev-store'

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
        profiles(user_id, display_name, avatar_url, email_verified, phone_verified, completed_transactions_count),
        categories(id, name, slug),
        listing_images(id, listing_id, image_url, media_type, sort_order),
        listing_offers(id, listing_id, type, price, price_unit, is_active)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data: data || [] })
}

export async function POST(request: NextRequest) {
  const { listing_id } = await request.json()
  if (!listing_id) return NextResponse.json({ error: 'listing_id required' }, { status: 400 })

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    toggleDevWishlist(devUser.id, listing_id, true)
    return NextResponse.json({ data: { user_id: devUser.id, listing_id } }, { status: 201 })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('wishlist')
    .upsert({ user_id: user.id, listing_id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}
