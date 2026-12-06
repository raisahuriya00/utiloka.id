'use client'
// src/components/notifications/MarkAllReadButton.tsx
import { useState } from 'react'
import Button from '@/components/ui/Button'
import { useRouter } from 'next/navigation'

export default function MarkAllReadButton({ userId: _userId }: { userId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleMarkAll = async () => {
    setLoading(true)
    await fetch('/api/notifications', { method: 'PATCH' })
    router.refresh()
    setLoading(false)
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleMarkAll} loading={loading}>
      Mark all read
    </Button>
  )
}
