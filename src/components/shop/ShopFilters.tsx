'use client'
// src/components/shop/ShopFilters.tsx
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { X, Filter } from 'lucide-react'
import { CATEGORIES } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import type { ListingFilters } from '@/lib/types'
import { useState } from 'react'

interface ShopFiltersProps {
  currentFilters: ListingFilters
}

export default function ShopFilters({ currentFilters }: ShopFiltersProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const buildUrl = (updates: Partial<ListingFilters>) => {
    const params = new URLSearchParams()
    const merged = { ...currentFilters, ...updates, page: 1 }
    if (merged.search) params.set('search', merged.search)
    if (merged.category) params.set('category', merged.category)
    if (merged.type) params.set('type', merged.type)
    if (merged.condition) params.set('condition', merged.condition)
    if (merged.location) params.set('location', merged.location)
    if (merged.sortBy) params.set('sort', merged.sortBy)
    return `/shop?${params.toString()}`
  }

  const FilterPanel = () => (
    <div className="space-y-6">
      {/* Type */}
      <div>
        <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-[#5E6472] mb-3">
          Offer Type
        </h4>
        <div className="space-y-2">
          {[
            { value: '', label: 'All Options' },
            { value: 'BORROW', label: 'Borrow (Free)' },
            { value: 'RENT', label: 'Rent (Short-term)' },
            { value: 'BUY', label: 'Buy (Pre-loved)' },
          ].map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 cursor-pointer text-sm text-[#252A36]">
              <input
                type="radio"
                name="type"
                checked={currentFilters.type === value || (!currentFilters.type && value === '')}
                onChange={() => {
                  setOpen(false)
                  router.push(buildUrl({ type: (value || undefined) as ListingFilters['type'] }))
                }}
                className="accent-[#3049C7]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Condition */}
      <div>
        <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-[#5E6472] mb-3">
          Condition
        </h4>
        <div className="space-y-2">
          {[
            { value: '', label: 'Any Condition' },
            { value: 'NEW', label: 'New' },
            { value: 'LIKE_NEW', label: 'Like New' },
            { value: 'GOOD', label: 'Good' },
            { value: 'FAIR', label: 'Fair' },
          ].map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 cursor-pointer text-sm text-[#252A36]">
              <input
                type="radio"
                name="condition"
                checked={currentFilters.condition === value || (!currentFilters.condition && value === '')}
                onChange={() => {
                  setOpen(false)
                  router.push(buildUrl({ condition: (value || undefined) as ListingFilters['condition'] }))
                }}
                className="accent-[#3049C7]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div>
        <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-[#5E6472] mb-3">
          Category
        </h4>
        <div className="space-y-1">
          <Link
            href={buildUrl({ category: undefined })}
            onClick={() => setOpen(false)}
            className={`block text-sm py-1.5 px-2.5 rounded-lg transition-colors ${
              !currentFilters.category
                ? 'bg-[#3049C7] text-white font-medium'
                : 'text-[#4B505C] hover:bg-[#F7F1E7]'
            }`}
          >
            All Categories
          </Link>
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={buildUrl({ category: cat.slug })}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2 text-sm py-1.5 px-2.5 rounded-lg transition-colors ${
                currentFilters.category === cat.slug
                  ? 'bg-[#3049C7] text-white font-medium'
                  : 'text-[#4B505C] hover:bg-[#F7F1E7]'
              }`}
            >
              <CategoryIcon iconKey={cat.slug} className="h-3.5 w-3.5 shrink-0" />
              <span>{cat.name}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Clear */}
      {(currentFilters.type || currentFilters.condition || currentFilters.category || currentFilters.search) && (
        <Link
          href="/shop"
          onClick={() => setOpen(false)}
          className="flex items-center gap-1.5 text-xs text-[#D94E34] hover:underline font-semibold pt-2 border-t border-[#F0EAE0]"
        >
          <X className="h-3.5 w-3.5" /> Clear All Filters
        </Link>
      )}
    </div>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="lg:hidden flex items-center justify-center gap-2 text-sm font-medium bg-white border border-[#E5DDD0] rounded-lg px-4 py-2 w-full mb-4"
      >
        <Filter className="h-4 w-4" /> Filter Results
      </button>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="relative ml-auto w-72 bg-white h-full overflow-y-auto p-6 border-l border-[#E5DDD0]">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading font-bold">Filters</h3>
              <button type="button" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterPanel />
          </div>
        </div>
      )}

      <Card className="hidden lg:block sticky top-20">
        <h3 className="font-heading font-bold text-sm mb-4 flex items-center gap-2 text-[#252A36]">
          <Filter className="h-4 w-4 text-[#3049C7]" /> Filters
        </h3>
        <FilterPanel />
      </Card>
    </>
  )
}
