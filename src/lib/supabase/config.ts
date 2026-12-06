// src/lib/supabase/config.ts
import { NextResponse } from 'next/server'

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) return false
  if (url.includes('your-supabase-project-url') || url.includes('placeholder.supabase.co')) return false
  if (key.includes('your-supabase-anon-key') || key.includes('placeholder-anon-key')) return false

  return true
}

/**
 * True only when running on Vercel serverless without Supabase credentials configured.
 * Never triggers when Supabase is configured or during local disk development.
 */
export function isServerlessMissingSupabase(): boolean {
  return Boolean(process.env.VERCEL && !isSupabaseConfigured())
}

export function serverlessDbUnavailableResponse() {
  return NextResponse.json(
    {
      error:
        'Database is not configured on this deployment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel Environment Variables and redeploy.',
      code: 'SUPABASE_NOT_CONFIGURED',
    },
    { status: 503 }
  )
}
