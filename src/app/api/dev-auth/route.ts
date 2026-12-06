// src/app/api/dev-auth/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { DEV_AUTH_COOKIE, getDevUser, type DevUser } from '@/lib/dev-store'

export async function GET() {
  if (isSupabaseConfigured()) {
    return NextResponse.json({ enabled: false, user: null })
  }
  const user = await getDevUser()
  return NextResponse.json({ enabled: true, user })
}

export async function POST(request: NextRequest) {
  if (isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Dev auth is disabled when Supabase is configured' }, { status: 400 })
  }

  const body = await request.json().catch(() => ({}))
  const user: DevUser = {
    id: body.id || 'dev-student-1',
    email: body.email || 'alex.mahasiswa@ui.ac.id',
    display_name: body.display_name || 'Alex Mahasiswa',
    campus: body.campus || 'UI Depok',
    role: body.role === 'admin' ? 'admin' : 'user',
    email_verified: true,
    phone_verified: Boolean(body.phone_verified),
  }

  const res = NextResponse.json({ user })
  res.cookies.set(DEV_AUTH_COOKIE, JSON.stringify(user), {
    httpOnly: false,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
  })
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ success: true })
  res.cookies.delete(DEV_AUTH_COOKIE)
  return res
}
