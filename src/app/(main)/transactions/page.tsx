// src/app/(main)/transactions/page.tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevTransactionsForUser, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { STATUS_LABELS, STATUS_COLORS, formatDate } from '@/lib/utils'
import { FileText, ChevronRight } from 'lucide-react'
import type { TransactionStatus } from '@/lib/types'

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
            listing_images(image_url, sort_order)
          )
        ),
        requester:profiles!transactions_requester_id_fkey(user_id, display_name, avatar_url),
        owner:profiles!transactions_owner_id_fkey(user_id, display_name, avatar_url)
      `)
      .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
    transactions = data || []
  } else {
    const devUser = await getDevUser()
    if (!devUser) redirect('/login?redirect=/transactions')
    userId = devUser.id
    transactions = getDevTransactionsForUser(devUser.id)
  }

  const user = { id: userId }

  const myRequests = (transactions || []).filter((t: any) => t.requester_id === user.id)
  const myListingsRequests = (transactions || []).filter((t: any) => t.owner_id === user.id)

  const TransactionRow = ({ tx }: { tx: any }) => {
    const offer = tx.listing_offers
    const listing = offer?.listings
    const image = listing?.listing_images?.sort((a: any, b: any) => a.sort_order - b.sort_order)?.[0]
    const isOwner = tx.owner_id === user!.id
    const counterparty = isOwner ? tx.requester : tx.owner

    return (
      <Link href={`/transactions/${tx.id}`}>
        <Card padding="sm" className="flex items-center gap-4 hover:border-[#3049C7] transition-colors cursor-pointer group">
          <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-gray-100">
            {image ? (
              <Image src={image.image_url} alt={listing?.title || ''} fill unoptimized={image.image_url.startsWith('data:') || image.image_url.endsWith('.svg')} className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xl">📦</div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-[#252A36] truncate">{listing?.title || 'Unknown Item'}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[tx.status as TransactionStatus]}`}>
                {STATUS_LABELS[tx.status as TransactionStatus]}
              </span>
              <span className="text-xs text-gray-400">{offer?.type}</span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {isOwner ? `From: ${counterparty?.display_name}` : `Owner: ${counterparty?.display_name}`}
              {tx.start_date && ` · ${formatDate(tx.start_date)}`}
            </p>
          </div>

          <ChevronRight className="h-4 w-4 text-gray-300 group-hover:text-[#3049C7] transition-colors shrink-0" />
        </Card>
      </Link>
    )
  }

  const EmptyState = ({ label }: { label: string }) => (
    <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-200">
      <FileText className="h-12 w-12 mx-auto text-gray-300 mb-4" />
      <p className="font-heading font-semibold text-gray-700 mb-2">No {label} yet</p>
      <p className="text-sm text-gray-500">
        {label === 'requests' ? 'Browse listings and submit your first request.' : 'Your listing requests will appear here.'}
      </p>
    </div>
  )

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8">Transactions</h1>

      <div className="space-y-10">
        <section>
          <h2 className="font-heading font-semibold text-lg text-[#252A36] mb-4 flex items-center gap-2">
            My Requests
            <span className="text-sm font-normal text-gray-400">({myRequests.length})</span>
          </h2>
          {myRequests.length === 0 ? <EmptyState label="requests" /> : (
            <div className="space-y-3">
              {myRequests.map((tx: any) => <TransactionRow key={tx.id} tx={tx} />)}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-heading font-semibold text-lg text-[#252A36] mb-4 flex items-center gap-2">
            Requests for My Listings
            <span className="text-sm font-normal text-gray-400">({myListingsRequests.length})</span>
          </h2>
          {myListingsRequests.length === 0 ? <EmptyState label="listing requests" /> : (
            <div className="space-y-3">
              {myListingsRequests.map((tx: any) => <TransactionRow key={tx.id} tx={tx} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
