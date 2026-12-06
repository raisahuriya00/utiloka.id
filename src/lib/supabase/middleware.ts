// src/lib/supabase/middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isSupabaseConfigured } from './config'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  if (!isSupabaseConfigured()) {
    return supabaseResponse
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // Refresh the session
  const { data: { user } } = await supabase.auth.getUser()

  // Protect routes
  const protectedPaths = ['/profile', '/my-listings', '/transactions', '/wishlist']
  const adminPaths = ['/admin']

  const url = request.nextUrl.clone()
  const isProtected = protectedPaths.some((p) => url.pathname.startsWith(p))
  const isAdmin = adminPaths.some((p) => url.pathname.startsWith(p))

  if (!user && isProtected) {
    url.pathname = '/login'
    url.searchParams.set('redirect', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }

  if (!user && isAdmin) {
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
