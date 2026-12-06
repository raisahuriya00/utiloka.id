// src/app/admin/layout.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevUser } from '@/lib/dev-store'
import { LayoutDashboard, Users, Package, Flag, LogOut } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/admin')
    if (devUser.role !== 'admin') redirect('/')
  } else {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/admin')

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()
    if (profile?.role !== 'admin') redirect('/')
  }

  const navItems = [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard },
    { href: '/admin/reports', label: 'Disputes & Reports', icon: Flag },
    { href: '/admin/listings', label: 'Listings', icon: Package },
    { href: '/admin/users', label: 'Users', icon: Users },
  ]

  return (
    <div className="min-h-screen flex bg-[#F7F1E7]">
      <aside className="w-56 bg-[#252A36] text-white shrink-0 flex flex-col">
        <div className="p-5 border-b border-white/10">
          <Link href="/" className="flex items-center gap-2 font-heading font-bold text-lg">
            <span className="w-7 h-7 bg-[#D8F36A] rounded-lg flex items-center justify-center text-[#252A36] text-xs font-bold">
              U
            </span>
            <span>Moderator</span>
          </Link>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t border-white/10">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="h-4 w-4" /> Back to Marketplace
          </Link>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 sm:p-8">{children}</main>
    </div>
  )
}
