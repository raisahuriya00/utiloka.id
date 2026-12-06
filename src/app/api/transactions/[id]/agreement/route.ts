// src/app/api/transactions/[id]/agreement/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { approveDevAgreement, getDevUser } from '@/lib/dev-store'
import { areAllPaymentsConfirmed, requiresAnyPayment } from '@/lib/transaction-rules'
import type { TransactionPayment, TransactionStatus } from '@/lib/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json().catch(() => ({}))

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = approveDevAgreement(id, devUser, body)
    if (result.error) {
      const code = result.error.includes('Forbidden') ? 403 : 400
      return NextResponse.json({ error: result.error }, { status: code })
    }
    return NextResponse.json({ data: result.data, transactionStatus: result.transactionStatus })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .single()
  if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  const isOwner = tx.owner_id === user.id
  const isRequester = tx.requester_id === user.id
  if (!isOwner && !isRequester) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (!['ACCEPTED', 'AGREEMENT_PENDING'].includes(tx.status)) {
    return NextResponse.json({ error: 'Agreement can only be approved in Agreement Pending state' }, { status: 400 })
  }

  const { data: agr } = await supabase
    .from('transaction_agreements')
    .select('*')
    .eq('transaction_id', id)
    .single()
  if (!agr) return NextResponse.json({ error: 'Agreement record missing' }, { status: 404 })

  const now = new Date().toISOString()
  let snapshot = agr.snapshot

  if (isOwner && !agr.requester_approved_at && (body.delivery_fee !== undefined || body.agreed_location || body.agreed_time !== undefined)) {
    const newFee =
      body.delivery_fee !== undefined && tx.handover_method === 'DELIVERY'
        ? Math.max(0, Number(body.delivery_fee))
        : snapshot.delivery_fee
    snapshot = {
      ...snapshot,
      delivery_fee: newFee,
      agreed_location: body.agreed_location?.trim() || snapshot.agreed_location,
      agreed_time: body.agreed_time !== undefined ? body.agreed_time : snapshot.agreed_time,
    }
    if (body.delivery_fee !== undefined && tx.handover_method === 'DELIVERY') {
      await supabase.from('transactions').update({ delivery_fee: newFee }).eq('id', id)
      const { data: existingDel } = await supabase
        .from('transaction_payments')
        .select('id')
        .eq('transaction_id', id)
        .eq('payment_type', 'DELIVERY_FEE')
        .maybeSingle()
      if (existingDel) {
        await supabase.from('transaction_payments').update({ amount: newFee }).eq('id', existingDel.id)
      } else if (newFee > 0) {
        await supabase.from('transaction_payments').insert({
          transaction_id: id,
          payment_type: 'DELIVERY_FEE',
          amount: newFee,
          sender_id: tx.requester_id,
          recipient_id: tx.owner_id,
          status: 'UNPAID',
        })
      }
    }
  }

  const ownerApprovedAt = isOwner ? now : agr.owner_approved_at
  const requesterApprovedAt = isRequester ? now : agr.requester_approved_at

  const { data: updatedAgr, error: agrErr } = await supabase
    .from('transaction_agreements')
    .update({
      snapshot,
      owner_approved_at: ownerApprovedAt,
      requester_approved_at: requesterApprovedAt,
    })
    .eq('id', agr.id)
    .select()
    .single()

  if (agrErr) return NextResponse.json({ error: agrErr.message }, { status: 500 })

  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: 'AGREEMENT_PENDING',
    note: `${isOwner ? 'Owner' : 'Requester'} approved the digital transaction agreement.`,
  })

  let nextStatus: TransactionStatus = tx.status
  if (ownerApprovedAt && requesterApprovedAt) {
    const { data: txPayments } = await supabase
      .from('transaction_payments')
      .select('*')
      .eq('transaction_id', id)
    const paymentsList = (txPayments as TransactionPayment[]) || []
    const needsPay = requiresAnyPayment(paymentsList) && !areAllPaymentsConfirmed(paymentsList)
    nextStatus = needsPay
      ? 'PAYMENT_PENDING'
      : tx.handover_method === 'DELIVERY'
        ? 'SHIPPING_PENDING'
        : 'HANDOVER_PENDING'

    await supabase.from('transactions').update({ status: nextStatus }).eq('id', id)
    await supabase.from('transaction_events').insert({
      transaction_id: id,
      actor_id: user.id,
      status: nextStatus,
      note: needsPay
        ? 'Both parties approved the agreement. Proceeding to payment evidence.'
        : 'Both parties approved the agreement. Proceeding directly to handover.',
    })
  }

  const notifyTo = isOwner ? tx.requester_id : tx.owner_id
  await supabase.from('notifications').insert({
    user_id: notifyTo,
    type: 'AGREEMENT_UPDATE',
    message:
      ownerApprovedAt && requesterApprovedAt
        ? `Digital agreement approved by both parties (${nextStatus}).`
        : 'The other party approved the digital transaction agreement.',
    link: `/transactions/${id}`,
  })

  return NextResponse.json({ data: updatedAgr, transactionStatus: nextStatus })
}
