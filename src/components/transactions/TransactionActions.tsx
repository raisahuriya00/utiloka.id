'use client'
// src/components/transactions/TransactionActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { TransactionStatus, TransactionType } from '@/lib/types'

interface Props {
  transactionId: string
  status: TransactionStatus
  offerType: TransactionType
  isOwner: boolean
  isRequester: boolean
  ownerHandoverConfirmedAt?: string | null
  recipientReceivedConfirmedAt?: string | null
  requesterReturnConfirmedAt?: string | null
  ownerReturnConfirmedAt?: string | null
  ownerCompletedConfirmedAt?: string | null
  requesterCompletedConfirmedAt?: string | null
}

export default function TransactionActions({
  transactionId,
  status,
  offerType,
  isOwner,
  isRequester,
  ownerHandoverConfirmedAt,
  recipientReceivedConfirmedAt,
  requesterReturnConfirmedAt,
  ownerReturnConfirmedAt,
  ownerCompletedConfirmedAt,
  requesterCompletedConfirmedAt,
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const isBorrowOrRent = offerType === 'BORROW' || offerType === 'RENT'

  const triggerUpdate = async (payload: { status?: string; action?: string }, key: string) => {
    setLoading(key)
    setError('')
    const res = await fetch(`/api/transactions/${transactionId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, note: note.trim() || undefined }),
    })
    const json = await res.json()
    if (res.ok) {
      setNote('')
      router.refresh()
    } else {
      setError(json.error || 'Action failed.')
    }
    setLoading(null)
  }

  const actions: {
    key: string
    label: string
    payload: { status?: string; action?: string }
    variant?: 'primary' | 'secondary' | 'outline' | 'danger'
    show: boolean
  }[] = [
    // Owner initial response
    {
      key: 'accept',
      label: 'Accept Request & Prepare Agreement',
      payload: { status: 'ACCEPTED' },
      variant: 'primary',
      show: isOwner && status === 'PENDING_OWNER',
    },
    {
      key: 'reject',
      label: 'Decline Request',
      payload: { status: 'REJECTED' },
      variant: 'danger',
      show: isOwner && status === 'PENDING_OWNER',
    },

    // Owner confirms handover / dispatch
    {
      key: 'owner_handover',
      label: 'Confirm Item Handed Over / Dispatched',
      payload: { action: 'OWNER_HANDOVER' },
      variant: 'primary',
      show:
        isOwner &&
        ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(status) &&
        !ownerHandoverConfirmedAt,
    },

    // Recipient confirms receiving (NEVER owner!)
    {
      key: 'recipient_received',
      label: 'Confirm Item Received',
      payload: { action: 'RECIPIENT_RECEIVED' },
      variant: 'primary',
      show:
        isRequester &&
        Boolean(ownerHandoverConfirmedAt) &&
        ['HANDOVER_PENDING', 'SHIPPING_PENDING', 'HANDOVER_CONFIRMED'].includes(status) &&
        !recipientReceivedConfirmedAt,
    },

    // Borrower / Renter initiates return
    {
      key: 'requester_return',
      label: 'Confirm Item Returned',
      payload: { action: 'REQUESTER_RETURN' },
      variant: 'primary',
      show:
        isRequester &&
        isBorrowOrRent &&
        ['ACTIVE', 'OVERDUE'].includes(status) &&
        !requesterReturnConfirmedAt,
    },

    // Owner confirms receiving returned item
    {
      key: 'owner_return',
      label: 'Confirm Returned Item Received',
      payload: { action: 'OWNER_RETURN' },
      variant: 'primary',
      show:
        isOwner &&
        isBorrowOrRent &&
        status === 'RETURN_PENDING' &&
        !ownerReturnConfirmedAt,
    },

    // Two-party completion confirmation
    {
      key: 'confirm_completion',
      label: 'Confirm Transaction Completed',
      payload: { action: 'CONFIRM_COMPLETION' },
      variant: 'secondary',
      show:
        ((isBorrowOrRent && status === 'RETURN_PENDING' && Boolean(ownerReturnConfirmedAt)) ||
          (!isBorrowOrRent && status === 'RECEIVED')) &&
        ((isOwner && !ownerCompletedConfirmedAt) || (isRequester && !requesterCompletedConfirmedAt)),
    },

    // Cancel before handover
    {
      key: 'cancel',
      label: 'Cancel Transaction',
      payload: { status: 'CANCELLED' },
      variant: 'outline',
      show:
        (isOwner || isRequester) &&
        ['PENDING_OWNER', 'ACCEPTED', 'AGREEMENT_PENDING', 'PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(status),
    },
  ]

  const visibleActions = actions.filter((a) => a.show)
  const canOpenDispute = !['PENDING_OWNER', 'REJECTED', 'CANCELLED', 'COMPLETED', 'DISPUTED'].includes(status)

  if (visibleActions.length === 0 && !canOpenDispute) {
    return null
  }

  return (
    <Card padding="sm" className="border-[#3049C7]/25 bg-white space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-heading font-semibold text-xs uppercase tracking-wider text-[#3049C7]">
          Next Required Action
        </p>
        {(ownerCompletedConfirmedAt || requesterCompletedConfirmedAt) && status !== 'COMPLETED' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {ownerCompletedConfirmedAt ? 'Owner confirmed completion' : 'Requester confirmed completion'}
          </span>
        )}
      </div>

      {status === 'OVERDUE' && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            This item has passed its agreed return deadline. Please upload Before Return documentation and return the item promptly, or open a report if unreturned.
          </span>
        </div>
      )}

      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
      )}

      {visibleActions.length > 0 && (
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note for this step..."
          className="w-full text-xs border border-[#E5DDD0] rounded-lg px-3 py-2 focus:outline-none focus:border-[#3049C7] resize-none"
          rows={2}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        {visibleActions.map((act) => (
          <Button
            key={act.key}
            variant={act.variant || 'primary'}
            size="sm"
            loading={loading === act.key}
            onClick={() => triggerUpdate(act.payload, act.key)}
          >
            {act.label}
          </Button>
        ))}

        {canOpenDispute && (
          <Link href={`/report?type=transaction&id=${transactionId}&txId=${transactionId}`} className="ml-auto">
            <Button type="button" variant="ghost" size="sm" className="text-[#D94E34] hover:bg-red-50">
              <ShieldAlert className="h-3.5 w-3.5" /> Report Issue / Dispute
            </Button>
          </Link>
        )}
      </div>
    </Card>
  )
}
