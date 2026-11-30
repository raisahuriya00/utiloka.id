'use client'
// src/components/transactions/TransactionActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { TransactionStatus } from '@/lib/types'

interface Props {
  transactionId: string
  status: TransactionStatus
  offerType: string
  isOwner: boolean
  isRequester: boolean
}

export default function TransactionActions({ transactionId, status, offerType, isOwner, isRequester }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const updateStatus = async (newStatus: string) => {
    setLoading(newStatus)
    const res = await fetch(`/api/transactions/${transactionId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, note }),
    })
    if (res.ok) {
      router.refresh()
    } else {
      const json = await res.json()
      alert(json.error || 'Action failed.')
    }
    setLoading(null)
  }

  const actions: { label: string; status: string; variant?: any; show: boolean }[] = [
    // Owner: PENDING_OWNER
    { label: 'Accept Request', status: 'ACCEPTED', variant: 'primary', show: isOwner && status === 'PENDING_OWNER' },
    { label: 'Reject Request', status: 'REJECTED', variant: 'danger', show: isOwner && status === 'PENDING_OWNER' },
    // Both: ACCEPTED -> Confirm Handover
    { label: 'Confirm Handover', status: 'HANDOVER_CONFIRMED', variant: 'primary', show: (isOwner || isRequester) && status === 'ACCEPTED' },
    // Both: HANDOVER_CONFIRMED -> Return (for Borrow/Rent) or Complete (for Buy)
    { label: offerType === 'BUY' ? 'Mark Complete' : 'Confirm Return', status: offerType === 'BUY' ? 'COMPLETED' : 'RETURN_PENDING', variant: 'primary', show: (isOwner || isRequester) && status === 'HANDOVER_CONFIRMED' },
    // Both: RETURN_PENDING -> Complete
    { label: 'Mark Completed', status: 'COMPLETED', variant: 'primary', show: (isOwner || isRequester) && status === 'RETURN_PENDING' },
    // Both: cancel when pending or accepted
    { label: 'Cancel', status: 'CANCELLED', variant: 'danger', show: (isOwner || isRequester) && ['PENDING_OWNER', 'ACCEPTED'].includes(status) },
  ]

  const visibleActions = actions.filter((a) => a.show)
  if (visibleActions.length === 0) return null

  return (
    <Card padding="sm" className="border-[#3049C7]/30 bg-blue-50/40">
      <p className="text-xs font-semibold text-gray-500 mb-3">Actions</p>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional note or message..."
        className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-[#3049C7] resize-none"
        rows={2}
      />
      <div className="flex flex-wrap gap-2">
        {visibleActions.map((action) => (
          <Button
            key={action.status}
            variant={action.variant || 'primary'}
            size="sm"
            loading={loading === action.status}
            onClick={() => updateStatus(action.status)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </Card>
  )
}
