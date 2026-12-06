// src/app/api/transactions/[id]/reviews/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { createDevReview, getDevUser } from '@/lib/dev-store'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { reviewee_id, rating, comment } = await request.json()

  if (!reviewee_id || !rating || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Valid reviewee_id and rating (1-5) are required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const result = createDevReview(devUser, {
      transaction_id: id,
      reviewee_id,
      rating: Number(rating),
      comment,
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
  if (tx.status !== 'COMPLETED') {
    return NextResponse.json({ error: 'Reviews can only be submitted after completed transactions' }, { status: 400 })
  }
  if (tx.owner_id !== user.id && tx.requester_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data: review, error } = await supabase
    .from('reviews')
    .insert({
      transaction_id: id,
      reviewer_id: user.id,
      reviewee_id,
      rating: Number(rating),
      comment: comment?.trim() || null,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ data: review }, { status: 201 })
}
