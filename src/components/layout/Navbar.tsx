'use client'
// src/components/layout/Navbar.tsx
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import {
  Search,
  Bell,
  User,
  Menu,
  X,
  LogOut,
  Heart,
  FileText,
  Package,
  ShieldAlert,
  LayoutDashboard,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import Button from '@/components/ui/Button'
import type { Profile } from '@/lib/types'

export default function Navbar() {
  const pathname = usePathname()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [user, setUser] = useState<{ id: string; email: string } | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)

  const supabase = createClient()

  useEffect(() => {
    const getUser = async () => {
      try {
        const res = await fetch('/api/dev-auth')
        const devData = await res.json()
        if (devData.enabled) {
          if (devData.user) {
            setUser({ id: devData.user.id, email: devData.user.email })
            setProfile({
              user_id: devData.user.id,
              display_name: devData.user.display_name,
              avatar_url: null,
              bio: null,
              campus: devData.user.campus,
              general_location: devData.user.campus,
              role: devData.user.role || 'user',
              created_at: '',
              updated_at: '',
            })
            const notifRes = await fetch('/api/notifications')
            if (notifRes.ok) {
              const notifJson = await notifRes.json()
              const unread = (notifJson.data || []).filter((n: { read_at: string | null }) => !n.read_at)
              setUnreadCount(unread.length)
            }
          }
          return
        }
      } catch {
        // fallback to supabase
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        setUser({ id: user.id, email: user.email! })
        const { data } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
        if (data) setProfile(data)

        const { count } = await supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .is('read_at', null)
        setUnreadCount(count || 0)
      }
    }
    getUser()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email! })
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const handleLogout = async () => {
    await fetch('/api/dev-auth', { method: 'DELETE' }).catch(() => {})
    await supabase.auth.signOut().catch(() => {})
    window.location.href = '/'
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      window.location.href = `/shop?search=${encodeURIComponent(searchQuery.trim())}`
    } else {
      window.location.href = '/shop'
    }
  }

  const navLinks = [
    { href: '/shop', label: 'Shop' },
    { href: '/shop?type=BORROW', label: 'Borrow' },
    { href: '/shop?type=RENT', label: 'Rent' },
    { href: '/shop?type=BUY', label: 'Buy' },
    { href: '/disputes', label: 'Trust & Safety' },
  ]

  return (
    <nav className="sticky top-0 z-50 bg-[#F7F1E7]/95 backdrop-blur-sm border-b border-[#E5DDD0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-heading font-bold text-lg text-[#252A36] shrink-0">
            <span className="w-8 h-8 bg-[#3049C7] rounded-lg flex items-center justify-center text-[#D8F36A] text-sm font-bold">
              U
            </span>
            <span>Utiloka</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden lg:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'text-sm font-medium transition-colors hover:text-[#3049C7] whitespace-nowrap',
                  pathname === link.href ? 'text-[#3049C7] font-semibold' : 'text-[#4B505C]'
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Search + User */}
          <div className="hidden md:flex items-center gap-3 flex-1 justify-end max-w-md">
            <form onSubmit={handleSearch} className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7E89]" />
              <input
                type="text"
                placeholder="Search lab coat, calculator..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#DED5C6] rounded-lg focus:outline-none focus:border-[#3049C7] transition-colors text-[#252A36] placeholder:text-[#8E929B]"
              />
            </form>

            {user ? (
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/notifications"
                  className="relative p-2 rounded-lg hover:bg-[#EAE3D5] transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4 text-[#252A36]" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 h-4 w-4 bg-[#F08062] rounded-full text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 p-1 rounded-lg hover:bg-[#EAE3D5] transition-colors cursor-pointer"
                    aria-label="Account menu"
                  >
                    {profile?.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt={profile.display_name || ''}
                        className="w-8 h-8 rounded-lg object-cover border border-[#E5DDD0]"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-[#D8F36A] rounded-lg flex items-center justify-center text-xs font-bold text-[#252A36]">
                        {profile?.display_name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                      </div>
                    )}
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#E5DDD0] py-1.5 z-50">
                      <div className="px-4 py-2.5 border-b border-[#F0EAE0]">
                        <p className="font-semibold text-sm text-[#252A36] truncate">
                          {profile?.display_name || 'Student'}
                        </p>
                        <p className="text-xs text-[#7A7E89] truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#252A36] hover:bg-[#F7F1E7] transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <User className="h-4 w-4 text-[#5E6472]" /> My Profile & Trust
                      </Link>
                      <Link
                        href="/my-listings"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#252A36] hover:bg-[#F7F1E7] transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Package className="h-4 w-4 text-[#5E6472]" /> My Listings
                      </Link>
                      <Link
                        href="/transactions"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#252A36] hover:bg-[#F7F1E7] transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <FileText className="h-4 w-4 text-[#5E6472]" /> Transactions
                      </Link>
                      <Link
                        href="/wishlist"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#252A36] hover:bg-[#F7F1E7] transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Heart className="h-4 w-4 text-[#5E6472]" /> Wishlist
                      </Link>
                      <Link
                        href="/disputes"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#252A36] hover:bg-[#F7F1E7] transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <ShieldAlert className="h-4 w-4 text-[#5E6472]" /> Dispute Center
                      </Link>
                      {profile?.role === 'admin' && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#3049C7] font-medium hover:bg-[#F7F1E7] transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <LayoutDashboard className="h-4 w-4" /> Admin Console
                        </Link>
                      )}
                      <div className="border-t border-[#F0EAE0] mt-1.5 pt-1.5">
                        <button
                          onClick={handleLogout}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#D94E34] hover:bg-red-50 transition-colors w-full text-left cursor-pointer"
                        >
                          <LogOut className="h-4 w-4" /> Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <Link href="/listings/new">
                  <Button size="sm">Start Listing</Button>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-[#EAE3D5] transition-colors"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-[#E5DDD0] bg-white px-4 py-4 space-y-3">
          <form onSubmit={handleSearch}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7E89]" />
              <input
                type="text"
                placeholder="Search items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-[#F7F1E7] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#3049C7]"
              />
            </div>
          </form>

          <div className="space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block py-2 text-sm font-medium text-[#252A36] hover:text-[#3049C7]"
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {user ? (
            <div className="pt-3 border-t border-[#F0EAE0] space-y-1.5">
              <Link href="/profile" className="block py-1.5 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
                My Profile & Trust
              </Link>
              <Link href="/my-listings" className="block py-1.5 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
                My Listings
              </Link>
              <Link href="/transactions" className="block py-1.5 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
                Transactions
              </Link>
              <Link href="/wishlist" className="block py-1.5 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
                Wishlist
              </Link>
              <Link href="/notifications" className="block py-1.5 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </Link>
              <Link href="/listings/new" className="block pt-2" onClick={() => setIsMenuOpen(false)}>
                <Button className="w-full" size="sm">
                  Start Listing
                </Button>
              </Link>
              <button onClick={handleLogout} className="text-sm text-[#D94E34] w-full text-left py-2">
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-3 border-t border-[#F0EAE0] flex gap-2">
              <Link href="/login" className="flex-1" onClick={() => setIsMenuOpen(false)}>
                <Button variant="outline" className="w-full" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link href="/register" className="flex-1" onClick={() => setIsMenuOpen(false)}>
                <Button className="w-full" size="sm">
                  Get Started
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {isUserMenuOpen && <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />}
    </nav>
  )
}
