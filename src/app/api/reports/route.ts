// src/app/api/reports/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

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

export async function POST(request: NextRequest) {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { target_type, target_id, reason } = await request.json()
  if (!target_type || !target_id || !reason) {
    return NextResponse.json({ error: 'target_type, target_id, and reason are required' }, { status: 400 })
  }
  if (!['listing', 'user'].includes(target_type)) {
    return NextResponse.json({ error: 'Invalid target_type' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('reports')
    .insert({ reporter_id: user.id, target_type, target_id, reason, status: 'OPEN' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}
