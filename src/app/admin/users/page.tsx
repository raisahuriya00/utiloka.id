// src/app/admin/users/page.tsx
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevAdminStats } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { Users } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatDate } from '@/lib/utils'
import Image from 'next/image'
import Link from 'next/link'
import AdminUserActions from '@/components/admin/AdminUserActions'

export const dynamic = 'force-dynamic'

export default async function AdminUsersPage() {
  let users: any[] = []

  if (!isSupabaseConfigured()) {
    users = getDevAdminStats().profiles
  } else {
    const supabase = await createClient()
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    users = data || []
  }

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8 flex items-center gap-2">
        <Users className="h-5 w-5 text-[#3049C7]" /> Users ({users.length})
      </h1>

      <div className="space-y-2.5">
        {users.map((user: any) => (
          <Card key={user.user_id} padding="sm" className="flex items-center gap-4">
            {user.avatar_url ? (
              <Image src={user.avatar_url} alt={user.display_name || ''} width={40} height={40} className="rounded-lg object-cover shrink-0" />
            ) : (
              <div className="w-10 h-10 bg-[#D8F36A] rounded-lg flex items-center justify-center text-xs font-bold text-[#252A36] shrink-0">
                {user.display_name?.[0]?.toUpperCase() || '?'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <Link href={`/profile/${user.user_id}`} className="font-semibold text-sm text-[#252A36] hover:text-[#3049C7]">
                  {user.display_name || 'Student'}
                </Link>
                {user.role === 'admin' && <Badge variant="outline">Admin</Badge>}
                {user.is_suspended && <Badge variant="error">Suspended</Badge>}
              </div>
              <p className="text-xs text-[#7A7E89]">
                {user.campus || '-'} · Joined {formatDate(user.created_at)}
              </p>
            </div>
            <AdminUserActions userId={user.user_id} role={user.role} isSuspended={user.is_suspended} />
          </Card>
        ))}
      </div>
    </div>
  )
}
