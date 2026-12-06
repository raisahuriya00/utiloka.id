// src/app/api/transactions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { ensureUserProfile, hydrateProfilesMap, isValidUuid } from '@/lib/supabase/queries'
import { createDevTransaction, getDevTransactionsForUser, getDevUser } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'
import {
  buildAgreementSnapshot,
  computeOfferTotalAmount,
  getExpectedPayments,
} from '@/lib/transaction-rules'
import type { HandoverMethod, Listing, ListingOffer, Profile, Transaction } from '@/lib/types'

export async function GET(_request: NextRequest) {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    return NextResponse.json({ data: getDevTransactionsForUser(devUser.id) })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('transactions')
    .select(`
      *,
      listing_offers(
        id, type, price, price_unit, deposit_amount, terms,
        listings(id, title, general_location,
          listing_images(image_url, media_type, sort_order)
        )
      )
    `)
    .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = (data as Transaction[]) || []
  const profileMap = await hydrateProfilesMap(
    supabase,
    rows.flatMap((t) => [t.requester_id, t.owner_id])
  )
  const hydrated = rows.map((t) => ({
    ...t,
    requester: profileMap[t.requester_id],
    owner: profileMap[t.owner_id],
  }))

  return NextResponse.json({ data: hydrated })
}

export async function POST(request: NextRequest) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'SUBMIT_REQUEST', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  const body = await request.json()
  const {
    offer_id,
    start_date,
    end_date,
    note,
    handover_method = 'MEETUP',
    courier_name,
    delivery_fee = 0,
    handover_location,
    handover_time,
  } = body

  if (!offer_id) return NextResponse.json({ error: 'offer_id is required' }, { status: 400 })
  if (!['MEETUP', 'SELF_PICKUP', 'DELIVERY'].includes(handover_method)) {
    return NextResponse.json({ error: 'Invalid handover_method' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
    const result = createDevTransaction(devUser, {
      offer_id,
      start_date,
      end_date,
      note,
      handover_method: handover_method as HandoverMethod,
      courier_name,
      delivery_fee,
      handover_location,
      handover_time,
    })
    if (result.error) {
      logSubmissionDiag({ feature: 'SUBMIT_REQUEST', userId: devUser.id, result: 'error', error: result.error })
      return NextResponse.json({ error: result.error }, { status: result.statusCode || 400 })
    }
    logSubmissionDiag({
      feature: 'SUBMIT_REQUEST',
      userId: devUser.id,
      result: 'ok',
      recordId: result.data?.id,
      redirectTo: `/transactions/${result.data?.id}`,
    })
    return NextResponse.json({ data: result.data }, { status: 201 })
  }

  if (!isValidUuid(offer_id)) {
    return NextResponse.json(
      { error: 'This demo sample item is for preview only. Please request a real published listing.' },
      { status: 400 }
    )
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })

  await ensureUserProfile(supabase, user)

  const { data: offerRow, error: offerError } = await supabase
    .from('listing_offers')
    .select('*, listings(*)')
    .eq('id', offer_id)
    .eq('is_active', true)
    .single()

  if (offerError || !offerRow) {
    return NextResponse.json({ error: 'Offer not found or inactive' }, { status: 404 })
  }

  const listing = offerRow.listings as Listing
  const offer = offerRow as ListingOffer
  if (!listing || listing.status !== 'PUBLISHED') {
    return NextResponse.json({ error: 'Listing is not available' }, { status: 400 })
  }
  if (listing.owner_id === user.id) {
    return NextResponse.json({ error: 'You cannot request your own listing' }, { status: 400 })
  }

  if (offer.type !== 'BUY') {
    if (!start_date || !end_date) {
      return NextResponse.json({ error: 'start_date and end_date are required for Borrow/Rent' }, { status: 400 })
    }
    if (new Date(end_date) < new Date(start_date)) {
      return NextResponse.json({ error: 'end_date must be on or after start_date' }, { status: 400 })
    }

    const { data: conflicts } = await supabase
      .from('transactions')
      .select('id')
      .eq('offer_id', offer_id)
      .in('status', [
        'ACCEPTED',
        'AGREEMENT_PENDING',
        'PAYMENT_PENDING',
        'HANDOVER_PENDING',
        'SHIPPING_PENDING',
        'HANDOVER_CONFIRMED',
        'ACTIVE',
        'RETURN_PENDING',
      ])
      .lte('start_date', end_date)
      .gte('end_date', start_date)

    if (conflicts && conflicts.length > 0) {
      return NextResponse.json({ error: 'These dates conflict with an existing transaction' }, { status: 409 })
    }
  }

  const normalizedMethod = handover_method as HandoverMethod
  if (normalizedMethod === 'DELIVERY' && !courier_name) {
    return NextResponse.json({ error: 'Courier selection is required for Delivery' }, { status: 400 })
  }

  const cleanDeliveryFee = normalizedMethod === 'DELIVERY' ? Math.max(0, Number(delivery_fee || 0)) : 0
  const total_amount = computeOfferTotalAmount(offer, start_date, end_date)
  const agreedLocation = (handover_location || '').trim() || listing.general_location

  const profileMap = await hydrateProfilesMap(supabase, [user.id, listing.owner_id])
  const requesterProfile = profileMap[user.id]
  const ownerProfile = profileMap[listing.owner_id]

  const { data: transaction, error: txError } = await supabase
    .from('transactions')
    .insert({
      offer_id,
      requester_id: user.id,
      owner_id: listing.owner_id,
      start_date: start_date || null,
      end_date: end_date || null,
      total_amount,
      delivery_fee: cleanDeliveryFee,
      handover_method: normalizedMethod,
      courier_name: normalizedMethod === 'DELIVERY' ? courier_name : null,
      handover_location: agreedLocation,
      handover_time: handover_time || null,
      status: 'PENDING_OWNER',
      note: note || null,
    })
    .select()
    .single()

  if (txError || !transaction) {
    logSubmissionDiag({ feature: 'SUBMIT_REQUEST', userId: user.id, result: 'error', error: txError })
    return NextResponse.json({ error: txError?.message || 'Failed to create transaction' }, { status: 500 })
  }

  const snapshot = buildAgreementSnapshot({
    listing,
    offer,
    owner: (ownerProfile || { user_id: listing.owner_id, display_name: 'Owner' }) as Profile,
    requester: (requesterProfile || { user_id: user.id, display_name: 'Student' }) as Profile,
    startDate: start_date || null,
    endDate: end_date || null,
    totalItemAmount: total_amount,
    handoverMethod: normalizedMethod,
    courierName: normalizedMethod === 'DELIVERY' ? courier_name : null,
    deliveryFee: cleanDeliveryFee,
    agreedLocation,
    agreedTime: handover_time || null,
  })

  await supabase.from('transaction_agreements').insert({
    transaction_id: transaction.id,
    snapshot,
  })

  const expectedPayments = getExpectedPayments({
    offerType: offer.type,
    totalItemAmount: total_amount,
    depositAmount: offer.deposit_amount ?? null,
    handoverMethod: normalizedMethod,
    deliveryFee: cleanDeliveryFee,
  })
  if (expectedPayments.length > 0) {
    await supabase.from('transaction_payments').insert(
      expectedPayments.map((p) => ({
        transaction_id: transaction.id,
        payment_type: p.payment_type,
        amount: p.amount,
        sender_id: user.id,
        recipient_id: listing.owner_id,
        status: 'UNPAID',
      }))
    )
  }

  await supabase.from('transaction_shipments').insert({
    transaction_id: transaction.id,
    handover_method: normalizedMethod,
    courier_name: normalizedMethod === 'DELIVERY' ? courier_name : null,
    delivery_fee: cleanDeliveryFee,
    pickup_location: agreedLocation,
    scheduled_time: handover_time || null,
  })

  await supabase.from('transaction_events').insert({
    transaction_id: transaction.id,
    actor_id: user.id,
    status: 'PENDING_OWNER',
    note: `Request submitted (${normalizedMethod}${normalizedMethod === 'DELIVERY' ? ` via ${courier_name}` : ''}).`,
  })

  await supabase.from('notifications').insert({
    user_id: listing.owner_id,
    type: 'NEW_REQUEST',
    message: `New ${offer.type} request for "${listing.title}".`,
    link: `/transactions/${transaction.id}`,
  })

  logSubmissionDiag({
    feature: 'SUBMIT_REQUEST',
    userId: user.id,
    result: 'ok',
    recordId: transaction.id,
    redirectTo: `/transactions/${transaction.id}`,
  })
  return NextResponse.json({ data: transaction }, { status: 201 })
}
