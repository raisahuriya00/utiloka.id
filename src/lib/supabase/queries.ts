// src/lib/supabase/queries.ts
// Safe Supabase query helpers that avoid fragile PostgREST FK join failures
// and ensure user profile records exist before foreign-keyed inserts.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Profile } from '@/lib/types'

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_REGEX.test(value))
}

/**
 * Fetches profiles for a list of user IDs in one query and returns a lookup map.
 * Works regardless of whether PostgREST FK relationships to public.profiles exist.
 */
export async function hydrateProfilesMap(
  supabase: SupabaseClient,
  userIds: Array<string | null | undefined>
): Promise<Record<string, Profile>> {
  const uniqueIds = Array.from(new Set(userIds.filter((id): id is string => Boolean(id))))
  if (uniqueIds.length === 0) return {}

  const { data } = await supabase
    .from('profiles')
    .select(
      'user_id, display_name, avatar_url, bio, campus, general_location, role, is_suspended, email_verified, phone_verified, completed_transactions_count, created_at, updated_at'
    )
    .in('user_id', uniqueIds)

  const map: Record<string, Profile> = {}
  for (const p of (data as Profile[]) || []) {
    map[p.user_id] = p
  }
  return map
}

/**
 * Ensures an authenticated Supabase auth user has a row in public.profiles.
 */
export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: { id: string; email?: string | null; email_confirmed_at?: string | null; user_metadata?: Record<string, any> }
) {
  const { data: existing } = await supabase
    .from('profiles')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!existing) {
    await supabase.from('profiles').upsert({
      user_id: user.id,
      display_name:
        user.user_metadata?.display_name ||
        (user.email ? user.email.split('@')[0] : 'Campus Student'),
      campus: user.user_metadata?.campus || null,
      email_verified: Boolean(user.email_confirmed_at),
    })
  }
}
