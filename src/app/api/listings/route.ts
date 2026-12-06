// src/app/api/listings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { ensureUserProfile, hydrateProfilesMap } from '@/lib/supabase/queries'
import { createDevListing, getAllCatalogListings, getDevUser } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'
import type { Listing } from '@/lib/types'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const search = searchParams.get('search')
  const category = searchParams.get('category')
  const type = searchParams.get('type')
  const condition = searchParams.get('condition')
  const page = parseInt(searchParams.get('page') || '1')
  const pageSize = parseInt(searchParams.get('pageSize') || '24')

  if (!isSupabaseConfigured()) {
    let items = getAllCatalogListings()
    if (search) {
      const q = search.toLowerCase()
      items = items.filter((l) => l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q))
    }
    if (category) items = items.filter((l) => l.categories?.slug === category)
    if (condition) items = items.filter((l) => l.condition === condition)
    if (type) items = items.filter((l) => l.listing_offers?.some((o) => o.type === type && o.is_active))
    const total = items.length
    const paged = items.slice((page - 1) * pageSize, page * pageSize)
    return NextResponse.json({ data: paged, total, page, pageSize })
  }

  const supabase = await createRouteSupabase()
  let query = supabase
    .from('listings')
    .select(
      `
      *,
      categories(id, name, slug),
      listing_images(id, listing_id, image_url, media_type, sort_order),
      listing_offers(id, listing_id, type, price, price_unit, deposit_amount, availability_note, terms, is_active)
    `,
      { count: 'exact' }
    )
    .eq('status', 'PUBLISHED')
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`)
  if (condition) query = query.eq('condition', condition)

  const { data, count, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let rows = (data as Listing[]) || []
  if (category) {
    rows = rows.filter((l) => l.categories?.slug === category)
  }
  if (type) {
    rows = rows.filter((l) => l.listing_offers?.some((o) => o.type === type && o.is_active))
  }

  const profileMap = await hydrateProfilesMap(
    supabase,
    rows.map((l) => l.owner_id)
  )
  rows = rows.map((l) => ({ ...l, profiles: profileMap[l.owner_id] }))

  return NextResponse.json({ data: rows, total: count || rows.length, page, pageSize })
}

export async function POST(request: NextRequest) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'START_LISTING', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  const body = await request.json()
  const {
    title,
    description,
    category_id,
    category_slug,
    condition,
    damage_notes,
    included_accessories,
    general_location,
    offers,
    imageUrls,
    media,
  } = body

  if (!title || !description || !condition || !general_location) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }
  if (!offers || offers.length === 0) {
    return NextResponse.json({ error: 'At least one offer is required' }, { status: 400 })
  }

  for (const offer of offers) {
    if (!['BORROW', 'RENT', 'BUY'].includes(offer.type)) {
      return NextResponse.json({ error: `Invalid offer type: ${offer.type}` }, { status: 400 })
    }
    if (offer.type === 'RENT' && (!offer.price || !offer.price_unit)) {
      return NextResponse.json({ error: 'Rent offers require price and price_unit' }, { status: 400 })
    }
    if (offer.type === 'BUY' && !offer.price) {
      return NextResponse.json({ error: 'Buy offers require a price' }, { status: 400 })
    }
  }

  const normalizedMedia: Array<{ url: string; media_type: 'image' | 'video' }> =
    Array.isArray(media) && media.length > 0
      ? media.map((m: { url: string; media_type?: 'image' | 'video' }) => ({
          url: m.url,
          media_type: m.media_type === 'video' ? 'video' : 'image',
        }))
      : Array.isArray(imageUrls)
        ? imageUrls.map((url: string) => ({ url, media_type: 'image' as const }))
        : []

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
    }
    const listing = createDevListing(devUser, {
      title,
      description,
      category_slug,
      condition,
      damage_notes: damage_notes || null,
      included_accessories: included_accessories || null,
      general_location,
      offers: offers.map((o: any) => ({
        type: o.type,
        price: o.price || null,
        price_unit: o.price_unit || null,
        deposit_amount: o.deposit_amount || null,
        availability_note: o.availability_note || null,
        terms: o.terms || null,
      })),
      media: normalizedMedia,
    })
    logSubmissionDiag({
      feature: 'START_LISTING',
      userId: devUser.id,
      result: 'ok',
      recordId: listing.id,
      redirectTo: `/listings/${listing.id}`,
    })
    return NextResponse.json({ data: listing }, { status: 201 })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    logSubmissionDiag({ feature: 'START_LISTING', result: 'error', error: 'Unauthorized' })
    return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
  }

  await ensureUserProfile(supabase, user)

  let resolvedCategoryId = category_id || null
  if (!resolvedCategoryId && category_slug) {
    const { data: cat } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', category_slug)
      .maybeSingle()
    resolvedCategoryId = cat?.id || null
  }

  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .insert({
      owner_id: user.id,
      category_id: resolvedCategoryId,
      title: String(title).trim(),
      description: String(description).trim(),
      condition,
      damage_notes: damage_notes || null,
      included_accessories: included_accessories || null,
      general_location: String(general_location).trim(),
      status: 'PUBLISHED',
    })
    .select()
    .single()

  if (listingError || !listing) {
    logSubmissionDiag({ feature: 'START_LISTING', userId: user.id, result: 'error', error: listingError })
    return NextResponse.json({ error: listingError?.message || 'Failed to save listing' }, { status: 500 })
  }

  const offersToInsert = offers.map((o: any) => ({
    listing_id: listing.id,
    type: o.type,
    price: o.price || null,
    price_unit: o.price_unit || null,
    deposit_amount: o.deposit_amount || null,
    availability_note: o.availability_note || null,
    terms: o.terms || null,
    is_active: true,
  }))

  const { error: offersError } = await supabase.from('listing_offers').insert(offersToInsert)
  if (offersError) {
    await supabase.from('listings').delete().eq('id', listing.id)
    logSubmissionDiag({ feature: 'START_LISTING', userId: user.id, result: 'error', error: offersError })
    return NextResponse.json({ error: `Failed to save listing offers: ${offersError.message}` }, { status: 500 })
  }

  if (normalizedMedia.length > 0) {
    const imgs = normalizedMedia.map((m, i) => ({
      listing_id: listing.id,
      image_url: m.url,
      media_type: m.media_type,
      sort_order: i,
    }))
    const { error: imgErr } = await supabase.from('listing_images').insert(imgs)
    if (imgErr) {
      await supabase.from('listings').delete().eq('id', listing.id)
      logSubmissionDiag({ feature: 'START_LISTING', userId: user.id, result: 'error', error: imgErr })
      return NextResponse.json({ error: `Failed to save listing photos: ${imgErr.message}` }, { status: 500 })
    }
  }

  logSubmissionDiag({
    feature: 'START_LISTING',
    userId: user.id,
    result: 'ok',
    recordId: listing.id,
    redirectTo: `/listings/${listing.id}`,
  })
  return NextResponse.json({ data: listing }, { status: 201 })
}
