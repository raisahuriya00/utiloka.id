// src/app/api/reports/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isServerlessMissingSupabase, isSupabaseConfigured, serverlessDbUnavailableResponse } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { ensureUserProfile, hydrateProfilesMap, isValidUuid } from '@/lib/supabase/queries'
import { createDevReport, getDevReports, getDevUser } from '@/lib/dev-store'
import { logSubmissionDiag } from '@/lib/diag-log'
import type { Report, ReportCategory, ReportTargetType } from '@/lib/types'

const VALID_CATEGORIES = new Set<ReportCategory>([
  'ITEM_MISMATCH',
  'ITEM_DAMAGED',
  'NOT_DELIVERED',
  'NOT_RETURNED',
  'NO_HANDOVER',
  'PAYMENT_ISSUE',
  'SUSPECTED_FRAUD',
  'OTHER',
])

export async function GET() {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    return NextResponse.json({ data: getDevReports(devUser.id, devUser.role === 'admin') })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = (data as Report[]) || []
  const profileMap = await hydrateProfilesMap(
    supabase,
    rows.map((r) => r.reporter_id)
  )
  const hydrated = rows.map((r) => ({ ...r, reporter: profileMap[r.reporter_id] }))

  return NextResponse.json({ data: hydrated })
}

export async function POST(request: NextRequest) {
  if (isServerlessMissingSupabase()) {
    logSubmissionDiag({ feature: 'SUBMIT_REPORT', result: 'error', error: 'SUPABASE_NOT_CONFIGURED on Vercel' })
    return serverlessDbUnavailableResponse()
  }

  const body = await request.json()
  const {
    target_type,
    target_id,
    transaction_id,
    category = 'OTHER',
    reason,
    evidence_urls = [],
  } = body

  if (!target_type || !target_id || !reason) {
    return NextResponse.json({ error: 'target_type, target_id, and reason are required' }, { status: 400 })
  }
  if (!['listing', 'user', 'transaction'].includes(target_type)) {
    return NextResponse.json({ error: 'Invalid target_type' }, { status: 400 })
  }
  if (!VALID_CATEGORIES.has(category)) {
    return NextResponse.json({ error: 'Invalid report category' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })
    const result = createDevReport(devUser, {
      target_type: target_type as ReportTargetType,
      target_id,
      transaction_id: transaction_id || (target_type === 'transaction' ? target_id : null),
      category: category as ReportCategory,
      reason: String(reason).trim(),
      evidence_urls,
    })
    if (result.error) {
      logSubmissionDiag({ feature: 'SUBMIT_REPORT', userId: devUser.id, result: 'error', error: result.error })
      return NextResponse.json({ error: result.error }, { status: 400 })
    }
    logSubmissionDiag({
      feature: 'SUBMIT_REPORT',
      userId: devUser.id,
      result: 'ok',
      recordId: result.data?.id,
      redirectTo: '/disputes',
    })
    return NextResponse.json({ data: result.data }, { status: 201 })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized. Please sign in first.' }, { status: 401 })

  await ensureUserProfile(supabase, user)

  if (!isValidUuid(target_id)) {
    return NextResponse.json(
      { error: 'Please select a valid transaction, listing, or user ID (UUID) to report.' },
      { status: 400 }
    )
  }

  const resolvedTxId =
    transaction_id && isValidUuid(transaction_id)
      ? transaction_id
      : target_type === 'transaction'
        ? target_id
        : null

  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: user.id,
      target_type,
      target_id,
      transaction_id: resolvedTxId,
      category,
      reason: String(reason).trim(),
      evidence_urls,
      status: 'OPEN',
    })
    .select()
    .single()

  if (error) {
    logSubmissionDiag({ feature: 'SUBMIT_REPORT', userId: user.id, result: 'error', error })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logSubmissionDiag({
    feature: 'SUBMIT_REPORT',
    userId: user.id,
    result: 'ok',
    recordId: data?.id,
    redirectTo: '/disputes',
  })

  if (resolvedTxId) {
    const { data: tx } = await supabase
      .from('transactions')
      .select('owner_id, requester_id, status')
      .eq('id', resolvedTxId)
      .single()

    if (tx && !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(tx.status)) {
      await supabase.from('transactions').update({ status: 'DISPUTED' }).eq('id', resolvedTxId)
      await supabase.from('transaction_events').insert({
        transaction_id: resolvedTxId,
        actor_id: user.id,
        status: 'DISPUTED',
        note: `Dispute opened (${category}): ${String(reason).trim()}`,
      })
      const otherParty = tx.owner_id === user.id ? tx.requester_id : tx.owner_id
      await supabase.from('notifications').insert({
        user_id: otherParty,
        type: 'DISPUTE_OPENED',
        message: 'A report/dispute was submitted on your transaction and is pending neutral review.',
        link: `/transactions/${resolvedTxId}`,
      })
    }
  }

  return NextResponse.json({ data }, { status: 201 })
}
