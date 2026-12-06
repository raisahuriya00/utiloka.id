// src/app/admin/reports/page.tsx
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { hydrateProfilesMap } from '@/lib/supabase/queries'
import { getDevReports } from '@/lib/dev-store'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Flag } from 'lucide-react'
import { REPORT_CATEGORY_LABELS, REPORT_STATUS_LABELS, formatDateTime } from '@/lib/utils'
import AdminReportActions from '@/components/admin/AdminReportActions'
import type { Report, ReportCategory, ReportStatus } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function AdminReportsPage() {
  let reports: Report[] = []

  if (!isSupabaseConfigured()) {
    reports = getDevReports(undefined, true)
  } else {
    const supabase = await createClient()
    const { data } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
    const raw = (data as Report[]) || []
    const profileMap = await hydrateProfilesMap(
      supabase,
      raw.map((r) => r.reporter_id)
    )
    reports = raw.map((r) => ({ ...r, reporter: profileMap[r.reporter_id] }))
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
    <div>
      <div className="mb-8">
        <h1 className="font-heading font-bold text-2xl text-[#252A36] flex items-center gap-2">
          <Flag className="h-5 w-5 text-[#D94E34]" /> Disputes &amp; Reports
        </h1>
        <p className="text-sm text-[#5E6472] mt-1">
          Inspect transaction agreements, photo/video evidence, and payment proofs before recording neutral outcomes.
        </p>
      </div>

      {reports.length === 0 ? (
        <Card className="text-center py-12">
          <Flag className="h-10 w-10 mx-auto text-[#B5AEA0] mb-3" />
          <p className="font-semibold text-[#252A36]">No reports or disputes filed.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <Card key={report.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusBadge[report.status] || 'default'}>
                    {REPORT_STATUS_LABELS[report.status] || report.status}
                  </Badge>
                  <span className="text-xs font-semibold text-[#252A36]">
                    {REPORT_CATEGORY_LABELS[report.category as ReportCategory] || report.category}
                  </span>
                  <span className="text-[11px] text-[#7A7E89] uppercase">{report.target_type}</span>
                </div>
                <span className="text-xs text-[#7A7E89]">{formatDateTime(report.created_at)}</span>
              </div>

              <p className="text-sm text-[#252A36] mb-2">{report.reason}</p>
              <p className="text-xs text-[#5E6472] mb-2">
                Reported by: <strong>{report.reporter?.display_name || report.reporter_id}</strong>
              </p>

              {report.evidence_urls && report.evidence_urls.length > 0 && (
                <div className="flex flex-wrap gap-2 my-3">
                  {report.evidence_urls.map((ev, idx) =>
                    ev.media_type === 'video' ? (
                      <video key={idx} src={ev.url} controls className="w-32 h-24 rounded border border-[#E5DDD0]" />
                    ) : (
                      <a
                        key={idx}
                        href={ev.url}
                        target="_blank"
                        rel="noreferrer"
                        className="w-24 h-20 rounded overflow-hidden border border-[#E5DDD0] block"
                      >
                        <img src={ev.url} alt="Evidence" className="w-full h-full object-cover" />
                      </a>
                    )
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-4 text-xs my-2">
                {report.transaction_id && (
                  <Link href={`/transactions/${report.transaction_id}`} className="text-[#3049C7] font-semibold hover:underline">
                    Inspect Transaction Evidence &amp; Timeline →
                  </Link>
                )}
                {report.target_type === 'listing' && (
                  <Link href={`/listings/${report.target_id}`} className="text-[#3049C7] font-semibold hover:underline">
                    Inspect Listing →
                  </Link>
                )}
                {report.target_type === 'user' && (
                  <Link href={`/profile/${report.target_id}`} className="text-[#3049C7] font-semibold hover:underline">
                    Inspect User Profile →
                  </Link>
                )}
              </div>

              {report.admin_note && (
                <p className="text-xs text-[#5E6472] mt-2">
                  <strong>Investigation Note:</strong> {report.admin_note}
                </p>
              )}
              {report.resolution_outcome && (
                <p className="text-xs text-emerald-800 mt-1">
                  <strong>Resolution Outcome:</strong> {report.resolution_outcome}
                </p>
              )}

              {['OPEN', 'UNDER_REVIEW'].includes(report.status) && (
                <AdminReportActions
                  reportId={report.id}
                  currentStatus={report.status}
                  targetType={report.target_type}
                  targetId={report.target_id}
                  hasTransaction={Boolean(report.transaction_id)}
                />
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
