'use client'
// src/components/listings/WishlistButton.tsx
import { Heart } from 'lucide-react'
import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'

interface WishlistButtonProps {
  listingId: string
  size?: 'sm' | 'md'
}

export default function WishlistButton({ listingId, size = 'sm' }: WishlistButtonProps) {
  const [isSaved, setIsSaved] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    const checkWishlist = async () => {
      try {
        const res = await fetch(`/api/wishlist/${encodeURIComponent(listingId)}`)
        if (!res.ok) return
        const json = await res.json()
        if (active) {
          setAuthenticated(Boolean(json.authenticated))
          setIsSaved(Boolean(json.saved))
        }
      } catch {
        // ignore
      }
    }
    checkWishlist()
    return () => {
      active = false
    }
  }, [listingId])

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!authenticated) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`
      return
    }

    setLoading(true)
    try {
      if (isSaved) {
        const res = await fetch(`/api/wishlist/${encodeURIComponent(listingId)}`, {
          method: 'DELETE',
        })
        if (res.ok) setIsSaved(false)
      } else {
        const res = await fetch('/api/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listing_id: listingId }),
        })
        if (res.ok) setIsSaved(true)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={cn(
        'rounded-lg bg-white/90 border border-[#E5DDD0] transition-colors hover:border-[#252A36]',
        size === 'sm' ? 'p-1.5' : 'p-2',
        loading && 'opacity-50 cursor-not-allowed'
      )}
      title={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
    >
      <Heart
        className={cn(
          'transition-colors',
          size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
          isSaved ? 'fill-[#F08062] text-[#F08062]' : 'text-[#5E6472]'
        )}
      />
    </button>
  )
}
