'use client'
// src/components/shop/ShopSortSelect.tsx
import { useRouter } from 'next/navigation'

interface ShopSortSelectProps {
  currentSort: string
  search?: string
  category?: string
  type?: string
  condition?: string
  location?: string
}

export default function ShopSortSelect({
  currentSort,
  search,
  category,
  type,
  condition,
  location,
}: ShopSortSelectProps) {
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (category) params.set('category', category)
    if (type) params.set('type', type)
    if (condition) params.set('condition', condition)
    if (location) params.set('location', location)
    params.set('sort', e.target.value)
    router.push(`/shop?${params.toString()}`)
  }

  return (
    <select
      name="sort"
      value={currentSort}
      onChange={handleChange}
      className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#3049C7]"
    >
      <option value="newest">Newest First</option>
      <option value="price_asc">Price: Low to High</option>
      <option value="price_desc">Price: High to Low</option>
    </select>
  )
}
