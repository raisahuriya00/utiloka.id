// src/app/api/transactions/[id]/evidence/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { getDevUser, submitDevEvidence } from '@/lib/dev-store'
import type { EvidenceStage } from '@/lib/types'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()
  const { stage, media_items, checklist, notes, condition_ok = true } = body

  if (!stage || !['BEFORE_HANDOVER', 'AFTER_RECEIVING', 'BEFORE_RETURN', 'AFTER_RETURN'].includes(stage)) {
    return NextResponse.json({ error: 'Valid evidence stage is required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = submitDevEvidence(id, devUser, {
      stage: stage as EvidenceStage,
      media_items: media_items || [],
      checklist: checklist || {},
      notes,
      condition_ok,
    })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.error.includes('Forbidden') || result.error.includes('Only') ? 403 : 400 })
    }
    return NextResponse.json({ data: result.data }, { status: 201 })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tx } = await supabase.from('transactions').select('*').eq('id', id).single()
  if (!tx) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  const isOwner = tx.owner_id === user.id
  const isRequester = tx.requester_id === user.id
  if (!isOwner && !isRequester) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if ((stage === 'BEFORE_HANDOVER' || stage === 'AFTER_RETURN') && !isOwner) {
    return NextResponse.json({ error: `Only the owner can submit ${stage} documentation` }, { status: 403 })
  }
  if ((stage === 'AFTER_RECEIVING' || stage === 'BEFORE_RETURN') && !isRequester) {
    return NextResponse.json({ error: `Only the borrower/renter/buyer can submit ${stage} documentation` }, { status: 403 })
  }

  const { data: ev, error } = await supabase
    .from('transaction_evidence')
    .insert({
      transaction_id: id,
      stage,
      actor_id: user.id,
      media_items: media_items || [],
      checklist: checklist || {},
      notes: notes || null,
      condition_ok,
    })
    .select('*, profiles(user_id, display_name)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await supabase.from('transaction_events').insert({
    transaction_id: id,
    actor_id: user.id,
    status: stage,
    note: notes || `Uploaded ${stage.replace('_', ' ').toLowerCase()} documentation.`,
  })

  return NextResponse.json({ data: ev }, { status: 201 })
}
