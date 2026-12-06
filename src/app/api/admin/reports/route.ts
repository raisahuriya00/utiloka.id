// src/app/api/admin/reports/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getDevReports, getDevUser, updateDevReport } from '@/lib/dev-store'
import type { Report, ReportStatus } from '@/lib/types'

export async function GET(_request: NextRequest) {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (devUser.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    return NextResponse.json({ data: getDevReports(undefined, true) })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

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

export async function PATCH(request: NextRequest) {
  const body = await request.json()
  const { id, status, admin_note, resolution_outcome, notify_parties_message } = body

  if (!id || !status) {
    return NextResponse.json({ error: 'id and status are required' }, { status: 400 })
  }

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (devUser.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const result = updateDevReport(devUser, {
      id,
      status: status as ReportStatus,
      admin_note,
      resolution_outcome,
      notify_parties_message,
    })
    if (result.error) return NextResponse.json({ error: result.error }, { status: 400 })
    return NextResponse.json({ data: result.data })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const isClosed = ['RESOLVED', 'ACTIONED', 'DISMISSED'].includes(status)
  const { data: updated, error } = await supabase
    .from('reports')
    .update({
      status,
      admin_note: admin_note ?? null,
      resolution_outcome: resolution_outcome ?? null,
      resolved_by: isClosed ? user.id : null,
      resolved_at: isClosed ? new Date().toISOString() : null,
    })
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (notify_parties_message?.trim() && updated?.transaction_id) {
    const { data: tx } = await supabase
      .from('transactions')
      .select('owner_id, requester_id')
      .eq('id', updated.transaction_id)
      .single()
    if (tx) {
      await supabase.from('notifications').insert([
        {
          user_id: tx.owner_id,
          type: 'ADMIN_INVESTIGATION',
          message: `Moderator update: ${notify_parties_message}`,
          link: `/transactions/${updated.transaction_id}`,
        },
        {
          user_id: tx.requester_id,
          type: 'ADMIN_INVESTIGATION',
          message: `Moderator update: ${notify_parties_message}`,
          link: `/transactions/${updated.transaction_id}`,
        },
      ])
    }
  }

  return NextResponse.json({ data: updated })
}
