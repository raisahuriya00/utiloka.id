'use client'
// src/components/shop/ShopFilters.tsx
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { X, Filter } from 'lucide-react'
import { CATEGORIES } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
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
        <h4 className="font-semibold text-sm text-[#252A36] mb-3">Transaction Type</h4>
        <div className="space-y-2">
          {['', 'BORROW', 'RENT', 'BUY'].map((type) => (
            <label key={type} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="type"
                checked={currentFilters.type === type || (!currentFilters.type && type === '')}
                onChange={() => router.push(buildUrl({ type: type as ListingFilters['type'] }))}
                className="text-[#3049C7]"
              />
              <span className="text-sm text-gray-700">{type || 'All Types'}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Condition */}
      <div>
        <h4 className="font-semibold text-sm text-[#252A36] mb-3">Condition</h4>
        <div className="space-y-2">
          {[
            { value: '', label: 'Any' },
            { value: 'NEW', label: 'New' },
            { value: 'LIKE_NEW', label: 'Like New' },
            { value: 'GOOD', label: 'Good' },
            { value: 'FAIR', label: 'Fair' },
          ].map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="condition"
                checked={currentFilters.condition === value || (!currentFilters.condition && value === '')}
                onChange={() => router.push(buildUrl({ condition: value as ListingFilters['condition'] }))}
                className="text-[#3049C7]"
              />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div>
        <h4 className="font-semibold text-sm text-[#252A36] mb-3">Category</h4>
        <div className="space-y-1">
          <Link
            href={buildUrl({ category: undefined })}
            className={`block text-sm py-1 px-2 rounded-lg transition-colors ${!currentFilters.category ? 'bg-[#3049C7] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            All Categories
          </Link>
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={buildUrl({ category: cat.slug })}
              className={`flex items-center gap-2 text-sm py-1 px-2 rounded-lg transition-colors ${currentFilters.category === cat.slug ? 'bg-[#3049C7] text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <span>{cat.icon}</span>
              {cat.name}
            </Link>
          ))}
        </div>
      </div>

      {/* Clear */}
      {(currentFilters.type || currentFilters.condition || currentFilters.category) && (
        <Link href="/shop" className="flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium">
          <X className="h-4 w-4" /> Clear All Filters
        </Link>
      )}
    </div>
  )

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setOpen(!open)}
        className="lg:hidden flex items-center gap-2 text-sm font-medium bg-white border border-gray-200 rounded-xl px-4 py-2.5 w-full mb-4"
      >
        <Filter className="h-4 w-4" /> Filters
      </button>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="relative ml-auto w-72 bg-white h-full overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading font-bold">Filters</h3>
              <button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <FilterPanel />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <Card className="hidden lg:block sticky top-20">
        <h3 className="font-heading font-bold text-sm mb-4 flex items-center gap-2">
          <Filter className="h-4 w-4" /> Filters
        </h3>
        <FilterPanel />
      </Card>
    </>
  )
}
