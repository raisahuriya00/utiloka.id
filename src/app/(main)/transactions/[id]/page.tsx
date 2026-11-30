// src/app/(main)/transactions/[id]/page.tsx
import { notFound, redirect } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, Clock, CheckCircle, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevTransactionById, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { TransactionTypeBadge } from '@/components/ui/Badge'
import { STATUS_LABELS, STATUS_COLORS, formatDate, formatPrice } from '@/lib/utils'
import type { TransactionStatus } from '@/lib/types'
import TransactionActions from '@/components/transactions/TransactionActions'
import ReviewForm from '@/components/transactions/ReviewForm'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ id: string }> }

export default async function TransactionDetailPage({ params }: Props) {
  const { id } = await params
  let userId = ''
  let tx: any = null
  let events: any[] = []
  let existingReview: any = null

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')
    userId = user.id

    const { data, error } = await supabase
      .from('transactions')
      .select(`
        *,
        listing_offers(
          id, type, price, price_unit, deposit_amount, terms,
          listings(id, title, general_location,
            listing_images(image_url, sort_order)
          )
        ),
        requester:profiles!transactions_requester_id_fkey(user_id, display_name, avatar_url, campus),
        owner:profiles!transactions_owner_id_fkey(user_id, display_name, avatar_url, campus)
      `)
      .eq('id', id)
      .single()

    if (error || !data) notFound()
    tx = data

    const { data: evts } = await supabase
      .from('transaction_events')
      .select('*, profiles(user_id, display_name)')
      .eq('transaction_id', id)
      .order('created_at', { ascending: true })
    events = evts || []

    const { data: rev } = await supabase
      .from('reviews')
      .select('id')
      .eq('transaction_id', id)
      .eq('reviewer_id', user.id)
      .single()
    existingReview = rev
  } else {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login')
    userId = devUser.id
    const found = getDevTransactionById(id)
    if (!found.transaction) notFound()
    tx = found.transaction
    events = found.events
  }

  const user = { id: userId }
  const isParticipant = tx.requester_id === user.id || tx.owner_id === user.id
  if (!isParticipant) redirect('/transactions')

  const isOwner = tx.owner_id === user.id
  const isRequester = tx.requester_id === user.id

  const offer = tx.listing_offers as any
  const listing = offer?.listings as any
  const image = listing?.listing_images?.sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
  const requester = tx.requester as any
  const owner = tx.owner as any

  const statusColor = STATUS_COLORS[tx.status as TransactionStatus]
  const statusLabel = STATUS_LABELS[tx.status as TransactionStatus]

  const canReview = tx.status === 'COMPLETED' && !existingReview
  const revieweeId = isOwner ? tx.requester_id : tx.owner_id

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link href="/transactions" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#3049C7] mb-6 transition-colors">
        <ChevronLeft className="h-4 w-4" /> All Transactions
      </Link>

      {/* Item summary */}
      <Card className="mb-6">
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-gray-100">
            {image ? (
              <Image src={image.image_url} alt={listing?.title || ''} fill unoptimized={image.image_url.startsWith('data:') || image.image_url.endsWith('.svg')} className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-2xl">📦</div>
            )}
          </div>
          <div className="flex-1">
            <Link href={`/listings/${listing?.id}`} className="font-heading font-bold text-[#252A36] hover:text-[#3049C7] transition-colors">
              {listing?.title}
            </Link>
            <div className="flex items-center gap-2 mt-1">
              <TransactionTypeBadge type={offer?.type} />
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${statusColor}`}>{statusLabel}</span>
            </div>
            {offer?.type !== 'BUY' && tx.start_date && (
              <p className="text-xs text-gray-400 mt-1">{formatDate(tx.start_date)} → {formatDate(tx.end_date)}</p>
            )}
            {tx.total_amount && (
              <p className="text-xs text-gray-500 mt-0.5">Total: <strong>{formatPrice(tx.total_amount)}</strong></p>
            )}
          </div>
        </div>

        {tx.note && (
          <div className="mt-4 p-3 bg-[#F7F1E7] rounded-xl">
            <p className="text-xs font-semibold text-gray-500 mb-1">Message from requester</p>
            <p className="text-sm text-gray-700">{tx.note}</p>
          </div>
        )}

        {offer?.terms && (
          <div className="mt-3 p-3 bg-blue-50 rounded-xl">
            <p className="text-xs font-semibold text-blue-600 mb-1">Terms</p>
            <p className="text-xs text-blue-700">{offer.terms}</p>
          </div>
        )}
      </Card>

      {/* Parties */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {[
          { label: 'Requester', person: requester, isYou: isRequester },
          { label: 'Owner', person: owner, isYou: isOwner },
        ].map(({ label, person, isYou }) => (
          <Card key={label} padding="sm">
            <p className="text-xs font-semibold text-gray-400 mb-2">{label} {isYou && <span className="text-[#3049C7]">(You)</span>}</p>
            <div className="flex items-center gap-2">
              {person?.avatar_url ? (
                <Image src={person.avatar_url} alt={person.display_name} width={32} height={32} className="rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 bg-[#D8F36A] rounded-full flex items-center justify-center text-xs font-bold text-[#252A36]">
                  {person?.display_name?.[0]?.toUpperCase() || '?'}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-[#252A36]">{person?.display_name}</p>
                {person?.campus && <p className="text-xs text-gray-400">{person.campus}</p>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Actions */}
      <TransactionActions
        transactionId={id}
        status={tx.status as TransactionStatus}
        offerType={offer?.type}
        isOwner={isOwner}
        isRequester={isRequester}
      />

      {/* Timeline */}
      <div className="mt-6">
        <h3 className="font-heading font-semibold text-sm text-[#252A36] mb-4">Transaction History</h3>
        <div className="space-y-3">
          {(events || []).map((event: any, i: number) => (
            <div key={event.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  ['COMPLETED'].includes(event.status) ? 'bg-green-100' :
                  ['REJECTED', 'CANCELLED', 'DISPUTED'].includes(event.status) ? 'bg-red-100' :
                  'bg-blue-100'
                }`}>
                  {['COMPLETED'].includes(event.status) ? <CheckCircle className="h-4 w-4 text-green-600" /> :
                   ['REJECTED', 'CANCELLED'].includes(event.status) ? <XCircle className="h-4 w-4 text-red-500" /> :
                   <Clock className="h-4 w-4 text-blue-600" />}
                </div>
                {i < (events?.length || 0) - 1 && <div className="w-0.5 h-6 bg-gray-200 mt-1" />}
              </div>
              <div className="flex-1 pb-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[event.status as TransactionStatus]}`}>
                    {STATUS_LABELS[event.status as TransactionStatus]}
                  </span>
                  <span className="text-xs text-gray-400">{formatDate(event.created_at)}</span>
                </div>
                {event.note && <p className="text-xs text-gray-500 mt-1">{event.note}</p>}
                <p className="text-xs text-gray-400">{event.profiles?.display_name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Review */}
      {canReview && (
        <div className="mt-6">
          <ReviewForm transactionId={id} revieweeId={revieweeId} />
        </div>
      )}
    </div>
  )
}
