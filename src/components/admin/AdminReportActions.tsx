'use client'
// src/components/admin/AdminReportActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

interface Props {
  reportId: string
  targetType: string
  targetId: string
}

export default function AdminReportActions({ reportId, targetType, targetId }: Props) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  const takeAction = async (status: string) => {
    setLoading(true)
    await fetch('/api/admin/reports', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reportId, status, admin_note: note }),
    })
    if (status === 'ACTIONED' && targetType === 'listing') {
      await fetch(`/api/listings/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'PAUSED' }),
      })
    }
    router.refresh()
    setLoading(false)
  }

  return (
    <div className="flex flex-col gap-2 shrink-0">
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Admin note..."
        className="text-xs w-40"
      />
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" onClick={() => takeAction('DISMISSED')} disabled={loading}>Dismiss</Button>
        <Button size="sm" variant="danger" onClick={() => takeAction('ACTIONED')} disabled={loading}>Action</Button>
      </div>
    </div>
  )
}
