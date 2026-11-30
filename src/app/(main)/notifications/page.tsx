// src/app/(main)/notifications/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Bell } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Card } from '@/components/ui/Card'
import { formatRelativeDate } from '@/lib/utils'
import MarkAllReadButton from '@/components/notifications/MarkAllReadButton'

export default async function NotificationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  const unread = (notifications || []).filter((n: any) => !n.read_at)

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36] flex items-center gap-2">
            <Bell className="h-6 w-6" /> Notifications
          </h1>
          {unread.length > 0 && <p className="text-sm text-gray-500 mt-1">{unread.length} unread</p>}
        </div>
        {unread.length > 0 && <MarkAllReadButton userId={user.id} />}
      </div>

      {!notifications || notifications.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
          <Bell className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="font-heading font-semibold text-gray-700">All caught up!</p>
          <p className="text-sm text-gray-500 mt-1">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n: any) => (
            <Link key={n.id} href={n.link || '/transactions'}>
              <Card
                padding="sm"
                className={`cursor-pointer hover:border-[#3049C7] transition-colors ${!n.read_at ? 'border-l-4 border-l-[#3049C7] bg-blue-50/30' : ''}`}
              >
                <div className="flex items-start gap-3">
                  {!n.read_at && <div className="w-2 h-2 bg-[#3049C7] rounded-full mt-1.5 shrink-0" />}
                  <div className="flex-1">
                    <p className={`text-sm ${!n.read_at ? 'font-semibold text-[#252A36]' : 'text-gray-700'}`}>{n.message}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatRelativeDate(n.created_at)}</p>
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
