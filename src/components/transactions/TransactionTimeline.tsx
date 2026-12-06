// src/components/transactions/TransactionTimeline.tsx
import { CheckCircle2, Clock, XCircle, AlertTriangle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { STATUS_COLORS, STATUS_LABELS, formatDateTime } from '@/lib/utils'
import type {
  Transaction,
  TransactionAgreement,
  TransactionEvent,
  TransactionEvidence,
  TransactionPayment,
  TransactionShipment,
  TransactionStatus,
  TransactionType,
} from '@/lib/types'

interface Props {
  tx: Transaction
  offerType: TransactionType
  agreement: TransactionAgreement | null
  payments: TransactionPayment[]
  evidence: TransactionEvidence[]
  shipment: TransactionShipment | null
  events: TransactionEvent[]
}

interface TimelineStage {
  key: string
  title: string
  status: 'completed' | 'active' | 'pending' | 'issue'
  date?: string | null
  actor?: string | null
  note?: string | null
  media?: { url: string; media_type: 'image' | 'video' }[]
  visible: boolean
}

export default function TransactionTimeline({
  tx,
  offerType,
  agreement,
  payments,
  evidence,
  shipment,
  events,
}: Props) {
  const isBorrowOrRent = offerType === 'BORROW' || offerType === 'RENT'
  const hasApplicablePayments = payments.some((p) => p.amount > 0)

  const beforeHandover = evidence.find((e) => e.stage === 'BEFORE_HANDOVER')
  const afterReceiving = evidence.find((e) => e.stage === 'AFTER_RECEIVING')
  const beforeReturn = evidence.find((e) => e.stage === 'BEFORE_RETURN')
  const afterReturn = evidence.find((e) => e.stage === 'AFTER_RETURN')

  const ownerAcceptEvent = events.find((e) => ['ACCEPTED', 'AGREEMENT_PENDING'].includes(String(e.status)))
  const paymentEvent = events.find((e) =>
    ['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED', 'PAYMENT_REJECTED'].includes(String(e.status))
  )

  const bothAgreed = Boolean(agreement?.owner_approved_at && agreement?.requester_approved_at)
  const allPaid = !hasApplicablePayments || payments.every((p) => p.amount <= 0 || p.status === 'PAYMENT_CONFIRMED' || p.status === 'REFUNDED')
  const anyPayRejected = payments.some((p) => p.status === 'PAYMENT_REJECTED')

  const stages: TimelineStage[] = [
    {
      key: 'request',
      title: '1. Transaction Request',
      status: 'completed',
      date: tx.created_at,
      actor: tx.requester?.display_name || 'Requester',
      note: tx.note || `Requested ${offerType.toLowerCase()} transaction.`,
      visible: true,
    },
    {
      key: 'owner_approval',
      title: '2. Owner Approval',
      status:
        tx.status === 'REJECTED'
          ? 'issue'
          : tx.status === 'PENDING_OWNER'
            ? 'active'
            : 'completed',
      date: ownerAcceptEvent?.created_at || (tx.status !== 'PENDING_OWNER' ? tx.updated_at : null),
      actor: tx.owner?.display_name || 'Owner',
      note:
        tx.status === 'REJECTED'
          ? 'Request was declined by owner.'
          : tx.status === 'PENDING_OWNER'
            ? 'Waiting for owner response.'
            : 'Owner accepted the request.',
      visible: true,
    },
    {
      key: 'agreement',
      title: '3. Digital Agreement Approval',
      status: bothAgreed ? 'completed' : tx.status === 'AGREEMENT_PENDING' ? 'active' : 'pending',
      date: agreement?.owner_approved_at && agreement?.requester_approved_at
        ? agreement.updated_at
        : agreement?.owner_approved_at || agreement?.requester_approved_at || null,
      actor: bothAgreed ? 'Owner & Requester' : agreement?.owner_approved_at ? tx.owner?.display_name : agreement?.requester_approved_at ? tx.requester?.display_name : null,
      note: bothAgreed
        ? 'Both parties signed the immutable agreement snapshot.'
        : 'Both parties must approve the digital agreement.',
      visible: tx.status !== 'REJECTED',
    },
    {
      key: 'payment',
      title: '4. Payment Evidence',
      status: anyPayRejected
        ? 'issue'
        : allPaid && hasApplicablePayments
          ? 'completed'
          : tx.status === 'PAYMENT_PENDING'
            ? 'active'
            : 'pending',
      date: paymentEvent?.created_at || null,
      actor: paymentEvent?.profiles?.display_name || tx.requester?.display_name,
      note: anyPayRejected
        ? 'Payment proof rejected; re-submission required.'
        : allPaid
          ? 'All applicable payments verified by recipient.'
          : 'Awaiting payment upload and recipient confirmation.',
      media: payments
        .filter((p) => p.proof_url)
        .map((p) => ({ url: p.proof_url!, media_type: 'image' as const })),
      visible: hasApplicablePayments && tx.status !== 'REJECTED',
    },
    {
      key: 'before_handover',
      title: '5. Before Handover Documentation',
      status: beforeHandover ? 'completed' : ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(tx.status) ? 'active' : 'pending',
      date: beforeHandover?.created_at || null,
      actor: beforeHandover?.profiles?.display_name || tx.owner?.display_name,
      note: beforeHandover?.notes || 'Owner photos/video & condition checklist prior to handover.',
      media: beforeHandover?.media_items,
      visible: tx.status !== 'REJECTED',
    },
    {
      key: 'handover_shipping',
      title: tx.handover_method === 'DELIVERY' ? '6. Shipping & Courier Evidence' : '6. Handover Confirmation',
      status: tx.owner_handover_confirmed_at
        ? 'completed'
        : ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(tx.status)
          ? 'active'
          : 'pending',
      date: tx.owner_handover_confirmed_at || shipment?.shipped_at || null,
      actor: tx.owner?.display_name || 'Owner',
      note: shipment?.tracking_number
        ? `${shipment.courier_name} · Tracking: ${shipment.tracking_number}`
        : tx.owner_handover_confirmed_at
          ? `Confirmed via ${tx.handover_method || 'MEETUP'} at ${tx.handover_location || 'campus'}.`
          : 'Awaiting owner handover or courier dispatch confirmation.',
      media: shipment?.booking_proof_url ? [{ url: shipment.booking_proof_url, media_type: 'image' }] : undefined,
      visible: tx.status !== 'REJECTED',
    },
    {
      key: 'receiving',
      title: '7. Receiving Confirmation & After Receiving Media',
      status: tx.recipient_received_confirmed_at
        ? 'completed'
        : tx.owner_handover_confirmed_at
          ? 'active'
          : 'pending',
      date: tx.recipient_received_confirmed_at || afterReceiving?.created_at || null,
      actor: tx.requester?.display_name || 'Recipient',
      note: afterReceiving?.notes || (tx.recipient_received_confirmed_at ? 'Recipient confirmed item received.' : 'Awaiting recipient confirmation.'),
      media: afterReceiving?.media_items,
      visible: tx.status !== 'REJECTED',
    },
    {
      key: 'before_return',
      title: '8. Before Return Documentation',
      status: beforeReturn ? 'completed' : ['ACTIVE', 'OVERDUE'].includes(tx.status) ? 'active' : 'pending',
      date: beforeReturn?.created_at || null,
      actor: beforeReturn?.profiles?.display_name || tx.requester?.display_name,
      note: beforeReturn?.notes || 'Borrower/renter condition media before returning item.',
      media: beforeReturn?.media_items,
      visible: isBorrowOrRent && tx.status !== 'REJECTED',
    },
    {
      key: 'return_confirm',
      title: '9. Return Confirmation',
      status: tx.requester_return_confirmed_at
        ? 'completed'
        : tx.status === 'OVERDUE'
          ? 'issue'
          : tx.status === 'ACTIVE'
            ? 'active'
            : 'pending',
      date: tx.requester_return_confirmed_at || null,
      actor: tx.requester?.display_name || 'Borrower / Renter',
      note: tx.requester_return_confirmed_at
        ? 'Borrower/renter confirmed return initiation.'
        : tx.status === 'OVERDUE'
          ? 'Return deadline passed — item marked Overdue.'
          : 'Awaiting return by borrower/renter.',
      visible: isBorrowOrRent && tx.status !== 'REJECTED',
    },
    {
      key: 'after_return',
      title: '10. Final Condition Documentation (After Return)',
      status: afterReturn && tx.owner_return_confirmed_at
        ? 'completed'
        : tx.status === 'RETURN_PENDING'
          ? 'active'
          : 'pending',
      date: tx.owner_return_confirmed_at || afterReturn?.created_at || null,
      actor: tx.owner?.display_name || 'Owner',
      note: afterReturn?.notes || (tx.owner_return_confirmed_at ? 'Owner verified returned item condition.' : 'Awaiting owner return inspection.'),
      media: afterReturn?.media_items,
      visible: isBorrowOrRent && tx.status !== 'REJECTED',
    },
    {
      key: 'completed',
      title: '11. Transaction Completion',
      status: tx.status === 'COMPLETED' ? 'completed' : tx.status === 'DISPUTED' ? 'issue' : 'pending',
      date: tx.status === 'COMPLETED' ? tx.updated_at : null,
      actor: tx.status === 'COMPLETED' ? 'Owner & Requester' : null,
      note:
        tx.status === 'COMPLETED'
          ? 'Both parties confirmed completion.'
          : tx.status === 'DISPUTED'
            ? 'Transaction is currently under dispute review.'
            : 'Finalizes after both parties confirm completion.',
      visible: tx.status !== 'REJECTED',
    },
  ]

  const visibleStages = stages.filter((s) => s.visible)

  return (
    <Card>
      <h3 className="font-heading font-semibold text-base text-[#252A36] mb-4">
        Transaction Evidence Timeline
      </h3>

      <div className="space-y-4">
        {visibleStages.map((stage, i) => (
          <div key={stage.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  stage.status === 'completed'
                    ? 'bg-emerald-100 text-emerald-700'
                    : stage.status === 'issue'
                      ? 'bg-red-100 text-red-700'
                      : stage.status === 'active'
                        ? 'bg-[#3049C7] text-white'
                        : 'bg-[#EFE9DE] text-[#8A8375]'
                }`}
              >
                {stage.status === 'completed' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : stage.status === 'issue' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
              </div>
              {i < visibleStages.length - 1 && <div className="w-0.5 flex-1 bg-[#E5DDD0] my-1 min-h-[16px]" />}
            </div>

            <div className="flex-1 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-heading font-semibold text-xs text-[#252A36]">{stage.title}</p>
                {stage.date && (
                  <span className="text-[11px] text-[#7A7E89]">{formatDateTime(stage.date)}</span>
                )}
              </div>

              {stage.actor && (
                <p className="text-[11px] text-[#3049C7] font-medium mt-0.5">{stage.actor}</p>
              )}
              {stage.note && <p className="text-xs text-[#5E6472] mt-0.5">{stage.note}</p>}

              {stage.media && stage.media.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {stage.media.map((m, idx) =>
                    m.media_type === 'video' ? (
                      <video
                        key={idx}
                        src={m.url}
                        controls
                        className="w-24 h-16 rounded object-cover border border-[#E5DDD0]"
                      />
                    ) : (
                      <a
                        key={idx}
                        href={m.url}
                        target="_blank"
                        rel="noreferrer"
                        className="w-16 h-14 rounded overflow-hidden border border-[#E5DDD0] block"
                      >
                        <img src={m.url} alt="" className="w-full h-full object-cover" />
                      </a>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Audit Log */}
      {events.length > 0 && (
        <div className="mt-6 pt-5 border-t border-[#F0EAE0]">
          <p className="font-heading font-semibold text-xs uppercase tracking-wider text-[#7A7E89] mb-3">
            Detailed Activity Log ({events.length})
          </p>
          <div className="space-y-2">
            {events.map((ev) => {
              const badgeColor =
                STATUS_COLORS[ev.status as TransactionStatus] || 'bg-[#EFE9DE] text-[#252A36]'
              const label = STATUS_LABELS[ev.status as TransactionStatus] || String(ev.status).replace(/_/g, ' ')
              return (
                <div key={ev.id} className="flex items-start justify-between gap-3 text-xs py-1.5 border-b border-[#F7F1E7] last:border-0">
                  <div>
                    <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded mr-2 ${badgeColor}`}>
                      {label}
                    </span>
                    <span className="text-[#252A36]">{ev.note || 'Status updated'}</span>
                    {ev.profiles?.display_name && (
                      <span className="text-[#7A7E89] ml-1.5">— {ev.profiles.display_name}</span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#7A7E89] shrink-0">{formatDateTime(ev.created_at)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}
