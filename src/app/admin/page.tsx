// src/app/admin/page.tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card } from '@/components/ui/Card'
import { Users, Package, Flag, FileText } from 'lucide-react'

export default async function AdminDashboard() {
  const supabase = await createClient()

  const [
    { count: totalUsers },
    { count: totalListings },
    { count: totalTransactions },
    { count: openReports },
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('listings').select('*', { count: 'exact', head: true }).eq('status', 'PUBLISHED'),
    supabase.from('transactions').select('*', { count: 'exact', head: true }),
    supabase.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'OPEN'),
  ])

  const stats = [
    { label: 'Total Users', value: totalUsers || 0, icon: Users, color: 'text-blue-600 bg-blue-50', href: '/admin/users' },
    { label: 'Published Listings', value: totalListings || 0, icon: Package, color: 'text-green-600 bg-green-50', href: '/admin/listings' },
    { label: 'All Transactions', value: totalTransactions || 0, icon: FileText, color: 'text-purple-600 bg-purple-50', href: '/transactions' },
    { label: 'Open Reports', value: openReports || 0, icon: Flag, color: 'text-red-600 bg-red-50', href: '/admin/reports' },
  ]

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8">Dashboard Overview</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:border-[#3049C7] transition-colors cursor-pointer">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color} mb-3`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <p className="font-heading font-bold text-2xl text-[#252A36]">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
            </Card>
          </Link>
        ))}
      </div>

      {openReports && openReports > 0 ? (
        <Card className="border-orange-200 bg-orange-50">
          <p className="font-semibold text-orange-800 flex items-center gap-2">
            <Flag className="h-4 w-4" /> {openReports} open report{openReports !== 1 ? 's' : ''} need attention
          </p>
          <Link href="/admin/reports" className="text-sm text-orange-700 underline mt-1 inline-block">Review reports →</Link>
        </Card>
      ) : null}
    </div>
  )
}
