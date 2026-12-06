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
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    const checkWishlist = async () => {
      try {
        const res = await fetch(`/api/wishlist/${encodeURIComponent(listingId)}`, {
          cache: 'no-store',
        })
        if (!res.ok) return
        const json = await res.json()
        if (active) {
          setAuthenticated(Boolean(json.authenticated))
          setIsSaved(Boolean(json.saved))
        }
      } catch {
        // ignore network hiccup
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

    if (loading) return

    if (authenticated === false) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`
      return
    }

    const previousState = isSaved
    const nextState = !previousState

    // Immediate visual feedback
    setIsSaved(nextState)
    setLoading(true)

    try {
      if (previousState) {
        const res = await fetch(`/api/wishlist/${encodeURIComponent(listingId)}`, {
          method: 'DELETE',
        })
        if (res.status === 401) {
          setIsSaved(previousState)
          window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`
          return
        }
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}))
          setIsSaved(previousState)
          alert(errJson.error || 'Could not remove item from wishlist.')
        }
      } else {
        const res = await fetch('/api/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listing_id: listingId }),
        })
        if (res.status === 401) {
          setIsSaved(previousState)
          window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`
          return
        }
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}))
          setIsSaved(previousState)
          alert(errJson.error || 'Could not save item to wishlist.')
        }
      }
    } catch {
      setIsSaved(previousState)
      alert('Network error updating wishlist. Please try again.')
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
      aria-pressed={isSaved}
      className={cn(
        'rounded-lg bg-white/90 border border-[#E5DDD0] transition-colors hover:border-[#252A36] cursor-pointer',
        size === 'sm' ? 'p-1.5' : 'p-2',
        loading && 'opacity-60 cursor-wait'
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
