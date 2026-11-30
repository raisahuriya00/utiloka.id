'use client'
// src/components/admin/AdminListingActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'

interface Props { listingId: string; currentStatus: string }

export default function AdminListingActions({ listingId, currentStatus }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const updateStatus = async (status: string) => {
    setLoading(true)
    await fetch(`/api/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    router.refresh()
    setLoading(false)
  }

  return (
    <div className="flex gap-1 shrink-0">
      {currentStatus === 'PUBLISHED' && (
        <Button size="sm" variant="ghost" onClick={() => updateStatus('PAUSED')} disabled={loading}>Pause</Button>
      )}
      {currentStatus === 'PAUSED' && (
        <Button size="sm" variant="ghost" onClick={() => updateStatus('PUBLISHED')} disabled={loading}>Publish</Button>
      )}
      <Button size="sm" variant="danger" onClick={() => updateStatus('ARCHIVED')} disabled={loading}>Archive</Button>
    </div>
  )
}
