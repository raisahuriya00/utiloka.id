'use client'
// src/app/(main)/report/page.tsx
import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, ShieldAlert, CheckCircle2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { Card } from '@/components/ui/Card'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import { REPORT_CATEGORY_LABELS } from '@/lib/utils'
import type { EvidenceMediaItem, ReportCategory } from '@/lib/types'

const CATEGORY_OPTIONS = Object.entries(REPORT_CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}))

function ReportForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialType = searchParams.get('type') || 'transaction'
  const initialId = searchParams.get('id') || ''
  const initialTxId = searchParams.get('txId') || (initialType === 'transaction' ? initialId : '')
  const initialCategory = (searchParams.get('category') as ReportCategory) || 'ITEM_MISMATCH'

  const [targetType, setTargetType] = useState(initialType)
  const [targetId, setTargetId] = useState(initialId)
  const [transactionId, setTransactionId] = useState(initialTxId)
  const [category, setCategory] = useState<ReportCategory>(initialCategory)
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState<EvidenceMediaItem[]>([])
  const [userTransactions, setUserTransactions] = useState<Array<{ id: string; label: string }>>([])
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadTxOptions = async () => {
      try {
        const res = await fetch('/api/transactions')
        if (!res.ok) return
        const json = await res.json()
        const opts = (json.data || []).map((t: any) => ({
          id: t.id,
          label: `${t.listing_offers?.listings?.title || 'Transaction'} (#${String(t.id).slice(-6)} · ${t.status})`,
        }))
        setUserTransactions(opts)
        if (!initialId && opts.length > 0 && targetType === 'transaction') {
          setTargetId(opts[0].id)
          setTransactionId(opts[0].id)
        }
      } catch {
        // ignore if unauthenticated
      }
    }
    loadTxOptions()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    if (!targetId.trim() || !reason.trim()) {
      setError('Reference ID and detailed explanation are required.')
      return
    }
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId.trim(),
          transaction_id: transactionId.trim() || null,
          category,
          reason: reason.trim(),
          evidence_urls: evidence,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.data?.id) {
        setError(json.error || 'Failed to submit report. Please sign in and verify the target ID.')
        setLoading(false)
        return
      }
      setSubmitted(true)
      router.refresh()
    } catch {
      setError('Network error submitting report. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <Card className="max-w-lg mx-auto text-center">
        <CheckCircle2 className="h-10 w-10 text-emerald-700 mx-auto mb-3" />
        <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">Report Recorded</h2>
        <p className="text-sm text-[#5E6472] mb-6">
          Your report and supporting evidence have been saved. Moderators review evidence from both sides before recording a resolution.
        </p>
        <div className="flex gap-3">
          <Link href="/disputes" className="flex-1">
            <Button className="w-full">View Report History</Button>
          </Link>
          <Button variant="outline" onClick={() => router.back()} className="flex-1">
            Go Back
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="max-w-xl mx-auto">
      <div className="flex items-center gap-2 mb-2">
        <ShieldAlert className="h-5 w-5 text-[#D94E34]" />
        <h1 className="font-heading font-bold text-xl text-[#252A36]">Report an Issue or Dispute</h1>
      </div>
      <p className="text-xs text-[#5E6472] mb-6 leading-relaxed">
        Provide clear details and upload photo or video evidence. Moderators inspect transaction agreements, handover logs, and evidence before making neutral decisions.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Report Target"
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            options={[
              { value: 'transaction', label: 'Transaction Dispute' },
              { value: 'listing', label: 'Listing Issue' },
              { value: 'user', label: 'User Conduct / Fraud' },
            ]}
          />
          <Select
            label="Issue Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
            options={CATEGORY_OPTIONS}
          />
        </div>

        {targetType === 'transaction' && userTransactions.length > 0 && !initialId ? (
          <Select
            label="Select Transaction"
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value)
              setTransactionId(e.target.value)
            }}
            options={userTransactions.map((t) => ({ value: t.id, label: t.label }))}
          />
        ) : (
          <Input
            label="Target ID (Transaction, Listing, or User ID)"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder="Paste transaction, listing, or profile ID"
            required
          />
        )}

        {targetType !== 'transaction' && (
          <Input
            label="Related Transaction ID (optional)"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            placeholder="Link a transaction so moderators can inspect evidence"
          />
        )}

        <Textarea
          label="Detailed Explanation"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe what happened, timelines, discrepancies, or payment/delivery issues..."
          rows={4}
          required
        />

        <MediaCaptureUploader
          bucket="dispute-evidence"
          value={evidence}
          onChange={setEvidence}
          maxItems={5}
          allowVideo={true}
          label="Supporting Photo or Video Evidence (optional)"
          helperText="Private evidence accessible only to you and moderators."
        />

        <Button type="submit" variant="danger" size="lg" className="w-full" loading={loading}>
          Submit Report to Dispute Center
        </Button>
      </form>
    </Card>
  )
}

export default function ReportPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <Link href="/disputes" className="inline-flex items-center gap-1 text-sm text-[#5E6472] hover:text-[#3049C7] mb-6">
        <ChevronLeft className="h-4 w-4" /> Dispute Center
      </Link>
      <Suspense fallback={<div className="max-w-xl mx-auto h-96 bg-white rounded-xl animate-pulse" />}>
        <ReportForm />
      </Suspense>
    </div>
  )
}
