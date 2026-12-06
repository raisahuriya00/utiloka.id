// src/app/(main)/disputes/page.tsx
import Link from 'next/link'
import { ShieldAlert, Plus, Scale, FileText, Clock } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getDevReports, getDevUser } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { REPORT_CATEGORY_LABELS, REPORT_STATUS_LABELS, formatDateTime } from '@/lib/utils'
import type { Report, ReportCategory, ReportStatus } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function DisputesCenterPage() {
  let userId: string | null = null
  let reports: Report[] = []

  if (!isSupabaseConfigured()) {
    const devUser = await getDevUser()
    userId = devUser?.id || null
    if (devUser) {
      reports = getDevReports(devUser.id, devUser.role === 'admin')
    }
  } else {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    userId = user?.id || null
    if (user) {
      const { data } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false })
      reports = (data as Report[]) || []
    }
  }

  const statusBadge: Record<ReportStatus, 'error' | 'warning' | 'default' | 'success'> = {
    OPEN: 'error',
    UNDER_REVIEW: 'warning',
    REVIEWED: 'warning',
    DISMISSED: 'default',
    ACTIONED: 'success',
    RESOLVED: 'success',
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
        <div>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[#252A36] flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-[#D94E34]" />
            Report &amp; Dispute Center
          </h1>
          <p className="text-sm text-[#5E6472] mt-1">
            Report mismatches, damaged returns, missing deliveries, payment issues, or suspected fraud.
          </p>
        </div>
        <Link href="/report">
          <Button size="sm">
            <Plus className="h-4 w-4" /> File a Report
          </Button>
        </Link>
      </div>

      {/* How Fair Resolution Works */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="sm" className="bg-[#FCFBF8]">
          <Scale className="h-5 w-5 text-[#3049C7] mb-2" />
          <h3 className="font-heading font-semibold text-sm text-[#252A36] mb-1">
            Neutral Evidence Review
          </h3>
          <p className="text-xs text-[#5E6472] leading-relaxed">
            Moderators do not automatically blame either party. Both sides can submit photos, videos, and context.
          </p>
        </Card>
        <Card padding="sm" className="bg-[#FCFBF8]">
          <FileText className="h-5 w-5 text-[#3049C7] mb-2" />
          <h3 className="font-heading font-semibold text-sm text-[#252A36] mb-1">
            Linked Transaction Records
          </h3>
          <p className="text-xs text-[#5E6472] leading-relaxed">
            Agreements, Before/After condition media, payment proofs, and courier details are reviewed together.
          </p>
        </Card>
        <Card padding="sm" className="bg-[#FCFBF8]">
          <Clock className="h-5 w-5 text-[#3049C7] mb-2" />
          <h3 className="font-heading font-semibold text-sm text-[#252A36] mb-1">
            Clear Status Tracking
          </h3>
          <p className="text-xs text-[#5E6472] leading-relaxed">
            Track whether your report is Open, Under Review, Actioned, Resolved, or Dismissed along with outcomes.
          </p>
        </Card>
      </div>

      {/* User Report History */}
      <section>
        <h2 className="font-heading font-semibold text-lg text-[#252A36] mb-4">
          Your Report &amp; Dispute History
        </h2>

        {!userId ? (
          <Card className="text-center py-12">
            <p className="text-sm text-[#5E6472] mb-4">Sign in to view or submit reports linked to your account.</p>
            <Link href="/login?redirect=/disputes">
              <Button size="sm">Sign In</Button>
            </Link>
          </Card>
        ) : reports.length === 0 ? (
          <Card className="text-center py-14 border-dashed">
            <ShieldAlert className="h-9 w-9 mx-auto text-[#B5AEA0] mb-3" />
            <p className="font-heading font-semibold text-[#252A36] mb-1">No reports filed</p>
            <p className="text-xs text-[#5E6472] mb-5">
              If a transaction goes wrong, submit a report from the transaction page or here.
            </p>
            <Link href="/report">
              <Button variant="outline" size="sm">
                Submit a Report
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <Card key={rep.id} padding="sm" className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={statusBadge[rep.status] || 'default'}>
                      {REPORT_STATUS_LABELS[rep.status] || rep.status}
                    </Badge>
                    <span className="text-xs font-semibold text-[#252A36]">
                      {REPORT_CATEGORY_LABELS[rep.category as ReportCategory] || rep.category}
                    </span>
                    <span className="text-[11px] text-[#7A7E89] uppercase">{rep.target_type}</span>
                  </div>
                  <span className="text-xs text-[#7A7E89]">{formatDateTime(rep.created_at)}</span>
                </div>

                <p className="text-sm text-[#252A36]">{rep.reason}</p>

                {rep.evidence_urls && rep.evidence_urls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {rep.evidence_urls.map((ev, idx) =>
                      ev.media_type === 'video' ? (
                        <video key={idx} src={ev.url} controls className="w-28 h-20 rounded border border-[#E5DDD0]" />
                      ) : (
                        <a
                          key={idx}
                          href={ev.url}
                          target="_blank"
                          rel="noreferrer"
                          className="w-20 h-16 rounded overflow-hidden border border-[#E5DDD0] block"
                        >
                          <img src={ev.url} alt="Report evidence" className="w-full h-full object-cover" />
                        </a>
                      )
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#5E6472] pt-1">
                  {rep.transaction_id && (
                    <Link href={`/transactions/${rep.transaction_id}`} className="text-[#3049C7] font-semibold hover:underline">
                      View Linked Transaction →
                    </Link>
                  )}
                  {rep.admin_note && (
                    <span>
                      <strong>Moderator Note:</strong> {rep.admin_note}
                    </span>
                  )}
                  {rep.resolution_outcome && (
                    <span className="text-emerald-800">
                      <strong>Resolution:</strong> {rep.resolution_outcome}
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
