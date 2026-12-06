// src/app/api/wishlist/[listingId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { isValidUuid } from '@/lib/supabase/queries'
import { getDevUser, isDevWishlisted, toggleDevWishlist } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ listingId: string }> }
) {
  const { listingId } = await params
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ saved: false, authenticated: false })
    return NextResponse.json({ saved: isDevWishlisted(devUser.id, listingId), authenticated: true })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ saved: false, authenticated: false })

  if (!isValidUuid(listingId)) {
    return NextResponse.json({ saved: false, authenticated: true })
  }

  const { data } = await supabase
    .from('wishlist')
    .select('listing_id')
    .eq('user_id', user.id)
    .eq('listing_id', listingId)
    .maybeSingle()

  return NextResponse.json({ saved: Boolean(data), authenticated: true })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ listingId: string }> }
) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'WISHLIST_REMOVE', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  const { listingId } = await params

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    toggleDevWishlist(devUser.id, listingId, false)
    return NextResponse.json({ success: true })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!isValidUuid(listingId)) {
    return NextResponse.json({ success: true })
  }

  const { error } = await supabase
    .from('wishlist')
    .delete()
    .eq('user_id', user.id)
    .eq('listing_id', listingId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
