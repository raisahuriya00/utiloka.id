// src/app/api/transactions/[id]/status/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevUser, updateDevTransactionStatus } from '@/lib/dev-store'
import type { TransactionStatus } from '@/lib/types'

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

// Allowed status transitions per actor
const OWNER_TRANSITIONS: Partial<Record<TransactionStatus, TransactionStatus[]>> = {
  PENDING_OWNER: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['HANDOVER_CONFIRMED', 'CANCELLED'],
  HANDOVER_CONFIRMED: ['RETURN_PENDING', 'COMPLETED'],
}

const REQUESTER_TRANSITIONS: Partial<Record<TransactionStatus, TransactionStatus[]>> = {
  PENDING_OWNER: ['CANCELLED'],
  ACCEPTED: ['HANDOVER_CONFIRMED', 'CANCELLED'],
  HANDOVER_CONFIRMED: ['RETURN_PENDING', 'COMPLETED'],
  RETURN_PENDING: ['COMPLETED'],
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { status: newStatus, note } = await request.json()
  if (!newStatus) return NextResponse.json({ error: 'status is required' }, { status: 400 })

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = updateDevTransactionStatus(id, devUser, newStatus as TransactionStatus, note)
    if (result.error) return NextResponse.json({ error: result.error }, { status: 400 })
    return NextResponse.json({ data: result.data })
  }

  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx, error: txError } = await supabase
    .from('transactions')
    .select('*, listing_offers(type)')
    .eq('id', id)
    .single()

  if (txError || !tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  const isOwner = tx.owner_id === user.id
  const isRequester = tx.requester_id === user.id

  if (!isOwner && !isRequester) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Check transition allowed
  const currentStatus = tx.status as TransactionStatus
  const allowedTransitions = isOwner
    ? OWNER_TRANSITIONS[currentStatus] || []
    : REQUESTER_TRANSITIONS[currentStatus] || []

  if (!allowedTransitions.includes(newStatus as TransactionStatus)) {
    return NextResponse.json(
      { error: `Cannot transition from ${currentStatus} to ${newStatus}` },
      { status: 400 }
    )
  }

  // For BUY: HANDOVER_CONFIRMED -> COMPLETED directly
  const offerType = (tx.listing_offers as any)?.type
  let resolvedStatus = newStatus as TransactionStatus
  if (offerType === 'BUY' && resolvedStatus === 'HANDOVER_CONFIRMED') {
    resolvedStatus = 'COMPLETED'
  }

  const { data: updated, error: updateError } = await supabase
    .from('transactions')
    .update({ status: resolvedStatus })
    .eq('id', id)
    .select()
    .single()

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })

  // Insert event
  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: resolvedStatus,
    note: note || null,
  })

  // Notify the other party
  const notifyUserId = isOwner ? tx.requester_id : tx.owner_id
  await supabase.from('notifications').insert({
    user_id: notifyUserId,
    type: 'STATUS_UPDATE',
    message: `Your transaction status changed to ${resolvedStatus}.`,
    link: `/transactions/${id}`,
  })

  return NextResponse.json({ data: updated })
}
