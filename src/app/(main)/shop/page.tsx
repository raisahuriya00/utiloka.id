// src/app/(main)/shop/page.tsx
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getAllCatalogListings } from '@/lib/dev-store'
import { SAMPLE_LISTINGS } from '@/lib/sample-listings'
import ListingCard from '@/components/listings/ListingCard'
import ShopFilters from '@/components/shop/ShopFilters'
import ShopSortSelect from '@/components/shop/ShopSortSelect'
import { Package, Search } from 'lucide-react'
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
        l.general_location.toLowerCase().includes(q) ||
        (l.categories?.name || '').toLowerCase().includes(q)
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

async function getListings(filters: ListingFilters): Promise<{ data: Listing[]; total: number }> {
  if (!isSupabaseConfigured()) {
    const filtered = applyFiltersAndSort(getAllCatalogListings(), filters)
    return { data: filtered, total: filtered.length }
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('listings')
      .select(`
        *,
        categories(id, name, slug),
        listing_images(id, listing_id, image_url, media_type, sort_order),
        listing_offers(id, listing_id, type, price, price_unit, deposit_amount, terms, is_active)
      `)
      .eq('status', 'PUBLISHED')
      .order('created_at', { ascending: false })

    if (error) {
      const filtered = applyFiltersAndSort(SAMPLE_LISTINGS, filters)
      return { data: filtered, total: filtered.length }
    }

    let dbListings = (data as Listing[]) || []
    if (dbListings.length > 0) {
      const profileMap = await hydrateProfilesMap(
        supabase,
        dbListings.map((l) => l.owner_id)
      )
      dbListings = dbListings.map((l) => ({ ...l, profiles: profileMap[l.owner_id] }))
    }

    const combined = dbListings.length > 0 ? dbListings : SAMPLE_LISTINGS
    const filtered = applyFiltersAndSort(combined, filters)
    return { data: filtered, total: filtered.length }
  } catch {
    const filtered = applyFiltersAndSort(getAllCatalogListings(), filters)
    return { data: filtered, total: filtered.length }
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

  const { data: listings, total } = await getListings(filters)
  const hasFilters = !!(filters.search || filters.category || filters.type || filters.condition || filters.location)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 pb-5 border-b border-[#E5DDD0]">
        <div>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[#252A36]">
            {filters.search ? `Search: "${filters.search}"` : 'Campus Marketplace'}
          </h1>
          <p className="text-sm text-[#5E6472] mt-1">
            {total} item{total === 1 ? '' : 's'} available across campus
          </p>
        </div>

        <div className="flex items-center gap-3">
          <form action="/shop" method="get" className="relative">
            {filters.category && <input type="hidden" name="category" value={filters.category} />}
            {filters.type && <input type="hidden" name="type" value={filters.type} />}
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7E89]" />
            <input
              name="search"
              defaultValue={filters.search || ''}
              placeholder="Search items..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D8D0C2] rounded-lg focus:outline-none focus:border-[#3049C7] w-48 sm:w-60"
            />
          </form>
          <Link href="/listings/new">
            <Button size="sm">Start Listing</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-60 shrink-0">
          <Suspense fallback={<div className="animate-pulse bg-white rounded-xl h-80 border border-[#E5DDD0]" />}>
            <ShopFilters currentFilters={filters} />
          </Suspense>
        </aside>

        <div className="flex-1">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-[#5E6472]">
              Showing {listings.length} item{listings.length === 1 ? '' : 's'}
            </span>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {listings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-xl border border-dashed border-[#D8D0C2]">
              <Package className="h-10 w-10 mx-auto text-[#A39B8C] mb-3" />
              <p className="font-heading font-semibold text-[#252A36] mb-1">
                {hasFilters ? 'No matching items found' : 'No listings available yet'}
              </p>
              <p className="text-sm text-[#5E6472] mb-5">
                {hasFilters ? 'Try clearing or adjusting your filters.' : 'Be the first student to list an item.'}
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
