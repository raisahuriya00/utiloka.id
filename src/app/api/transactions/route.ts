// src/app/api/transactions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createDevTransaction, getDevTransactionsForUser, getDevUser } from '@/lib/dev-store'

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

export async function GET(_request: NextRequest) {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    return NextResponse.json({ data: getDevTransactionsForUser(devUser.id) })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('transactions')
    .select(`
      *,
      listing_offers(
        id, type, price, price_unit,
        listings(id, title, general_location,
          listing_images(image_url, sort_order)
        )
      ),
      requester:profiles!transactions_requester_id_fkey(user_id, display_name, avatar_url),
      owner:profiles!transactions_owner_id_fkey(user_id, display_name, avatar_url)
    `)
    .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data: data || [] })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { offer_id, start_date, end_date, note } = body

  if (!offer_id) return NextResponse.json({ error: 'offer_id is required' }, { status: 400 })

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
    const result = createDevTransaction(devUser, { offer_id, start_date, end_date, note })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode || 400 })
    }
    return NextResponse.json({ data: result.data }, { status: 201 })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Get the offer + listing to find owner_id
  const { data: offer, error: offerError } = await supabase
    .from('listing_offers')
    .select('*, listings(id, owner_id, status)')
    .eq('id', offer_id)
    .eq('is_active', true)
    .single()

  if (offerError || !offer) return NextResponse.json({ error: 'Offer not found or inactive' }, { status: 404 })

  const listing = offer.listings as any
  if (listing.status !== 'PUBLISHED') return NextResponse.json({ error: 'Listing is not available' }, { status: 400 })

  // Block self-request
  if (listing.owner_id === user.id) {
    return NextResponse.json({ error: 'You cannot request your own listing' }, { status: 400 })
  }

  // Date validation for BORROW/RENT
  if (offer.type !== 'BUY') {
    if (!start_date || !end_date) {
      return NextResponse.json({ error: 'start_date and end_date are required for Borrow/Rent' }, { status: 400 })
    }
    if (new Date(end_date) < new Date(start_date)) {
      return NextResponse.json({ error: 'end_date must be after start_date' }, { status: 400 })
    }

    // Check conflicts with accepted transactions
    const { data: conflicts } = await supabase
      .from('transactions')
      .select('id')
      .eq('offer_id', offer_id)
      .in('status', ['ACCEPTED', 'HANDOVER_CONFIRMED', 'RETURN_PENDING'])
      .or(`start_date.lte.${end_date},end_date.gte.${start_date}`)

    if (conflicts && conflicts.length > 0) {
      return NextResponse.json({ error: 'These dates conflict with an existing transaction' }, { status: 409 })
    }
  }

  // Calculate total_amount for RENT
  let total_amount = null
  if (offer.type === 'RENT' && offer.price && start_date && end_date) {
    const days = Math.ceil((new Date(end_date).getTime() - new Date(start_date).getTime()) / (1000 * 60 * 60 * 24))
    total_amount = offer.price * days
  } else if (offer.type === 'BUY') {
    total_amount = offer.price
  }

  const { data: transaction, error: txError } = await supabase
    .from('transactions')
    .insert({
      offer_id,
      requester_id: user.id,
      owner_id: listing.owner_id,
      start_date: start_date || null,
      end_date: end_date || null,
      total_amount,
      status: 'PENDING_OWNER',
      note: note || null,
    })
    .select()
    .single()

  if (txError) return NextResponse.json({ error: txError.message }, { status: 500 })

  // Insert initial event
  await supabase.from('transaction_events').insert({
    transaction_id: transaction.id,
    actor_id: user.id,
    status: 'PENDING_OWNER',
    note: 'Request submitted.',
  })

  // Create notification for owner
  await supabase.from('notifications').insert({
    user_id: listing.owner_id,
    type: 'NEW_REQUEST',
    message: `You have a new ${offer.type} request for your listing.`,
    link: `/transactions/${transaction.id}`,
  })

  return NextResponse.json({ data: transaction }, { status: 201 })
}
