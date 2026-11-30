// src/app/api/listings/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { deleteDevListing, getDevListingById, getDevUser, updateDevListing } from '@/lib/dev-store'

async function getSupabase() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  if (!isSupabaseConfigured()) {
    const item = getDevListingById(id)
    if (!item) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
    return NextResponse.json({ data: item })
  }

  const supabase = await getSupabase()

  const { data, error } = await supabase
    .from('listings')
    .select(`
      *,
      profiles(user_id, display_name, avatar_url, bio, campus, general_location),
      categories(id, name, slug, icon),
      listing_images(id, listing_id, image_url, sort_order),
      listing_offers(id, listing_id, type, price, price_unit, deposit_amount, availability_note, terms, is_active)
    `)
    .eq('id', id)
    .single()

  if (error || !data) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
  return NextResponse.json({ data })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await request.json()

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const existing = getDevListingById(id)
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (existing.owner_id !== devUser.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const updated = updateDevListing(id, devUser.id, {
      title: body.title,
      description: body.description,
      condition: body.condition,
      general_location: body.general_location,
      status: body.status,
      category_slug: body.category_slug,
    })
    if (!updated) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    return NextResponse.json({ data: updated })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify ownership
  const { data: listing } = await supabase.from('listings').select('owner_id').eq('id', id).single()
  if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  const isAdmin = profile?.role === 'admin'

  if (listing.owner_id !== user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const allowed = ['title', 'description', 'category_id', 'condition', 'general_location', 'status']
  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) updates[key] = body[key]
  }

  const { data, error } = await supabase.from('listings').update(updates).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const ok = deleteDevListing(id, devUser.id)
    if (!ok) return NextResponse.json({ error: 'Forbidden or not found' }, { status: 403 })
    return NextResponse.json({ success: true })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: listing } = await supabase.from('listings').select('owner_id').eq('id', id).single()
  if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  if (listing.owner_id !== user.id && profile?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { error } = await supabase.from('listings').update({ status: 'ARCHIVED' }).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
