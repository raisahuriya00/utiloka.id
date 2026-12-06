'use client'
// src/components/listings/MyListingActions.tsx
import { useState } from 'react'
import { Pause, Play, Trash2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import type { ListingStatus } from '@/lib/types'
import { useRouter } from 'next/navigation'

interface Props {
  listingId: string
  currentStatus: ListingStatus
}

export default function MyListingActions({ listingId, currentStatus }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const updateStatus = async (newStatus: ListingStatus) => {
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert(err.error || 'Failed to update listing status.')
      } else {
        router.refresh()
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (loading) return
    if (!confirm('Archive this listing? It will no longer appear in search.')) return
    setLoading(true)
    try {
      const res = await fetch(`/api/listings/${listingId}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert(err.error || 'Failed to archive listing.')
      } else {
        router.refresh()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {currentStatus === 'PUBLISHED' ? (
        <Button
          variant="ghost"
          size="sm"
          title="Pause listing"
          onClick={() => updateStatus('PAUSED')}
          disabled={loading}
        >
          <Pause className="h-4 w-4" />
        </Button>
      ) : currentStatus === 'PAUSED' ? (
        <Button
          variant="ghost"
          size="sm"
          title="Reactivate listing"
          onClick={() => updateStatus('PUBLISHED')}
          disabled={loading}
        >
          <Play className="h-4 w-4" />
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        title="Archive listing"
        onClick={handleDelete}
        disabled={loading}
        className="text-red-500 hover:text-red-700 hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </>
  )
}
