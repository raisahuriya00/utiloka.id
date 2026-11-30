'use client'
// src/components/layout/Navbar.tsx
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import {
  Search, Bell, User, Menu, X, ShoppingBag, LogOut, Settings,
  Heart, FileText, Package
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
              role: 'user',
              created_at: '',
              updated_at: '',
            })
          }
          return
        }
      } catch {
        // fallback to supabase
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setUser({ id: user.id, email: user.email! })
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', user.id)
          .single()
        if (data) setProfile(data)

        // Get unread notifications
        const { count } = await supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .is('read_at', null)
        setUnreadCount(count || 0)
      }
    }
    getUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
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
    }
  }

  const navLinks = [
    { href: '/shop', label: 'Shop' },
    { href: '/shop?type=BORROW', label: 'Borrow' },
    { href: '/shop?type=RENT', label: 'Rent' },
    { href: '/#how-it-works', label: 'How It Works' },
    { href: '/#about', label: 'About' },
  ]

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 font-heading font-bold text-xl text-[#252A36] shrink-0">
            <div className="w-8 h-8 bg-[#3049C7] rounded-lg flex items-center justify-center text-white text-sm font-bold">U</div>
            <span>Utiloka</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'text-sm font-medium transition-colors hover:text-[#3049C7]',
                  pathname === link.href ? 'text-[#3049C7]' : 'text-gray-600'
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Search + User */}
          <div className="hidden md:flex items-center gap-3">
            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search for anything..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl w-48 focus:w-64 focus:outline-none focus:ring-2 focus:ring-[#3049C7] transition-all"
              />
            </form>

            {user ? (
              <div className="flex items-center gap-2">
                <Link href="/notifications" className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors">
                  <Bell className="h-5 w-5 text-gray-600" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 h-4 w-4 bg-[#F08062] rounded-full text-white text-xs flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                <div className="relative">
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt={profile.display_name || ''} className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      <div className="w-8 h-8 bg-[#D8F36A] rounded-full flex items-center justify-center text-xs font-bold text-[#252A36]">
                        {profile?.display_name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                      </div>
                    )}
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-lg border border-gray-100 py-2 z-50">
                      <div className="px-4 py-2 border-b border-gray-100">
                        <p className="font-semibold text-sm text-[#252A36]">{profile?.display_name || 'User'}</p>
                        <p className="text-xs text-gray-500 truncate">{user.email}</p>
                      </div>
                      <Link href="/profile" className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50 transition-colors" onClick={() => setIsUserMenuOpen(false)}>
                        <User className="h-4 w-4" /> My Profile
                      </Link>
                      <Link href="/my-listings" className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50 transition-colors" onClick={() => setIsUserMenuOpen(false)}>
                        <Package className="h-4 w-4" /> My Listings
                      </Link>
                      <Link href="/transactions" className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50 transition-colors" onClick={() => setIsUserMenuOpen(false)}>
                        <FileText className="h-4 w-4" /> Transactions
                      </Link>
                      <Link href="/wishlist" className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50 transition-colors" onClick={() => setIsUserMenuOpen(false)}>
                        <Heart className="h-4 w-4" /> Wishlist
                      </Link>
                      <div className="border-t border-gray-100 mt-2 pt-2">
                        <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors w-full">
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
              <div className="flex items-center gap-2">
                <Link href="/login">
                  <Button variant="ghost" size="sm">Sign In</Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-3">
          <form onSubmit={handleSearch}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3049C7]"
              />
            </div>
          </form>

          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block py-2 text-sm font-medium text-gray-700 hover:text-[#3049C7]"
              onClick={() => setIsMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}

          {user ? (
            <div className="pt-3 border-t border-gray-100 space-y-2">
              <Link href="/profile" className="block py-2 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>My Profile</Link>
              <Link href="/my-listings" className="block py-2 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>My Listings</Link>
              <Link href="/transactions" className="block py-2 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>Transactions</Link>
              <Link href="/wishlist" className="block py-2 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>Wishlist</Link>
              <Link href="/listings/new" onClick={() => setIsMenuOpen(false)}>
                <Button className="w-full" size="sm">Start Listing</Button>
              </Link>
              <button onClick={handleLogout} className="text-sm text-red-600 w-full text-left py-2">Sign Out</button>
            </div>
          ) : (
            <div className="pt-3 border-t border-gray-100 flex gap-2">
              <Link href="/login" className="flex-1" onClick={() => setIsMenuOpen(false)}>
                <Button variant="outline" className="w-full" size="sm">Sign In</Button>
              </Link>
              <Link href="/register" className="flex-1" onClick={() => setIsMenuOpen(false)}>
                <Button className="w-full" size="sm">Get Started</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Overlay for user menu */}
      {isUserMenuOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
      )}
    </nav>
  )
}
