// src/app/(main)/page.tsx
import Link from 'next/link'
import { ArrowRight, Search, Star, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getAllCatalogListings } from '@/lib/dev-store'
import Button from '@/components/ui/Button'
import ListingCard from '@/components/listings/ListingCard'
import { CATEGORIES } from '@/lib/utils'
import type { Listing } from '@/lib/types'

async function getPopularListings(): Promise<Listing[]> {
  if (!isSupabaseConfigured()) {
    return getAllCatalogListings().slice(0, 8)
  }
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('listings')
      .select(`
        *,
        profiles(user_id, display_name, avatar_url, campus, general_location),
        categories(id, name, slug),
        listing_images(id, listing_id, image_url, sort_order),
        listing_offers(id, listing_id, type, price, price_unit, deposit_amount, terms, is_active)
      `)
      .eq('status', 'PUBLISHED')
      .order('created_at', { ascending: false })
      .limit(8)
    const rows = (data as Listing[]) || []
    return rows.length > 0 ? rows : getAllCatalogListings().slice(0, 8)
  } catch {
    return getAllCatalogListings().slice(0, 8)
  }
}

export default async function HomePage() {
  const listings = await getPopularListings()

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative bg-[#F7F1E7] pt-16 pb-24 px-4">
        {/* Decorative blobs */}
        <div className="absolute top-10 right-10 w-64 h-64 bg-[#D8F36A] rounded-full blur-3xl opacity-30 pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-48 h-48 bg-[#3049C7] rounded-full blur-3xl opacity-20 pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 bg-[#D8F36A] text-[#252A36] text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
            <span>✨</span>
            Playful Campus Supply Store
          </div>

          <h1 className="font-heading text-5xl sm:text-6xl lg:text-7xl font-bold text-[#252A36] leading-tight mb-6">
            Your Campus Store,{' '}
            <span className="relative">
              <span className="text-[#3049C7]">Reimagined.</span>
              <svg className="absolute -bottom-2 left-0 w-full" height="8" viewBox="0 0 200 8" preserveAspectRatio="none">
                <path d="M0 6 Q100 0 200 6" stroke="#D8F36A" strokeWidth="3" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="text-gray-600 text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            Find campus supplies to <strong>borrow</strong>, <strong>rent</strong>, or <strong>buy</strong> from fellow students. Have something useful? Give it a second life.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link href="/shop">
              <Button size="lg" className="gap-2 shadow-lg shadow-blue-200/50">
                Explore Now <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link href="/listings/new">
              <Button variant="secondary" size="lg" className="shadow-lg shadow-lime-200/50">
                Start Listing ✦
              </Button>
            </Link>
          </div>

          {/* Supporting tagline */}
          <div className="flex items-center justify-center gap-6 text-sm text-gray-500 font-medium">
            <span className="flex items-center gap-1.5"><span className="text-[#3049C7] font-bold">Borrow</span> for free</span>
            <span className="text-gray-200">•</span>
            <span className="flex items-center gap-1.5"><span className="text-[#3049C7] font-bold">Rent</span> affordably</span>
            <span className="text-gray-200">•</span>
            <span className="flex items-center gap-1.5"><span className="text-[#3049C7] font-bold">Buy</span> pre-loved</span>
          </div>
        </div>
      </section>

      {/* Search Bar */}
      <section className="max-w-2xl mx-auto px-4 -mt-6 relative z-20">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-2">
          <form action="/shop" method="get">
            <div className="flex items-center gap-3">
              <Search className="ml-3 h-5 w-5 text-gray-400 shrink-0" />
              <input
                name="search"
                type="text"
                placeholder="Search for anything... lab coat, calculator, camera..."
                className="flex-1 py-3 text-sm bg-transparent focus:outline-none text-[#252A36] placeholder:text-gray-400"
              />
              <button
                type="submit"
                className="shrink-0 bg-[#3049C7] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#2438a8] transition-colors"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Category Corners */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-heading font-bold text-2xl text-[#252A36]">Browse Categories</h2>
          <Link href="/shop" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:gap-2 transition-all">
            All categories <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/shop?category=${cat.slug}`}
              className="group flex flex-col items-center gap-2 p-4 bg-white rounded-2xl border border-gray-100 hover:border-[#3049C7] hover:shadow-md transition-all text-center"
            >
              <span className="text-3xl group-hover:scale-110 transition-transform">{cat.icon}</span>
              <span className="text-xs font-semibold text-[#252A36] leading-tight">{cat.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Picks */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-heading font-bold text-2xl text-[#252A36]">Popular Picks</h2>
            <p className="text-sm text-gray-500 mt-1">Fresh listings from your campus community</p>
          </div>
          <Link href="/shop" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:gap-2 transition-all">
            View all <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {listings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-200">
            <div className="text-5xl mb-4">📦</div>
            <p className="font-heading font-semibold text-gray-700 mb-2">No listings yet</p>
            <p className="text-sm text-gray-500 mb-6">Be the first to list something in your campus community!</p>
            <Link href="/listings/new">
              <Button>Start Listing</Button>
            </Link>
          </div>
        )}
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
        <div className="text-center mb-10">
          <h2 className="font-heading font-bold text-3xl text-[#252A36] mb-3">How It Works</h2>
          <p className="text-gray-500">Three easy steps to borrow, rent, or buy from campus</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              emoji: '🔍',
              title: 'Find It',
              desc: 'Search or browse listings by category, type, or location. Filter by what matters to you.',
              color: 'bg-[#3049C7]',
            },
            {
              step: '02',
              emoji: '🤝',
              title: 'Get It',
              desc: 'Send a request and agree on terms. Meet on campus for a safe handover.',
              color: 'bg-[#D8F36A]',
              textColor: 'text-[#252A36]',
            },
            {
              step: '03',
              emoji: '♻️',
              title: 'Pass It On',
              desc: 'Return borrowed/rented items. Leave a review and help build community trust.',
              color: 'bg-[#F08062]',
            },
          ].map((item) => (
            <div key={item.step} className="relative bg-white rounded-2xl p-6 border border-gray-100 shadow-sm overflow-hidden">
              <div className={`absolute top-0 right-0 w-24 h-24 ${item.color} rounded-bl-3xl opacity-10`} />
              <div className={`w-10 h-10 ${item.color} rounded-xl flex items-center justify-center ${item.textColor || 'text-white'} text-xs font-bold mb-4`}>
                {item.step}
              </div>
              <div className="text-3xl mb-3">{item.emoji}</div>
              <h3 className="font-heading font-bold text-lg text-[#252A36] mb-2">{item.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA — Become a Lister */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 mb-4">
        <div className="relative bg-[#3049C7] rounded-3xl overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-[#D8F36A] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/4 pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 p-10">
            <div>
              <div className="text-4xl mb-3">📦</div>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl text-white mb-2">
                Have something useful?
              </h2>
              <p className="text-blue-200 text-sm max-w-sm leading-relaxed">
                Give your stuff a second life. List it for borrowing, renting, or selling to fellow students.
              </p>
            </div>
            <Link href="/listings/new" className="shrink-0">
              <Button variant="secondary" size="lg" className="shadow-lg">
                Start Listing Now ✦
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Campus Community', value: '1', emoji: '🏫' },
            { label: 'Transaction Types', value: '3', emoji: '🔄' },
            { label: 'Categories', value: '7', emoji: '📂' },
            { label: 'Free to Borrow', value: '∞', emoji: '♾️' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl p-6 border border-gray-100 text-center shadow-sm">
              <div className="text-2xl mb-2">{stat.emoji}</div>
              <div className="font-heading font-bold text-2xl text-[#3049C7]">{stat.value}</div>
              <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
