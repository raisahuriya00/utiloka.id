// src/lib/supabase/config.ts
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) return false
  if (url.includes('your-supabase-project-url') || url.includes('placeholder.supabase.co')) return false
  if (key.includes('your-supabase-anon-key') || key.includes('placeholder-anon-key')) return false

  return true
}
