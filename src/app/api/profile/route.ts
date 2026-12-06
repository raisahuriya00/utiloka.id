// src/app/api/profile/route.ts
// Authenticated profile & private contact info update endpoint.
import { NextRequest, NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createRouteSupabase } from '@/lib/supabase/auth-helpers'
import { DEV_AUTH_COOKIE, getDevPrivatePhone, getDevUser, devUserToProfile, updateDevProfile } from '@/lib/dev-store'

export async function GET() {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const profile = devUserToProfile(devUser)
    const phone = getDevPrivatePhone(devUser.id)
    return NextResponse.json({ data: { ...profile, email: devUser.email, phone } })
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [{ data: profile }, { data: privateInfo }] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', user.id).single(),
    supabase.from('user_private_details').select('phone').eq('user_id', user.id).maybeSingle(),
  ])

  return NextResponse.json({
    data: {
      ...(profile || {}),
      email: user.email,
      email_verified: Boolean(user.email_confirmed_at) || Boolean(profile?.email_verified),
      phone: privateInfo?.phone || null,
    },
  })
}

export async function PATCH(request: NextRequest) {
  const body = await request.json()
  const { display_name, bio, campus, general_location, avatar_url, phone, verify_phone } = body

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const updated = updateDevProfile(devUser, {
      display_name,
      bio,
      campus,
      general_location,
      avatar_url,
      phone,
      phone_verified: verify_phone ? true : phone ? true : undefined,
    })

    const nextCookieUser = {
      ...devUser,
      display_name: updated.profile.display_name || devUser.display_name,
      campus: updated.profile.campus || devUser.campus,
      phone_verified: updated.profile.phone_verified,
    }
    const res = NextResponse.json({ data: { ...updated.profile, phone: updated.phone } })
    res.cookies.set(DEV_AUTH_COOKIE, JSON.stringify(nextCookieUser), {
      httpOnly: false,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax',
    })
    return res
  }

  const supabase = await createRouteSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const updates: Record<string, unknown> = {}
  if (display_name !== undefined) updates.display_name = display_name
  if (bio !== undefined) updates.bio = bio
  if (campus !== undefined) updates.campus = campus
  if (general_location !== undefined) updates.general_location = general_location
  if (avatar_url !== undefined) updates.avatar_url = avatar_url
  if (user.email_confirmed_at) updates.email_verified = true
  if (phone && String(phone).trim().length >= 8) {
    updates.phone_verified = true
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (phone !== undefined) {
    await supabase.from('user_private_details').upsert({
      user_id: user.id,
      phone: phone ? String(phone).trim() : null,
      updated_at: new Date().toISOString(),
    })
  }

  return NextResponse.json({ data: { ...profile, phone: phone || null } })
}
