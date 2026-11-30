'use client'
// src/components/listings/WishlistButton.tsx
import { Heart } from 'lucide-react'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

interface WishlistButtonProps {
  listingId: string
  size?: 'sm' | 'md'
}

export default function WishlistButton({ listingId, size = 'sm' }: WishlistButtonProps) {
  const [isSaved, setIsSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    const checkWishlist = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUserId(user.id)

      const { data } = await supabase
        .from('wishlist')
        .select('listing_id')
        .eq('user_id', user.id)
        .eq('listing_id', listingId)
        .single()
      setIsSaved(!!data)
    }
    checkWishlist()
  }, [listingId])

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!userId) {
      window.location.href = '/login'
      return
    }
    setLoading(true)
    if (isSaved) {
      await supabase.from('wishlist').delete().eq('user_id', userId).eq('listing_id', listingId)
      setIsSaved(false)
    } else {
      await supabase.from('wishlist').insert({ user_id: userId, listing_id: listingId })
      setIsSaved(true)
    }
    setLoading(false)
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      className={cn(
        'rounded-full bg-white/90 backdrop-blur-sm shadow-sm border border-white/50 transition-all hover:scale-110 active:scale-95',
        size === 'sm' ? 'p-1.5' : 'p-2',
        loading && 'opacity-50 cursor-not-allowed'
      )}
      title={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
    >
      <Heart
        className={cn(
          'transition-colors',
          size === 'sm' ? 'h-4 w-4' : 'h-5 w-5',
          isSaved ? 'fill-red-500 text-red-500' : 'text-gray-500'
        )}
      />
    </button>
  )
}
