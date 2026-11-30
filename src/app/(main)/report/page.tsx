'use client'
// src/app/(main)/report/page.tsx
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Flag } from 'lucide-react'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import { Card } from '@/components/ui/Card'

function ReportForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const targetType = searchParams.get('type') || 'listing'
  const targetId = searchParams.get('id') || ''

  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetId || !reason.trim()) return
    setLoading(true)
    setError('')

    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: targetType, target_id: targetId, reason: reason.trim() }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to submit report.')
    } else {
      setSubmitted(true)
    }
    setLoading(false)
  }

  if (submitted) {
    return (
      <Card className="max-w-md mx-auto text-center">
        <div className="text-4xl mb-3">🛡️</div>
        <h2 className="font-heading font-bold text-xl text-[#252A36] mb-2">Report Submitted</h2>
        <p className="text-sm text-gray-500 mb-6">
          Thank you for helping keep Utiloka safe. Our moderation team will review this report shortly.
        </p>
        <Button onClick={() => router.back()} className="w-full">Go Back</Button>
      </Card>
    )
  }

  return (
    <Card className="max-w-md mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <Flag className="h-5 w-5 text-red-500" />
        <h1 className="font-heading font-bold text-xl text-[#252A36]">Report {targetType}</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        Let us know why this {targetType} violates Utiloka community or safety guidelines.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Textarea
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe the issue (e.g., prohibited item, misleading info, unsafe behavior)..."
          rows={4}
          required
        />
        <Button type="submit" variant="danger" className="w-full" loading={loading}>
          Submit Report
        </Button>
      </form>
    </Card>
  )
}

export default function ReportPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Link href="/shop" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#3049C7] mb-6">
        <ChevronLeft className="h-4 w-4" /> Back to Shop
      </Link>
      <Suspense fallback={<div className="max-w-md mx-auto h-72 bg-white rounded-2xl animate-pulse" />}>
        <ReportForm />
      </Suspense>
    </div>
  )
}
