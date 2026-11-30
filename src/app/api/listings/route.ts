// src/app/api/listings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createDevListing, getAllCatalogListings, getDevUser } from '@/lib/dev-store'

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

  const supabase = await getSupabase()
  let query = supabase
    .from('listings')
    .select(`
      *,
      profiles(user_id, display_name, avatar_url, campus, general_location),
      categories(id, name, slug),
      listing_images(id, listing_id, image_url, sort_order),
      listing_offers(id, listing_id, type, price, price_unit, deposit_amount, terms, is_active)
    `, { count: 'exact' })
    .eq('status', 'PUBLISHED')
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)

  if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`)
  if (condition) query = query.eq('condition', condition)
  if (category) {
    query = query.eq('categories.slug', category)
  }

  const { data, count, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ data: data || [], total: count || 0, page, pageSize })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { title, description, category_id, category_slug, condition, general_location, offers, imageUrls } = body

  if (!title || !description || !condition || !general_location) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }
  if (!offers || offers.length === 0) {
    return NextResponse.json({ error: 'At least one offer is required' }, { status: 400 })
  }

  // Validate offers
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
      general_location,
      offers: offers.map((o: any) => ({
        type: o.type,
        price: o.price || null,
        price_unit: o.price_unit || null,
        deposit_amount: o.deposit_amount || null,
        availability_note: o.availability_note || null,
        terms: o.terms || null,
      })),
      imageUrls: imageUrls || [],
    })
    return NextResponse.json({ data: listing }, { status: 201 })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Insert listing
  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .insert({
      owner_id: user.id,
      category_id: category_id || null,
      title,
      description,
      condition,
      general_location,
      status: 'PUBLISHED',
    })
    .select()
    .single()

  if (listingError) return NextResponse.json({ error: listingError.message }, { status: 500 })

  // Insert offers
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
  if (offersError) return NextResponse.json({ error: offersError.message }, { status: 500 })

  // Insert images
  if (imageUrls && imageUrls.length > 0) {
    const imgs = imageUrls.map((url: string, i: number) => ({
      listing_id: listing.id,
      image_url: url,
      sort_order: i,
    }))
    await supabase.from('listing_images').insert(imgs)
  }

  return NextResponse.json({ data: listing }, { status: 201 })
}
