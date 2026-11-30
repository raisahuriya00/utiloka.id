// src/app/(main)/shop/page.tsx
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getAllCatalogListings } from '@/lib/dev-store'
import { SAMPLE_LISTINGS } from '@/lib/sample-listings'
import ListingCard from '@/components/listings/ListingCard'
import ShopFilters from '@/components/shop/ShopFilters'
import ShopSortSelect from '@/components/shop/ShopSortSelect'
import { Package } from 'lucide-react'
import type { Listing, ListingFilters } from '@/lib/types'
import Button from '@/components/ui/Button'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

interface ShopPageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>
}

function getMinOfferPrice(listing: Listing): number {
  const active = (listing.listing_offers || []).filter((o) => o.is_active)
  if (active.length === 0) return Number.MAX_SAFE_INTEGER
  const prices = active.map((o) => (o.type === 'BORROW' ? 0 : o.price ?? Number.MAX_SAFE_INTEGER))
  return Math.min(...prices)
}

function applyFiltersAndSort(listings: Listing[], filters: ListingFilters): Listing[] {
  let result = [...listings]

  if (filters.search) {
    const q = filters.search.toLowerCase()
    result = result.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.general_location.toLowerCase().includes(q)
    )
  }

  if (filters.category) {
    result = result.filter((l) => l.categories?.slug === filters.category)
  }

  if (filters.type) {
    result = result.filter((l) =>
      l.listing_offers?.some((o) => o.type === filters.type && o.is_active)
    )
  }

  if (filters.condition) {
    result = result.filter((l) => l.condition === filters.condition)
  }

  if (filters.location) {
    const loc = filters.location.toLowerCase()
    result = result.filter((l) => l.general_location.toLowerCase().includes(loc))
  }

  if (filters.sortBy === 'price_asc') {
    result.sort((a, b) => getMinOfferPrice(a) - getMinOfferPrice(b))
  } else if (filters.sortBy === 'price_desc') {
    result.sort((a, b) => getMinOfferPrice(b) - getMinOfferPrice(a))
  } else {
    result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }

  return result
}

async function getListings(filters: ListingFilters): Promise<{ data: Listing[]; total: number; usingFallback: boolean }> {
  const supabaseReady = isSupabaseConfigured()

  if (!supabaseReady) {
    const filtered = applyFiltersAndSort(getAllCatalogListings(), filters)
    return { data: filtered, total: filtered.length, usingFallback: true }
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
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

    if (error) {
      const filtered = applyFiltersAndSort(SAMPLE_LISTINGS, filters)
      return { data: filtered, total: filtered.length, usingFallback: true }
    }

    const dbListings = (data as Listing[]) || []
    const combined = dbListings.length > 0 ? dbListings : SAMPLE_LISTINGS
    const filtered = applyFiltersAndSort(combined, filters)
    return { data: filtered, total: filtered.length, usingFallback: dbListings.length === 0 }
  } catch {
    const filtered = applyFiltersAndSort(getAllCatalogListings(), filters)
    return { data: filtered, total: filtered.length, usingFallback: true }
  }
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams
  const filters: ListingFilters = {
    search: params.search,
    category: params.category,
    type: params.type as ListingFilters['type'],
    condition: params.condition as ListingFilters['condition'],
    location: params.location,
    sortBy: (params.sort as ListingFilters['sortBy']) || 'newest',
    page: params.page ? parseInt(params.page) : 1,
    pageSize: 24,
  }

  const { data: listings, total, usingFallback } = await getListings(filters)
  const hasFilters = !!(filters.search || filters.category || filters.type || filters.condition || filters.location)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">
            {filters.search ? `Results for "${filters.search}"` : 'Browse Everything'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">{total} item{total === 1 ? '' : 's'} available</p>
        </div>
        <Link href="/listings/new">
          <Button size="sm">Start Listing ✦</Button>
        </Link>
      </div>

      {usingFallback && (
        <div className="mb-6 rounded-2xl bg-white border border-[#3049C7]/20 px-4 py-3 text-xs text-gray-600 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[#3049C7]">Development Mode:</strong> Listings marked{' '}
            <span className="inline-block bg-[#252A36] text-[#D8F36A] text-[10px] font-semibold px-1.5 py-0.5 rounded-full uppercase">Sample</span>{' '}
            are demo items. User-created listings are saved separately.
          </span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar Filters */}
        <aside className="lg:w-64 shrink-0">
          <Suspense fallback={<div className="animate-pulse bg-white rounded-2xl h-96" />}>
            <ShopFilters currentFilters={filters} />
          </Suspense>
        </aside>

        {/* Results */}
        <div className="flex-1">
          {/* Sort bar */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-gray-500">{listings.length} item{listings.length === 1 ? '' : 's'} shown</span>
            <ShopSortSelect
              currentSort={filters.sortBy || 'newest'}
              search={filters.search}
              category={filters.category}
              type={filters.type}
              condition={filters.condition}
              location={filters.location}
            />
          </div>

          {listings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {listings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
              <Package className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <p className="font-heading font-semibold text-gray-700 mb-2">
                {hasFilters ? 'No items match your filters' : 'No listings yet'}
              </p>
              <p className="text-sm text-gray-500 mb-6">
                {hasFilters ? 'Try adjusting your search or filters.' : 'Be the first to list something!'}
              </p>
              {hasFilters ? (
                <Link href="/shop">
                  <Button variant="outline">Clear Filters</Button>
                </Link>
              ) : (
                <Link href="/listings/new">
                  <Button>Start Listing</Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
