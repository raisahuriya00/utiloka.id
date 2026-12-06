// src/app/admin/page.tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevAdminStats } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { Users, Package, Flag, FileText } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminDashboard() {
  let totalUsers = 0
  let totalListings = 0
  let totalTransactions = 0
  let openReports = 0

  if (!isSupabaseConfigured()) {
    const devStats = getDevAdminStats()
    totalUsers = devStats.totalUsers
    totalListings = devStats.totalListings
    totalTransactions = devStats.totalTransactions
    openReports = devStats.openReports
  } else {
    const supabase = await createClient()
    const [u, l, t, r] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('listings').select('*', { count: 'exact', head: true }).eq('status', 'PUBLISHED'),
      supabase.from('transactions').select('*', { count: 'exact', head: true }),
      supabase.from('reports').select('*', { count: 'exact', head: true }).in('status', ['OPEN', 'UNDER_REVIEW']),
    ])
    totalUsers = u.count || 0
    totalListings = l.count || 0
    totalTransactions = t.count || 0
    openReports = r.count || 0
  }

  const stats = [
    { label: 'Total Users', value: totalUsers, icon: Users, color: 'text-[#3049C7] bg-[#3049C7]/10', href: '/admin/users' },
    { label: 'Published Listings', value: totalListings, icon: Package, color: 'text-emerald-700 bg-emerald-50', href: '/admin/listings' },
    { label: 'Transactions', value: totalTransactions, icon: FileText, color: 'text-[#252A36] bg-[#D8F36A]/50', href: '/transactions' },
    { label: 'Open Disputes / Reports', value: openReports, icon: Flag, color: 'text-[#D94E34] bg-red-50', href: '/admin/reports' },
  ]

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8">Moderation Overview</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:border-[#3049C7] transition-colors cursor-pointer">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stat.color} mb-3`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <p className="font-heading font-bold text-2xl text-[#252A36]">{stat.value}</p>
              <p className="text-xs text-[#5E6472] mt-1">{stat.label}</p>
            </Card>
          </Link>
        ))}
      </div>

      {openReports > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <p className="font-semibold text-sm text-red-900 flex items-center gap-2">
            <Flag className="h-4 w-4" /> {openReports} open report{openReports !== 1 ? 's' : ''} awaiting neutral review
          </p>
          <Link href="/admin/reports" className="text-xs text-red-800 font-semibold underline mt-1.5 inline-block">
            Inspect evidence and reports →
          </Link>
        </Card>
      )}
    </div>
  )
}
