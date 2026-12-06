'use client'
// src/components/admin/AdminReportActions.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import type { ReportStatus } from '@/lib/types'

interface Props {
  reportId: string
  currentStatus: ReportStatus
  targetType: string
  targetId: string
  hasTransaction?: boolean
}

export default function AdminReportActions({
  reportId,
  currentStatus,
  targetType,
  targetId,
  hasTransaction,
}: Props) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [resolution, setResolution] = useState('')
  const [partyMessage, setPartyMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const takeAction = async (status: ReportStatus, pauseListing = false) => {
    setLoading(true)
    await fetch('/api/admin/reports', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: reportId,
        status,
        admin_note: note.trim() || undefined,
        resolution_outcome: resolution.trim() || undefined,
        notify_parties_message: partyMessage.trim() || undefined,
      }),
    })
    if (pauseListing && targetType === 'listing') {
      await fetch(`/api/listings/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'PAUSED' }),
      })
    }
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="mt-3 pt-3 border-t border-[#F0EAE0] space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Input
          label="Investigation Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Findings from agreement & photo evidence..."
        />
        <Input
          label="Resolution Outcome"
          value={resolution}
          onChange={(e) => setResolution(e.target.value)}
          placeholder="e.g. Deposit returned, listing paused, mutual agreement..."
        />
      </div>

      {hasTransaction && (
        <Textarea
          label="Contact Involved Parties (sends notification to both owner & requester)"
          value={partyMessage}
          onChange={(e) => setPartyMessage(e.target.value)}
          placeholder="Request clarification or additional evidence from both parties..."
          rows={2}
        />
      )}

      <div className="flex flex-wrap gap-2">
        {currentStatus === 'OPEN' && (
          <Button size="sm" variant="outline" onClick={() => takeAction('UNDER_REVIEW')} disabled={loading}>
            Mark Under Review
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => takeAction('RESOLVED')} disabled={loading}>
          Record Resolution
        </Button>
        {targetType === 'listing' && (
          <Button size="sm" variant="danger" onClick={() => takeAction('ACTIONED', true)} disabled={loading}>
            Pause Listing &amp; Action
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => takeAction('DISMISSED')} disabled={loading}>
          Dismiss
        </Button>
      </div>
    </div>
  )
}
