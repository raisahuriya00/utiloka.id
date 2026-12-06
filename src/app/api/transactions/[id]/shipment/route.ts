// src/app/api/transactions/[id]/shipment/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevUser, updateDevShipment } from '@/lib/dev-store'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()
  const {
    courier_name,
    tracking_number,
    pickup_location,
    scheduled_time,
    booking_proof_url,
    booking_note,
    mark_shipped,
  } = body

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = updateDevShipment(id, devUser, {
      courier_name,
      tracking_number,
      pickup_location,
      scheduled_time,
      booking_proof_url,
      booking_note,
      mark_shipped,
    })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.error.includes('Only') ? 403 : 400 })
    }
    return NextResponse.json({ data: result.data, transaction: result.transaction })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx } = await supabase.from('transactions').select('*').eq('id', id).single()
  if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
  if (tx.owner_id !== user.id) {
    return NextResponse.json({ error: 'Only the owner can update handover/shipment details' }, { status: 403 })
  }

  const now = new Date().toISOString()
  const { data: existing } = await supabase
    .from('transaction_shipments')
    .select('*')
    .eq('transaction_id', id)
    .maybeSingle()

  const payload = {
    transaction_id: id,
    handover_method: tx.handover_method || 'MEETUP',
    courier_name: courier_name ?? existing?.courier_name ?? tx.courier_name ?? null,
    tracking_number: tracking_number !== undefined ? tracking_number : existing?.tracking_number ?? null,
    delivery_fee: tx.delivery_fee || 0,
    pickup_location: pickup_location ?? existing?.pickup_location ?? tx.handover_location ?? null,
    scheduled_time: scheduled_time ?? existing?.scheduled_time ?? tx.handover_time ?? null,
    booking_proof_url: booking_proof_url ?? existing?.booking_proof_url ?? null,
    booking_note: booking_note ?? existing?.booking_note ?? null,
    shipped_at: mark_shipped ? now : existing?.shipped_at ?? null,
  }

  const { data: shipment, error } = await supabase
    .from('transaction_shipments')
    .upsert(payload, { onConflict: 'transaction_id' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (mark_shipped) {
    await supabase
      .from('transactions')
      .update({
        courier_name: payload.courier_name,
        owner_handover_confirmed_at: now,
      })
      .eq('id', id)

    await supabase.from('transaction_events').insert({
      transaction_id: id,
      actor_id: user.id,
      status: tx.handover_method === 'DELIVERY' ? 'SHIPPING_PENDING' : 'HANDOVER_PENDING',
      note:
        tx.handover_method === 'DELIVERY'
          ? `Owner dispatched via ${payload.courier_name || 'courier'}${payload.tracking_number ? ` (Tracking: ${payload.tracking_number})` : ''}.`
          : `Owner confirmed handover readiness at ${payload.pickup_location || 'campus location'}.`,
    })

    await supabase.from('notifications').insert({
      user_id: tx.requester_id,
      type: 'HANDOVER_READY',
      message: 'Owner confirmed handover/shipment. Please verify and confirm once received.',
      link: `/transactions/${id}`,
    })
  }

  return NextResponse.json({ data: shipment })
}
