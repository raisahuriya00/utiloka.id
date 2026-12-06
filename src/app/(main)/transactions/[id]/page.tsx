// src/app/(main)/transactions/[id]/page.tsx
import { notFound, redirect } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ShieldCheck, AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap, isValidUuid } from '@/lib/supabase/queries'
import { getDevTransactionById, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { TransactionTypeBadge } from '@/components/ui/Badge'
import { STATUS_LABELS, STATUS_COLORS, formatDate, formatPrice, isTransactionOverdue } from '@/lib/utils'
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
import TransactionActions from '@/components/transactions/TransactionActions'
import DigitalAgreementCard from '@/components/transactions/DigitalAgreementCard'
import PaymentEvidenceCard from '@/components/transactions/PaymentEvidenceCard'
import DeliveryHandoverCard from '@/components/transactions/DeliveryHandoverCard'
import TransactionEvidencePanel from '@/components/transactions/TransactionEvidencePanel'
import TransactionTimeline from '@/components/transactions/TransactionTimeline'
import ReviewForm from '@/components/transactions/ReviewForm'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function TransactionDetailPage({ params }: Props) {
  const { id } = await params
  let userId = ''
  let isAdmin = false
  let tx: Transaction | null = null
  let events: TransactionEvent[] = []
  let agreement: TransactionAgreement | null = null
  let payments: TransactionPayment[] = []
  let evidence: TransactionEvidence[] = []
  let shipment: TransactionShipment | null = null
  let existingReview = false

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')
    userId = user.id

    const { data: myProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()
    isAdmin = myProfile?.role === 'admin'

    if (!isValidUuid(id)) notFound()

    const { data, error } = await supabase
      .from('transactions')
      .select(`
        *,
        listing_offers(
          id, type, price, price_unit, deposit_amount, terms,
          listings(id, title, general_location,
            listing_images(image_url, media_type, sort_order)
          )
        )
      `)
      .eq('id', id)
      .single()

    if (error || !data) notFound()
    tx = data as Transaction

    const [evtsRes, agrRes, payRes, evdRes, shpRes, revRes] = await Promise.all([
      supabase.from('transaction_events').select('*').eq('transaction_id', id).order('created_at', { ascending: true }),
      supabase.from('transaction_agreements').select('*').eq('transaction_id', id).maybeSingle(),
      supabase.from('transaction_payments').select('*').eq('transaction_id', id).order('created_at', { ascending: true }),
      supabase.from('transaction_evidence').select('*').eq('transaction_id', id).order('created_at', { ascending: true }),
      supabase.from('transaction_shipments').select('*').eq('transaction_id', id).maybeSingle(),
      supabase.from('reviews').select('id').eq('transaction_id', id).eq('reviewer_id', user.id).maybeSingle(),
    ])

    const rawEvents = (evtsRes.data as TransactionEvent[]) || []
    const rawEvidence = (evdRes.data as TransactionEvidence[]) || []
    const profileMap = await hydrateProfilesMap(supabase, [
      tx.requester_id,
      tx.owner_id,
      ...rawEvents.map((e) => e.actor_id),
      ...rawEvidence.map((e) => e.actor_id),
    ])

    tx.requester = profileMap[tx.requester_id]
    tx.owner = profileMap[tx.owner_id]
    events = rawEvents.map((e) => ({ ...e, profiles: profileMap[e.actor_id] }))
    evidence = rawEvidence.map((e) => ({ ...e, profiles: profileMap[e.actor_id] }))
    agreement = (agrRes.data as TransactionAgreement) || null
    payments = (payRes.data as TransactionPayment[]) || []
    shipment = (shpRes.data as TransactionShipment) || null
    existingReview = Boolean(revRes.data)
  } else {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login')
    userId = devUser.id
    isAdmin = devUser.role === 'admin'

    const found = getDevTransactionById(id)
    if (!found.transaction) notFound()
    tx = found.transaction
    events = found.events
    agreement = tx.agreement || null
    payments = tx.payments || []
    evidence = tx.evidence || []
    shipment = tx.shipment || null
    existingReview = found.reviews.some((r) => r.reviewer_id === userId)
  }

  if (!tx) notFound()

  const isParticipant = tx.requester_id === userId || tx.owner_id === userId || isAdmin
  if (!isParticipant) redirect('/transactions')

  const isOwner = tx.owner_id === userId
  const isRequester = tx.requester_id === userId
  const offer = tx.listing_offers
  const offerType = (offer?.type || 'BORROW') as TransactionType
  const listing = offer?.listings
  const image = listing?.listing_images
    ?.filter((m) => m.media_type !== 'video')
    ?.sort((a, b) => a.sort_order - b.sort_order)?.[0]

  const effectiveStatus: TransactionStatus =
    tx.status === 'ACTIVE' && isTransactionOverdue(tx) ? 'OVERDUE' : tx.status

  const statusColor = STATUS_COLORS[effectiveStatus]
  const statusLabel = STATUS_LABELS[effectiveStatus]

  const canReview = effectiveStatus === 'COMPLETED' && !existingReview && (isOwner || isRequester)
  const revieweeId = isOwner ? tx.requester_id : tx.owner_id

  const showAgreementAndPostAccept = !['PENDING_OWNER', 'REJECTED'].includes(effectiveStatus)

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link
        href="/transactions"
        className="inline-flex items-center gap-1 text-sm text-[#5E6472] hover:text-[#3049C7] transition-colors"
      >
        <ChevronLeft className="h-4 w-4" /> All Transactions
      </Link>

      {/* Item & Transaction Summary */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#EFE9DE] border border-[#E5DDD0]">
            {image ? (
              <Image
                src={image.image_url}
                alt={listing?.title || ''}
                fill
                unoptimized={
                  image.image_url.startsWith('data:') ||
                  image.image_url.startsWith('/api/storage/file')
                }
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[11px] text-[#7A7E89]">
                No photo
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <TransactionTypeBadge type={offerType} />
              <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${statusColor}`}>
                {statusLabel}
              </span>
              <span className="text-[11px] text-[#7A7E89]">Ref #{tx.id.slice(-8)}</span>
            </div>

            <Link
              href={`/listings/${listing?.id}`}
              className="font-heading font-bold text-lg text-[#252A36] hover:text-[#3049C7] transition-colors block truncate"
            >
              {listing?.title}
            </Link>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5E6472] mt-1">
              {offerType !== 'BUY' && tx.start_date && (
                <span>
                  Schedule: <strong>{formatDate(tx.start_date)} → {formatDate(tx.end_date)}</strong>
                </span>
              )}
              <span>
                Item Amount: <strong>{tx.total_amount && tx.total_amount > 0 ? formatPrice(tx.total_amount) : 'Free'}</strong>
              </span>
              {tx.delivery_fee ? (
                <span>
                  Delivery Fee: <strong>{formatPrice(tx.delivery_fee)}</strong>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {effectiveStatus === 'OVERDUE' && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Return deadline ({formatDate(tx.end_date)}) has passed. Please complete return documentation immediately.
            </span>
          </div>
        )}

        {tx.note && (
          <div className="mt-4 p-3 bg-[#F7F1E7] rounded-lg border border-[#E5DDD0]">
            <p className="text-[11px] font-semibold text-[#5E6472] mb-0.5">Requester Note</p>
            <p className="text-xs text-[#252A36]">{tx.note}</p>
          </div>
        )}
      </Card>

      {/* Parties */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { label: offerType === 'BUY' ? 'Buyer' : 'Borrower / Renter', person: tx.requester, isYou: isRequester },
          { label: 'Owner', person: tx.owner, isYou: isOwner },
        ].map(({ label, person, isYou }) => (
          <Card key={label} padding="sm">
            <p className="text-[11px] font-semibold text-[#7A7E89] mb-2">
              {label} {isYou && <span className="text-[#3049C7]">(You)</span>}
            </p>
            <Link href={`/profile/${person?.user_id}`} className="flex items-center gap-3 hover:opacity-85">
              <div className="w-9 h-9 bg-[#D8F36A] rounded-lg flex items-center justify-center text-xs font-bold text-[#252A36] shrink-0">
                {person?.display_name?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#252A36] truncate flex items-center gap-1">
                  {person?.display_name || 'Student'}
                  {person?.email_verified && <ShieldCheck className="h-3.5 w-3.5 text-[#3049C7]" />}
                </p>
                {person?.campus && <p className="text-xs text-[#5E6472] truncate">{person.campus}</p>}
              </div>
            </Link>
          </Card>
        ))}
      </div>

      {/* Role-Based Actions */}
      <TransactionActions
        transactionId={id}
        status={effectiveStatus}
        offerType={offerType}
        isOwner={isOwner}
        isRequester={isRequester}
        ownerHandoverConfirmedAt={tx.owner_handover_confirmed_at}
        recipientReceivedConfirmedAt={tx.recipient_received_confirmed_at}
        requesterReturnConfirmedAt={tx.requester_return_confirmed_at}
        ownerReturnConfirmedAt={tx.owner_return_confirmed_at}
        ownerCompletedConfirmedAt={tx.owner_completed_confirmed_at}
        requesterCompletedConfirmedAt={tx.requester_completed_confirmed_at}
      />

      {/* Digital Transaction Agreement */}
      {agreement && showAgreementAndPostAccept && (
        <DigitalAgreementCard
          transactionId={id}
          transactionStatus={effectiveStatus}
          agreement={agreement}
          isOwner={isOwner}
          isRequester={isRequester}
        />
      )}

      {/* Payment Evidence System */}
      {showAgreementAndPostAccept && (
        <PaymentEvidenceCard
          transactionId={id}
          offerType={offerType}
          payments={payments}
          currentUserId={userId}
          isOwner={isOwner}
        />
      )}

      {/* Delivery & Handover System */}
      {showAgreementAndPostAccept && (
        <DeliveryHandoverCard
          transactionId={id}
          transactionStatus={effectiveStatus}
          handoverMethod={tx.handover_method || 'MEETUP'}
          shipment={shipment}
          isOwner={isOwner}
          ownerHandoverConfirmedAt={tx.owner_handover_confirmed_at}
        />
      )}

      {/* Photo & Video Documentation Stages (A-D) */}
      {showAgreementAndPostAccept && (
        <TransactionEvidencePanel
          transactionId={id}
          offerType={offerType}
          status={effectiveStatus}
          evidence={evidence}
          isOwner={isOwner}
          isRequester={isRequester}
          ownerHandoverConfirmedAt={tx.owner_handover_confirmed_at}
          recipientReceivedConfirmedAt={tx.recipient_received_confirmed_at}
          requesterReturnConfirmedAt={tx.requester_return_confirmed_at}
          ownerReturnConfirmedAt={tx.owner_return_confirmed_at}
        />
      )}

      {/* Chronological Transaction Evidence Timeline */}
      <TransactionTimeline
        tx={tx}
        offerType={offerType}
        agreement={agreement}
        payments={payments}
        evidence={evidence}
        shipment={shipment}
        events={events}
      />

      {/* Review (only after COMPLETED) */}
      {canReview && <ReviewForm transactionId={id} revieweeId={revieweeId} />}
    </div>
  )
}
