// src/app/admin/reports/page.tsx
import { createClient } from '@/lib/supabase/server'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Flag } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import AdminReportActions from '@/components/admin/AdminReportActions'

export default async function AdminReportsPage() {
  const supabase = await createClient()

  const { data: reports } = await supabase
    .from('reports')
    .select('*, reporter:profiles!reports_reporter_id_fkey(user_id, display_name)')
    .order('created_at', { ascending: false })

  const statusBadge: Record<string, any> = {
    OPEN: 'error',
    REVIEWED: 'warning',
    DISMISSED: 'default',
    ACTIONED: 'success',
  }

  return (
    <div>
      <h1 className="font-heading font-bold text-2xl text-[#252A36] mb-8 flex items-center gap-2">
        <Flag className="h-6 w-6" /> Reports
      </h1>

      {!reports || reports.length === 0 ? (
        <Card className="text-center py-12">
          <Flag className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="font-semibold text-gray-700">No reports yet.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report: any) => (
            <Card key={report.id} padding="sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={statusBadge[report.status]}>{report.status}</Badge>
                    <span className="text-xs text-gray-400 uppercase font-semibold">{report.target_type}</span>
                  </div>
                  <p className="text-sm text-[#252A36] font-medium">{report.reason}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    By: {report.reporter?.display_name || 'Unknown'} · {formatDate(report.created_at)}
                  </p>
                  {report.target_type === 'listing' && (
                    <a href={`/listings/${report.target_id}`} target="_blank" className="text-xs text-[#3049C7] hover:underline mt-1 inline-block">
                      View listing →
                    </a>
                  )}
                  {report.admin_note && (
                    <p className="text-xs text-gray-500 mt-2 italic">Admin note: {report.admin_note}</p>
                  )}
                </div>
                {report.status === 'OPEN' && <AdminReportActions reportId={report.id} targetType={report.target_type} targetId={report.target_id} />}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
