// src/lib/supabase/auth-helpers.ts
// Shared server-side helper for reading Supabase client or dev user cleanly.
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createRouteSupabase() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => {
          try {
            cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // ignored when called from Server Component
          }
        },
      },
    }
  )
}
