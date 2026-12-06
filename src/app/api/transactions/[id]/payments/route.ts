// src/app/api/transactions/[id]/payments/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevUser, reviewDevPayment, submitDevPaymentProof } from '@/lib/dev-store'
import { areAllPaymentsConfirmed } from '@/lib/transaction-rules'
import type { PaymentType, TransactionPayment, TransactionStatus } from '@/lib/types'

// POST: Sender submits payment proof (screenshot/photo + details) -> status PAYMENT_SUBMITTED
// Never auto-verified as PAYMENT_CONFIRMED.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()
  const { payment_id, payment_type, amount, paid_at, notes, proof_url } = body

  if (!proof_url) {
    return NextResponse.json({ error: 'Payment proof screenshot or photo is required' }, { status: 400 })
  }
  if (!payment_type || !['ITEM_PURCHASE', 'RENTAL_FEE', 'DEPOSIT', 'DELIVERY_FEE'].includes(payment_type)) {
    return NextResponse.json({ error: 'Valid payment_type is required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = submitDevPaymentProof(id, devUser, {
      payment_id,
      payment_type: payment_type as PaymentType,
      amount: Number(amount || 0),
      paid_at,
      notes,
      proof_url,
    })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.error.includes('Forbidden') ? 403 : 400 })
    }
    return NextResponse.json({ data: result.data }, { status: 201 })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx } = await supabase.from('transactions').select('*').eq('id', id).single()
  if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
  if (tx.requester_id !== user.id && tx.owner_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const now = new Date().toISOString()
  let paymentRow: TransactionPayment | null = null

  if (payment_id) {
    const { data, error } = await supabase
      .from('transaction_payments')
      .update({
        amount: Number(amount || 0),
        paid_at: paid_at || now,
        notes: notes || null,
        proof_url,
        status: 'PAYMENT_SUBMITTED',
        review_note: null,
        reviewed_at: null,
        reviewed_by: null,
      })
      .eq('id', payment_id)
      .eq('transaction_id', id)
      .select()
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    paymentRow = data as TransactionPayment
  } else {
    const recipientId = user.id === tx.requester_id ? tx.owner_id : tx.requester_id
    const { data, error } = await supabase
      .from('transaction_payments')
      .insert({
        transaction_id: id,
        payment_type,
        amount: Number(amount || 0),
        paid_at: paid_at || now,
        sender_id: user.id,
        recipient_id: recipientId,
        notes: notes || null,
        proof_url,
        status: 'PAYMENT_SUBMITTED',
      })
      .select()
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    paymentRow = data as TransactionPayment
  }

  if (tx.status === 'PAYMENT_REJECTED') {
    await supabase.from('transactions').update({ status: 'PAYMENT_PENDING' }).eq('id', id)
  }

  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: 'PAYMENT_SUBMITTED',
    note: `Submitted ${payment_type.replace('_', ' ')} evidence (awaiting recipient confirmation).`,
  })

  await supabase.from('notifications').insert({
    user_id: paymentRow.recipient_id,
    type: 'PAYMENT_SUBMITTED',
    message: 'Payment evidence uploaded. Verify actual funds received before confirming.',
    link: `/transactions/${id}`,
  })

  return NextResponse.json({ data: paymentRow }, { status: 201 })
}

// PATCH: Recipient manually confirms or rejects received funds
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { payment_id, decision, review_note } = await request.json()

  if (!payment_id || !['PAYMENT_CONFIRMED', 'PAYMENT_REJECTED', 'REFUNDED'].includes(decision)) {
    return NextResponse.json({ error: 'payment_id and valid decision are required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = reviewDevPayment(id, devUser, { payment_id, decision, review_note })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.error.includes('Only') || result.error.includes('Forbidden') ? 403 : 400 })
    }
    return NextResponse.json({ data: result.data, transactionStatus: result.transactionStatus })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [{ data: tx }, { data: pay }] = await Promise.all([
    supabase.from('transactions').select('*').eq('id', id).single(),
    supabase.from('transaction_payments').select('*').eq('id', payment_id).eq('transaction_id', id).single(),
  ])

  if (!tx || !pay) return NextResponse.json({ error: 'Payment or transaction not found' }, { status: 404 })
  if (decision !== 'REFUNDED' && pay.recipient_id !== user.id) {
    return NextResponse.json({ error: 'Only the payment recipient can confirm or reject received funds' }, { status: 403 })
  }
  if (decision === 'REFUNDED' && tx.owner_id !== user.id && tx.requester_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const now = new Date().toISOString()
  const { data: updatedPay, error } = await supabase
    .from('transaction_payments')
    .update({
      status: decision,
      reviewed_by: user.id,
      reviewed_at: now,
      review_note: review_note || null,
    })
    .eq('id', payment_id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let nextTxStatus: TransactionStatus = tx.status
  if (decision === 'PAYMENT_REJECTED') {
    nextTxStatus = 'PAYMENT_REJECTED'
    await supabase.from('transactions').update({ status: nextTxStatus }).eq('id', id)
  } else if (decision === 'PAYMENT_CONFIRMED') {
    const { data: allPays } = await supabase
      .from('transaction_payments')
      .select('*')
      .eq('transaction_id', id)
    if (
      ['PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(tx.status) &&
      areAllPaymentsConfirmed((allPays as TransactionPayment[]) || [])
    ) {
      nextTxStatus = tx.handover_method === 'DELIVERY' ? 'SHIPPING_PENDING' : 'HANDOVER_PENDING'
      await supabase.from('transactions').update({ status: nextTxStatus }).eq('id', id)
    }
  }

  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: decision,
    note: review_note || `Payment marked as ${decision}.`,
  })

  await supabase.from('notifications').insert({
    user_id: pay.sender_id,
    type: 'PAYMENT_REVIEWED',
    message: `Payment status updated to ${decision}.`,
    link: `/transactions/${id}`,
  })

  return NextResponse.json({ data: updatedPay, transactionStatus: nextTxStatus })
}
