// src/app/api/transactions/[id]/status/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevUser, updateDevTransactionStatus } from '@/lib/dev-store'
import { validateStatusTransition } from '@/lib/transaction-rules'
import type { TransactionStatus, TransactionType } from '@/lib/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { status: newStatus, note, action } = await request.json()
  if (!newStatus && !action) {
    return NextResponse.json({ error: 'status or action is required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = updateDevTransactionStatus(
      id,
      devUser,
      (newStatus || 'ACTIVE') as TransactionStatus,
      note,
      action
    )
    if (result.error) {
      const code =
        result.error.includes('Forbidden') || result.error.includes('Only ') ? 403 : 400
      return NextResponse.json({ error: result.error }, { status: code })
    }
    return NextResponse.json({ data: result.data })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx, error: txError } = await supabase
    .from('transactions')
    .select('*, listing_offers(type)')
    .eq('id', id)
    .single()

  if (txError || !tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .single()
  const isAdmin = profile?.role === 'admin'

  const isOwner = tx.owner_id === user.id
  const isRequester = tx.requester_id === user.id
  if (!isOwner && !isRequester && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const offerType = ((tx.listing_offers as any)?.type || 'BORROW') as TransactionType
  const now = new Date().toISOString()

  let updatePayload: Record<string, unknown> = {}
  let eventStatus: string = newStatus || tx.status
  let eventNote: string | null = note || null

  if (action === 'OWNER_HANDOVER') {
    if (!isOwner) return NextResponse.json({ error: 'Only the owner can confirm handover/shipment' }, { status: 403 })
    if (!['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(tx.status)) {
      return NextResponse.json({ error: 'Transaction is not awaiting handover' }, { status: 400 })
    }
    updatePayload = { owner_handover_confirmed_at: now }
    eventStatus = tx.status
    eventNote = note || 'Owner confirmed item handover / dispatch.'
  } else if (action === 'RECIPIENT_RECEIVED') {
    if (!isRequester) return NextResponse.json({ error: 'Only the recipient can confirm receiving' }, { status: 403 })
    if (!tx.owner_handover_confirmed_at) {
      return NextResponse.json({ error: 'Owner must confirm handover/shipment first' }, { status: 400 })
    }
    const nextStatus: TransactionStatus = offerType === 'BUY' ? 'RECEIVED' : 'ACTIVE'
    updatePayload = { status: nextStatus, recipient_received_confirmed_at: now }
    eventStatus = nextStatus
    eventNote = note || 'Recipient confirmed item reception.'
    await supabase.from('transaction_shipments').update({ delivered_at: now }).eq('transaction_id', id)
  } else if (action === 'REQUESTER_RETURN') {
    if (!isRequester) return NextResponse.json({ error: 'Only the borrower/renter can initiate return' }, { status: 403 })
    if (offerType === 'BUY') return NextResponse.json({ error: 'Buy transactions have no return stage' }, { status: 400 })
    updatePayload = { status: 'RETURN_PENDING', requester_return_confirmed_at: now }
    eventStatus = 'RETURN_PENDING'
    eventNote = note || 'Borrower/renter confirmed return initiation.'
  } else if (action === 'OWNER_RETURN') {
    if (!isOwner) return NextResponse.json({ error: 'Only the owner can confirm returned item reception' }, { status: 403 })
    if (tx.status !== 'RETURN_PENDING') return NextResponse.json({ error: 'Return not initiated yet' }, { status: 400 })
    updatePayload = { owner_return_confirmed_at: now }
    eventStatus = 'RETURN_PENDING'
    eventNote = note || 'Owner confirmed returned item reception.'
  } else if (action === 'CONFIRM_COMPLETION') {
    const check = validateStatusTransition({ tx, offerType, actorId: user.id, isAdmin, targetStatus: 'COMPLETED' })
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 })

    const ownerDone = isOwner ? now : tx.owner_completed_confirmed_at
    const reqDone = isRequester ? now : tx.requester_completed_confirmed_at
    const bothDone = Boolean(ownerDone && reqDone)

    updatePayload = {
      owner_completed_confirmed_at: ownerDone,
      requester_completed_confirmed_at: reqDone,
      status: bothDone ? 'COMPLETED' : tx.status,
    }
    eventStatus = bothDone ? 'COMPLETED' : tx.status
    eventNote = note || (bothDone ? 'Both parties confirmed completion.' : 'Confirmed completion; waiting for counterparty.')
  } else {
    const check = validateStatusTransition({
      tx,
      offerType,
      actorId: user.id,
      isAdmin,
      targetStatus: newStatus as TransactionStatus,
    })
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 })
    }
    updatePayload = {
      status: check.resolvedStatus,
      ...(check.resolvedStatus === 'OVERDUE' ? { overdue_at: now } : {}),
    }
    eventStatus = check.resolvedStatus
  }

  const { data: updated, error: updateError } = await supabase
    .from('transactions')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single()

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })

  // If just transitioned to COMPLETED, increment completed count for both participants
  if (updatePayload.status === 'COMPLETED' && tx.status !== 'COMPLETED') {
    for (const uid of [tx.owner_id, tx.requester_id]) {
      const { data: p } = await supabase
        .from('profiles')
        .select('completed_transactions_count')
        .eq('user_id', uid)
        .single()
      await supabase
        .from('profiles')
        .update({ completed_transactions_count: (p?.completed_transactions_count || 0) + 1 })
        .eq('user_id', uid)
    }
  }

  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: eventStatus,
    note: eventNote,
  })

  const notifyUserId = isOwner ? tx.requester_id : tx.owner_id
  await supabase.from('notifications').insert({
    user_id: notifyUserId,
    type: 'STATUS_UPDATE',
    message: eventNote || `Transaction updated to ${eventStatus}.`,
    link: `/transactions/${id}`,
  })

  return NextResponse.json({ data: updated })
}
