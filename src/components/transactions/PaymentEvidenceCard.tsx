'use client'
// src/components/transactions/PaymentEvidenceCard.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CreditCard, Lock, CheckCircle2, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import {
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  formatDateTime,
  formatPrice,
} from '@/lib/utils'
import type { EvidenceMediaItem, TransactionPayment, TransactionType } from '@/lib/types'

interface Props {
  transactionId: string
  offerType: TransactionType
  payments: TransactionPayment[]
  currentUserId: string
  isOwner: boolean
}

export default function PaymentEvidenceCard({
  transactionId,
  offerType,
  payments,
  currentUserId,
  isOwner,
}: Props) {
  const router = useRouter()
  const [activePayId, setActivePayId] = useState<string | null>(null)
  const [media, setMedia] = useState<EvidenceMediaItem[]>([])
  const [amountInput, setAmountInput] = useState('')
  const [paidAt, setPaidAt] = useState('')
  const [notes, setNotes] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const applicablePayments = payments.filter((p) => p.amount > 0)

  if (applicablePayments.length === 0) {
    return (
      <Card>
        <div className="flex items-center gap-2 mb-1.5">
          <CreditCard className="h-4 w-4 text-emerald-700" />
          <h2 className="font-heading font-semibold text-sm text-[#252A36]">Payment Summary</h2>
        </div>
        <p className="text-xs text-[#5E6472]">
          No fee, deposit, or delivery payment applies to this {offerType.toLowerCase()} transaction.
        </p>
      </Card>
    )
  }

  const startUpload = (pay: TransactionPayment) => {
    setActivePayId(pay.id)
    setAmountInput(String(pay.amount))
    setPaidAt(new Date().toISOString().slice(0, 16))
    setNotes(pay.notes || '')
    setMedia([])
    setError('')
  }

  const submitProof = async (pay: TransactionPayment) => {
    if (!media[0]?.url) {
      setError('Please upload or capture your payment screenshot/photo.')
      return
    }
    setLoading(true)
    setError('')
    const res = await fetch(`/api/transactions/${transactionId}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payment_id: pay.id,
        payment_type: pay.payment_type,
        amount: Number(amountInput || pay.amount),
        paid_at: paidAt ? new Date(paidAt).toISOString() : new Date().toISOString(),
        notes,
        proof_url: media[0].url,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to upload payment evidence')
    } else {
      setActivePayId(null)
      router.refresh()
    }
    setLoading(false)
  }

  const handleDecision = async (
    paymentId: string,
    decision: 'PAYMENT_CONFIRMED' | 'PAYMENT_REJECTED' | 'REFUNDED'
  ) => {
    setLoading(true)
    setError('')
    const res = await fetch(`/api/transactions/${transactionId}/payments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payment_id: paymentId,
        decision,
        review_note: reviewNote || undefined,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Action failed')
    } else {
      setReviewNote('')
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F0EAE0]">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-[#3049C7]" />
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">Payment Evidence</h2>
            <p className="text-[11px] text-[#5E6472] flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Private evidence accessible only to transaction participants and moderators
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
      )}

      <div className="space-y-4">
        {applicablePayments.map((pay) => {
          const isSender = pay.sender_id === currentUserId
          const isRecipient = pay.recipient_id === currentUserId
          const canUpload = isSender && ['UNPAID', 'PAYMENT_REJECTED'].includes(pay.status)
          const canReview = isRecipient && pay.status === 'PAYMENT_SUBMITTED'
          const canRefund = isOwner && pay.payment_type === 'DEPOSIT' && pay.status === 'PAYMENT_CONFIRMED'

          return (
            <div key={pay.id} className="border border-[#E5DDD0] rounded-lg p-4 bg-[#FCFBF8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-heading font-semibold text-sm text-[#252A36]">
                    {PAYMENT_TYPE_LABELS[pay.payment_type]}
                  </p>
                  <p className="text-xs text-[#5E6472]">
                    Amount: <strong className="text-[#252A36]">{formatPrice(pay.amount)}</strong>
                  </p>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded ${PAYMENT_STATUS_COLORS[pay.status]}`}>
                  {PAYMENT_STATUS_LABELS[pay.status]}
                </span>
              </div>

              {pay.proof_url && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start pt-2 border-t border-[#EAE3D5]">
                  <a
                    href={pay.proof_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DDD0] bg-[#EFE9DE]"
                  >
                    <img src={pay.proof_url} alt="Payment proof" className="w-full h-full object-cover" />
                  </a>
                  <div className="sm:col-span-2 text-xs text-[#5E6472] space-y-1">
                    {pay.paid_at && <p>Paid At: {formatDateTime(pay.paid_at)}</p>}
                    {pay.notes && <p>Notes: {pay.notes}</p>}
                    {pay.review_note && (
                      <p className="text-[#D94E34] font-medium">Review Note: {pay.review_note}</p>
                    )}
                    <p className="text-[11px] text-[#7A7E89]">
                      Uploaded proof does not verify payment automatically; the recipient must confirm funds received.
                    </p>
                  </div>
                </div>
              )}

              {canUpload && activePayId !== pay.id && (
                <Button type="button" size="sm" onClick={() => startUpload(pay)}>
                  {pay.status === 'PAYMENT_REJECTED' ? 'Re-submit Payment Evidence' : 'Upload Payment Evidence'}
                </Button>
              )}

              {activePayId === pay.id && (
                <div className="p-3 bg-white border border-[#E5DDD0] rounded-lg space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Paid Amount (IDR)"
                      type="number"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                    />
                    <Input
                      label="Payment Date & Time"
                      type="datetime-local"
                      value={paidAt}
                      onChange={(e) => setPaidAt(e.target.value)}
                    />
                  </div>
                  <Input
                    label="Payment Notes (e.g. bank/e-wallet reference)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. BCA transfer / QRIS ref #1234"
                  />
                  <MediaCaptureUploader
                    bucket="transaction-evidence"
                    transactionId={transactionId}
                    value={media}
                    onChange={setMedia}
                    maxItems={1}
                    allowVideo={false}
                    label="Payment Screenshot or Photo"
                    helperText="Stored privately for transaction participants and moderators."
                  />
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setActivePayId(null)}>
                      Cancel
                    </Button>
                    <Button type="button" size="sm" loading={loading} onClick={() => submitProof(pay)}>
                      Submit Proof
                    </Button>
                  </div>
                </div>
              )}

              {canReview && (
                <div className="pt-2 border-t border-[#EAE3D5] space-y-2">
                  <p className="text-xs font-semibold text-[#252A36]">
                    Confirm only after verifying funds in your bank or e-wallet account:
                  </p>
                  <Input
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Optional note or rejection reason..."
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      loading={loading}
                      onClick={() => handleDecision(pay.id, 'PAYMENT_CONFIRMED')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Funds Received
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      loading={loading}
                      onClick={() => handleDecision(pay.id, 'PAYMENT_REJECTED')}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject Payment Proof
                    </Button>
                  </div>
                </div>
              )}

              {canRefund && (
                <div className="pt-2 border-t border-[#EAE3D5]">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={loading}
                    onClick={() => handleDecision(pay.id, 'REFUNDED')}
                  >
                    Mark Security Deposit Refunded
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
