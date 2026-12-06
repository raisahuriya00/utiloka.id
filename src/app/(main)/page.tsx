// src/app/(main)/page.tsx
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  Search,
  ChevronRight,
  ShieldCheck,
  FileCheck2,
  Camera,
  Truck,
  Sparkles,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getAllCatalogListings } from '@/lib/dev-store'
import Button from '@/components/ui/Button'
import ListingCard from '@/components/listings/ListingCard'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { CATEGORIES } from '@/lib/utils'
import type { Listing } from '@/lib/types'

export const dynamic = 'force-dynamic'

async function getHomepageListings(): Promise<Listing[]> {
  if (!isSupabaseConfigured()) {
    return getAllCatalogListings()
  }
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('listings')
      .select(`
        *,
        categories(id, name, slug),
        listing_images(id, listing_id, image_url, media_type, sort_order),
        listing_offers(id, listing_id, type, price, price_unit, deposit_amount, terms, is_active)
      `)
      .eq('status', 'PUBLISHED')
      .order('created_at', { ascending: false })
      .limit(24)
    let rows = (data as Listing[]) || []
    if (rows.length > 0) {
      const profileMap = await hydrateProfilesMap(
        supabase,
        rows.map((l) => l.owner_id)
      )
      rows = rows.map((l) => ({ ...l, profiles: profileMap[l.owner_id] }))
      return rows
    }
    return getAllCatalogListings()
  } catch {
    return getAllCatalogListings()
  }
}

export default async function HomePage() {
  const allListings = await getHomepageListings()

  const recentlyAdded = [...allListings]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4)

  // Popular Picks: listings with multiple offers or high-demand categories
  const popularPicks = [...allListings]
    .sort((a, b) => (b.listing_offers?.length || 0) - (a.listing_offers?.length || 0))
    .slice(0, 4)

  // Recommended: prioritize free-to-borrow & affordable student gear not already in popularPicks
  const popularIds = new Set(popularPicks.map((l) => l.id))
  const recommended = [
    ...allListings.filter(
      (l) => !popularIds.has(l.id) && l.listing_offers?.some((o) => o.type === 'BORROW' && o.is_active)
    ),
    ...allListings.filter((l) => !popularIds.has(l.id)),
  ].slice(0, 4)

  const heroPhotos = [
    { src: '/images/products/calculator.jpg', label: 'Casio fx-991EX' },
    { src: '/images/products/lab-coat.jpg', label: 'Lab Coats' },
    { src: '/images/products/headphones.jpg', label: 'Study Audio' },
    { src: '/images/products/tripod-light.jpg', label: 'Media Gear' },
  ]

  return (
    <div className="bg-[#F7F1E7]">
      {/* Hero Section */}
      <section className="border-b border-[#E5DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 bg-[#D8F36A] text-[#252A36] text-xs font-semibold px-3 py-1 rounded-md">
                <Sparkles className="h-3.5 w-3.5" />
                Campus Supply Marketplace
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-[#252A36] leading-[1.08]">
                Borrow, rent, or buy campus essentials{' '}
                <span className="text-[#3049C7]">from students nearby.</span>
              </h1>

              <p className="text-[#4B505C] text-base sm:text-lg max-w-xl leading-relaxed">
                Lab coats, scientific calculators, textbooks, audio gear, and kost essentials — backed by two-party digital agreements and handover documentation.
              </p>

              {/* Integrated Search Bar */}
              <form action="/shop" method="get" className="max-w-xl">
                <div className="flex items-center bg-white rounded-xl border border-[#D8D0C2] p-1.5 focus-within:border-[#3049C7] transition-colors">
                  <Search className="ml-3 h-4 w-4 text-[#7A7E89] shrink-0" />
                  <input
                    name="search"
                    type="text"
                    placeholder="Search lab coat, calculator, caliper, headphones..."
                    className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none text-[#252A36] placeholder:text-[#8E929B]"
                  />
                  <Button type="submit" size="md">
                    Search
                  </Button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/shop">
                  <Button size="lg" className="gap-2">
                    Explore Catalog <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/listings/new">
                  <Button variant="secondary" size="lg">
                    Start Listing
                  </Button>
                </Link>
                <Link href="/disputes" className="text-xs font-semibold text-[#5E6472] hover:text-[#3049C7] px-2 py-1">
                  Trust &amp; Safety Guide →
                </Link>
              </div>
            </div>

            {/* Real Product Photography Grid */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {heroPhotos.map((item) => (
                <Link
                  key={item.src}
                  href="/shop"
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#EFE9DE]"
                >
                  <Image
                    src={item.src}
                    alt={item.label}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    sizes="(max-width: 1024px) 50vw, 240px"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#252A36]/75 via-[#252A36]/20 to-transparent px-3 py-2">
                    <span className="text-xs font-medium text-white">{item.label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Category Navigation */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#252A36]">Browse by Category</h2>
            <p className="text-xs text-[#5E6472] mt-0.5">Find supplies organized by campus need</p>
          </div>
          <Link href="/shop" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:underline">
            View all <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/shop?category=${cat.slug}`}
              className="group flex flex-col items-start gap-2.5 p-4 bg-white rounded-xl border border-[#E5DDD0] hover:border-[#3049C7] transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-[#F7F1E7] group-hover:bg-[#3049C7] group-hover:text-white text-[#252A36] flex items-center justify-center transition-colors">
                <CategoryIcon iconKey={cat.slug} className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#252A36] leading-tight">{cat.name}</p>
                <p className="text-[11px] text-[#7A7E89] mt-0.5 line-clamp-1">{cat.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Picks */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#252A36]">Popular Picks</h2>
            <p className="text-xs text-[#5E6472] mt-0.5">Student essentials available to borrow, rent, or buy</p>
          </div>
          <Link href="/shop" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:underline">
            Explore shop <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {popularPicks.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* Recently Added */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#252A36]">Recently Added</h2>
            <p className="text-xs text-[#5E6472] mt-0.5">Newest listings from campus owners</p>
          </div>
          <Link href="/shop?sort=newest" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:underline">
            See newest <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recentlyAdded.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* Recommended Items */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#252A36]">Recommended for Students</h2>
            <p className="text-xs text-[#5E6472] mt-0.5">Borrow for free or rent short-term for practicums &amp; exams</p>
          </div>
          <Link href="/shop?type=BORROW" className="text-sm text-[#3049C7] font-semibold flex items-center gap-1 hover:underline">
            Free to borrow <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommended.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* How It Works & Trust Architecture */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="bg-white rounded-2xl border border-[#E5DDD0] p-6 sm:p-10">
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#3049C7]">
              Built for Campus Trust
            </span>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#252A36] mt-1">
              Every exchange follows clear, two-party checkpoints.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                icon: FileCheck2,
                title: 'Digital Agreement',
                desc: 'Both parties review and approve an immutable snapshot of condition, accessories, dates, deposit, and handover terms.',
              },
              {
                step: '02',
                icon: ShieldCheck,
                title: 'Payment Verification',
                desc: 'Upload private payment proof when applicable. The receiving party manually verifies funds before proceeding.',
              },
              {
                step: '03',
                icon: Camera,
                title: 'Before & After Media',
                desc: 'Document item condition with photos, videos, and checklists before handover, upon receiving, and at return.',
              },
              {
                step: '04',
                icon: Truck,
                title: 'Flexible Handover',
                desc: 'Meet at public campus locations, self pick-up, or arrange delivery with GoSend, GrabExpress, Lalamove, JNE, J&T, or Paxel.',
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div key={item.step} className="p-4 rounded-xl bg-[#F7F1E7]/70 border border-[#E5DDD0]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="w-8 h-8 rounded-lg bg-[#3049C7] text-white flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-heading font-bold text-[#7A7E89]">{item.step}</span>
                  </div>
                  <h3 className="font-heading font-semibold text-sm text-[#252A36] mb-1.5">{item.title}</h3>
                  <p className="text-xs text-[#5E6472] leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA — Become a Lister */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="bg-[#3049C7] rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="inline-block bg-[#D8F36A] text-[#252A36] text-[11px] font-semibold px-2.5 py-0.5 rounded mb-3">
              List Your Gear
            </span>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-white mb-2">
              Finished your lab module or semester?
            </h2>
            <p className="text-blue-100 text-sm max-w-xl leading-relaxed">
              List lab coats, calculators, textbooks, or dorm appliances once and offer Borrow, Rent, or Buy options on the same item.
            </p>
          </div>
          <Link href="/listings/new" className="shrink-0">
            <Button variant="secondary" size="lg">
              Start Listing Now <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
