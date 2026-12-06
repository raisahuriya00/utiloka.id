// src/app/(main)/notifications/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Bell } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevNotifications, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { formatRelativeDate } from '@/lib/utils'
import MarkAllReadButton from '@/components/notifications/MarkAllReadButton'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
  let userId = ''
  let notifications: any[] = []

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/notifications')
    userId = devUser.id
    notifications = getDevNotifications(devUser.id)
  } else {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/notifications')
    userId = user.id

    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    notifications = data || []
  }

  const unread = notifications.filter((n: any) => !n.read_at)

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-8 pb-5 border-b border-[#E5DDD0]">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36] flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#3049C7]" /> Notifications
          </h1>
          {unread.length > 0 && <p className="text-sm text-[#5E6472] mt-1">{unread.length} unread</p>}
        </div>
        {unread.length > 0 && <MarkAllReadButton userId={userId} />}
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-dashed border-[#D8D0C2]">
          <Bell className="h-10 w-10 mx-auto text-[#B5AEA0] mb-3" />
          <p className="font-heading font-semibold text-[#252A36]">All caught up</p>
          <p className="text-sm text-[#5E6472] mt-1">Updates on requests, agreements, payments, and returns appear here.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n: any) => (
            <Link key={n.id} href={n.link || '/transactions'} className="block">
              <Card
                padding="sm"
                className={`cursor-pointer hover:border-[#3049C7] transition-colors ${
                  !n.read_at ? 'border-l-4 border-l-[#3049C7] bg-[#3049C7]/5' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  {!n.read_at && <div className="w-2 h-2 bg-[#3049C7] rounded-full mt-1.5 shrink-0" />}
                  <div className="flex-1">
                    <p className={`text-sm ${!n.read_at ? 'font-semibold text-[#252A36]' : 'text-[#4B505C]'}`}>
                      {n.message}
                    </p>
                    <p className="text-xs text-[#7A7E89] mt-0.5">{formatRelativeDate(n.created_at)}</p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
