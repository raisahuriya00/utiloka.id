'use client'
// src/components/transactions/DigitalAgreementCard.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileCheck2, CheckCircle2, Clock, Lock } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { CONDITION_LABELS, HANDOVER_METHOD_LABELS, formatDate, formatDateTime, formatPrice } from '@/lib/utils'
import type { TransactionAgreement, TransactionStatus } from '@/lib/types'

interface Props {
  transactionId: string
  transactionStatus: TransactionStatus
  agreement: TransactionAgreement
  isOwner: boolean
  isRequester: boolean
}

export default function DigitalAgreementCard({
  transactionId,
  transactionStatus,
  agreement,
  isOwner,
  isRequester,
}: Props) {
  const router = useRouter()
  const snap = agreement.snapshot
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [agreedLocation, setAgreedLocation] = useState(snap.agreed_location || '')
  const [agreedTime, setAgreedTime] = useState(snap.agreed_time || '')
  const [deliveryFee, setDeliveryFee] = useState(
    snap.delivery_fee !== null && snap.delivery_fee !== undefined ? String(snap.delivery_fee) : '0'
  )

  const canApprove =
    ['ACCEPTED', 'AGREEMENT_PENDING'].includes(transactionStatus) &&
    ((isOwner && !agreement.owner_approved_at) || (isRequester && !agreement.requester_approved_at))

  const ownerCanRefine =
    isOwner &&
    ['ACCEPTED', 'AGREEMENT_PENDING'].includes(transactionStatus) &&
    !agreement.owner_approved_at &&
    !agreement.requester_approved_at

  const handleApprove = async () => {
    setLoading(true)
    setError('')
    const payload: Record<string, unknown> = {}
    if (ownerCanRefine) {
      payload.agreed_location = agreedLocation
      payload.agreed_time = agreedTime
      if (snap.handover_method === 'DELIVERY') {
        payload.delivery_fee = Number(deliveryFee || 0)
      }
    }

    const res = await fetch(`/api/transactions/${transactionId}/agreement`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to approve agreement')
    } else {
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F0EAE0]">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-5 w-5 text-[#3049C7]" />
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">
              Digital Transaction Agreement
            </h2>
            <p className="text-[11px] text-[#5E6472] flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Immutable snapshot captured {formatDateTime(snap.captured_at)} — protected against later listing edits
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
              agreement.owner_approved_at
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-[#F7F1E7] text-[#5E6472] border border-[#E5DDD0]'
            }`}
          >
            {agreement.owner_approved_at ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            Owner {agreement.owner_approved_at ? 'Approved' : 'Pending'}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
              agreement.requester_approved_at
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-[#F7F1E7] text-[#5E6472] border border-[#E5DDD0]'
            }`}
          >
            {agreement.requester_approved_at ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            Requester {agreement.requester_approved_at ? 'Approved' : 'Pending'}
          </span>
        </div>
      </div>

      {/* Snapshot Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-4">
        <div className="p-3 rounded-lg bg-[#FCFBF8] border border-[#EAE3D5] space-y-1.5">
          <p className="font-semibold text-[#252A36]">Parties &amp; Item</p>
          <p className="text-[#5E6472]">
            Item: <strong className="text-[#252A36]">{snap.item_title}</strong>
          </p>
          <p className="text-[#5E6472]">
            Owner: <strong className="text-[#252A36]">{snap.owner_name}</strong>
          </p>
          <p className="text-[#5E6472]">
            {snap.transaction_type === 'BUY' ? 'Buyer' : snap.transaction_type === 'RENT' ? 'Renter' : 'Borrower'}:{' '}
            <strong className="text-[#252A36]">{snap.requester_name}</strong>
          </p>
          <p className="text-[#5E6472]">
            Type: <strong className="text-[#252A36]">{snap.transaction_type}</strong> · Condition:{' '}
            <strong className="text-[#252A36]">{CONDITION_LABELS[snap.item_condition]}</strong>
          </p>
          {snap.included_accessories && (
            <p className="text-[#5E6472]">Accessories: {snap.included_accessories}</p>
          )}
          {snap.damage_notes && (
            <p className="text-[#5E6472]">Noted Wear: {snap.damage_notes}</p>
          )}
        </div>

        <div className="p-3 rounded-lg bg-[#FCFBF8] border border-[#EAE3D5] space-y-1.5">
          <p className="font-semibold text-[#252A36]">Financial &amp; Schedule Terms</p>
          <p className="text-[#5E6472]">
            {snap.transaction_type === 'BUY' ? 'Purchase Price' : snap.transaction_type === 'RENT' ? 'Rental Total' : 'Borrowing Fee'}:{' '}
            <strong className="text-[#252A36]">
              {snap.total_item_amount && snap.total_item_amount > 0
                ? formatPrice(snap.total_item_amount)
                : 'Free'}
            </strong>
          </p>
          {snap.deposit_amount !== null && snap.deposit_amount > 0 && (
            <p className="text-[#5E6472]">
              Optional Deposit: <strong className="text-[#252A36]">{formatPrice(snap.deposit_amount)}</strong>
            </p>
          )}
          <p className="text-[#5E6472]">
            Handover: <strong className="text-[#252A36]">{HANDOVER_METHOD_LABELS[snap.handover_method]}</strong>
            {snap.courier_name ? ` (${snap.courier_name})` : ''}
          </p>
          {snap.handover_method === 'DELIVERY' && (
            <p className="text-[#5E6472]">
              Delivery Fee: <strong className="text-[#252A36]">{formatPrice(snap.delivery_fee || 0)}</strong>
            </p>
          )}
          {snap.start_date && (
            <p className="text-[#5E6472]">
              Duration: <strong className="text-[#252A36]">{formatDate(snap.start_date)} → {formatDate(snap.end_date)}</strong>
            </p>
          )}
          {snap.return_deadline && (
            <p className="text-[#5E6472]">
              Return Deadline: <strong className="text-[#D94E34]">{formatDate(snap.return_deadline)}</strong>
            </p>
          )}
          <p className="text-[#5E6472]">
            Location: <strong className="text-[#252A36]">{snap.agreed_location}</strong>
            {snap.agreed_time ? ` · ${snap.agreed_time}` : ''}
          </p>
        </div>
      </div>

      {/* Responsibilities & Cancellation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] text-[#5E6472] mb-4">
        <div className="p-3 rounded-lg bg-[#F7F1E7]/60 border border-[#E5DDD0]">
          <p className="font-semibold text-[#252A36] mb-1">Owner Responsibilities</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {snap.owner_responsibilities.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
        <div className="p-3 rounded-lg bg-[#F7F1E7]/60 border border-[#E5DDD0]">
          <p className="font-semibold text-[#252A36] mb-1">Borrower / Buyer Responsibilities</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {snap.requester_responsibilities.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      </div>

      <p className="text-[11px] text-[#5E6472] bg-[#F7F1E7] rounded-lg px-3 py-2 mb-4">
        <strong>Cancellation Conditions:</strong> {snap.cancellation_conditions}
        {snap.offer_terms ? ` Additional owner terms: ${snap.offer_terms}` : ''}
      </p>

      {/* Owner Finalize Location / Delivery Fee before approval */}
      {ownerCanRefine && (
        <div className="p-3.5 rounded-lg border border-[#3049C7]/25 bg-[#3049C7]/5 space-y-3 mb-4">
          <p className="text-xs font-semibold text-[#3049C7]">
            Confirm Final Handover Terms Before Approving
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Agreed Campus / Public Location"
              value={agreedLocation}
              onChange={(e) => setAgreedLocation(e.target.value)}
            />
            <Input
              label="Agreed Time"
              value={agreedTime}
              onChange={(e) => setAgreedTime(e.target.value)}
              placeholder="e.g. 14:00 WIB"
            />
          </div>
          {snap.handover_method === 'DELIVERY' && (
            <Input
              label="Confirmed Delivery Fee (IDR)"
              type="number"
              min="0"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
            />
          )}
        </div>
      )}

      {error && (
        <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
      )}

      {canApprove && (
        <Button size="md" className="w-full" loading={loading} onClick={handleApprove}>
          Approve Digital Transaction Agreement
        </Button>
      )}
    </Card>
  )
}
