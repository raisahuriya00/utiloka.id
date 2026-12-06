// src/app/(main)/transactions/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getDevTransactionsForUser, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { TransactionTypeBadge } from '@/components/ui/Badge'
import { STATUS_LABELS, STATUS_COLORS, HANDOVER_METHOD_LABELS, formatDate, isTransactionOverdue } from '@/lib/utils'
import { FileText, ChevronRight } from 'lucide-react'
import type { HandoverMethod, TransactionStatus, TransactionType } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function TransactionsPage() {
  let userId = ''
  let transactions: any[] = []

  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login?redirect=/transactions')
    userId = user.id

    const { data } = await supabase
      .from('transactions')
      .select(`
        *,
        listing_offers(
          id, type, price, price_unit,
          listings(id, title, general_location,
            listing_images(image_url, media_type, sort_order)
          )
        )
      `)
      .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
      .order('created_at', { ascending: false })

    const raw = data || []
    const profileMap = await hydrateProfilesMap(
      supabase,
      raw.flatMap((t: any) => [t.requester_id, t.owner_id])
    )
    transactions = raw.map((t: any) => ({
      ...t,
      requester: profileMap[t.requester_id],
      owner: profileMap[t.owner_id],
    }))
  } else {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/transactions')
    userId = devUser.id
    transactions = getDevTransactionsForUser(devUser.id)
  }

  const myRequests = transactions.filter((t) => t.requester_id === userId)
  const myListingsRequests = transactions.filter((t) => t.owner_id === userId)

  const TransactionRow = ({ tx }: { tx: any }) => {
    const offer = tx.listing_offers
    const listing = offer?.listings
    const image = listing?.listing_images
      ?.filter((m: any) => m.media_type !== 'video')
      ?.sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
    const isOwner = tx.owner_id === userId
    const counterparty = isOwner ? tx.requester : tx.owner
    const status = (tx.status === 'ACTIVE' && isTransactionOverdue(tx) ? 'OVERDUE' : tx.status) as TransactionStatus

    return (
      <Link href={`/transactions/${tx.id}`} className="block">
        <Card padding="sm" className="flex items-center gap-4 hover:border-[#3049C7] transition-colors cursor-pointer group">
          <div className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-[#EFE9DE] border border-[#E5DDD0]">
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
              <div className="w-full h-full flex items-center justify-center text-[10px] text-[#7A7E89]">No photo</div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-heading font-semibold text-sm text-[#252A36] truncate group-hover:text-[#3049C7]">
              {listing?.title || 'Unknown Item'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {offer?.type && <TransactionTypeBadge type={offer.type as TransactionType} />}
              <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${STATUS_COLORS[status]}`}>
                {STATUS_LABELS[status]}
              </span>
              {tx.handover_method && (
                <span className="text-[11px] text-[#5E6472]">
                  {HANDOVER_METHOD_LABELS[tx.handover_method as HandoverMethod]}
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A7E89] mt-1">
              {isOwner ? `From: ${counterparty?.display_name || 'Student'}` : `Owner: ${counterparty?.display_name || 'Student'}`}
              {tx.start_date && ` · ${formatDate(tx.start_date)} → ${formatDate(tx.end_date)}`}
            </p>
          </div>

          <ChevronRight className="h-4 w-4 text-[#ACA393] group-hover:text-[#3049C7] transition-colors shrink-0" />
        </Card>
      </Link>
    )
  }

  const EmptyState = ({ label }: { label: string }) => (
    <div className="text-center py-14 bg-white rounded-xl border border-dashed border-[#D8D0C2]">
      <FileText className="h-9 w-9 mx-auto text-[#B5AEA0] mb-3" />
      <p className="font-heading font-semibold text-[#252A36] mb-1">No {label} yet</p>
      <p className="text-xs text-[#5E6472]">
        {label === 'requests' ? 'Browse listings and submit your first request.' : 'Incoming requests for your items appear here.'}
      </p>
    </div>
  )

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8 pb-5 border-b border-[#E5DDD0] flex items-center justify-between">
        <div>
          <h1 className="font-heading font-bold text-2xl text-[#252A36]">Transactions</h1>
          <p className="text-sm text-[#5E6472] mt-1">
            Track agreements, payment proofs, handover media, and returns.
          </p>
        </div>
        <Link href="/disputes" className="text-xs font-semibold text-[#3049C7] hover:underline">
          Dispute Center →
        </Link>
      </div>

      <div className="space-y-10">
        <section>
          <h2 className="font-heading font-semibold text-base text-[#252A36] mb-3 flex items-center gap-2">
            My Requests
            <span className="text-xs font-normal text-[#7A7E89]">({myRequests.length})</span>
          </h2>
          {myRequests.length === 0 ? (
            <EmptyState label="requests" />
          ) : (
            <div className="space-y-3">
              {myRequests.map((tx: any) => (
                <TransactionRow key={tx.id} tx={tx} />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-heading font-semibold text-base text-[#252A36] mb-3 flex items-center gap-2">
            Requests for My Listings
            <span className="text-xs font-normal text-[#7A7E89]">({myListingsRequests.length})</span>
          </h2>
          {myListingsRequests.length === 0 ? (
            <EmptyState label="listing requests" />
          ) : (
            <div className="space-y-3">
              {myListingsRequests.map((tx: any) => (
                <TransactionRow key={tx.id} tx={tx} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
