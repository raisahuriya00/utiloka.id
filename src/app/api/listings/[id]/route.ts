// src/app/api/listings/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { hydrateProfilesMap, isValidUuid } from '@/lib/supabase/queries'
import { deleteDevListing, getDevListingById, getDevUser, updateDevListing } from '@/lib/dev-store'
import type { Listing } from '@/lib/types'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  if (!isSupabaseConfigured()) {
    const item = getDevListingById(id)
    if (!item) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
    return NextResponse.json({ data: item })
  }

  if (!isValidUuid(id)) {
    const demoItem = getDevListingById(id)
    if (!demoItem) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })
    return NextResponse.json({ data: demoItem })
  }

  const supabase = await createRouteSupabase()
  const { data, error } = await supabase
    .from('listings')
    .select(`
      *,
      categories(id, name, slug, icon),
      listing_images(id, listing_id, image_url, media_type, sort_order),
      listing_offers(id, listing_id, type, price, price_unit, deposit_amount, availability_note, terms, is_active)
    `)
    .eq('id', id)
    .single()

  if (error || !data) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })

  const listing = data as Listing
  const profileMap = await hydrateProfilesMap(supabase, [listing.owner_id])
  listing.profiles = profileMap[listing.owner_id]

  return NextResponse.json({ data: listing })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await request.json()

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const existing = getDevListingById(id)
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (existing.owner_id !== devUser.id && devUser.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const updated = updateDevListing(id, existing.owner_id, {
      title: body.title,
      description: body.description,
      condition: body.condition,
      damage_notes: body.damage_notes,
      included_accessories: body.included_accessories,
      general_location: body.general_location,
      status: body.status,
      category_slug: body.category_slug,
      media: body.media,
      offers: body.offers,
    })
    if (!updated) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    return NextResponse.json({ data: updated })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: listing } = await supabase.from('listings').select('owner_id').eq('id', id).single()
  if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  const isAdmin = profile?.role === 'admin'

  if (listing.owner_id !== user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const allowed = ['title', 'description', 'category_id', 'condition', 'damage_notes', 'included_accessories', 'general_location', 'status']
  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) updates[key] = body[key]
  }
  if (!updates.category_id && body.category_slug) {
    const { data: cat } = await supabase.from('categories').select('id').eq('slug', body.category_slug).maybeSingle()
    if (cat?.id) updates.category_id = cat.id
  }

  const { data, error } = await supabase.from('listings').update(updates).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (Array.isArray(body.media)) {
    await supabase.from('listing_images').delete().eq('listing_id', id)
    if (body.media.length > 0) {
      await supabase.from('listing_images').insert(
        body.media.map((m: { url: string; media_type?: 'image' | 'video' }, idx: number) => ({
          listing_id: id,
          image_url: m.url,
          media_type: m.media_type === 'video' ? 'video' : 'image',
          sort_order: idx,
        }))
      )
    }
  }

  if (Array.isArray(body.offers) && body.offers.length > 0) {
    await supabase.from('listing_offers').update({ is_active: false }).eq('listing_id', id)
    await supabase.from('listing_offers').insert(
      body.offers.map((o: any) => ({
        listing_id: id,
        type: o.type,
        price: o.price || null,
        price_unit: o.price_unit || null,
        deposit_amount: o.deposit_amount || null,
        availability_note: o.availability_note || null,
        terms: o.terms || null,
        is_active: true,
      }))
    )
  }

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

  const supabase = await createRouteSupabase()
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
