'use client'
// src/components/transactions/ReviewForm.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Star } from 'lucide-react'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import { Card, CardHeader } from '@/components/ui/Card'

interface Props {
  transactionId: string
  revieweeId: string
}

export default function ReviewForm({ transactionId, revieweeId }: Props) {
  const router = useRouter()
  const [rating, setRating] = useState(0)
  const [hovered, setHovered] = useState(0)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return
    setLoading(true)
    setError('')

    const res = await fetch(`/api/transactions/${transactionId}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reviewee_id: revieweeId,
        rating,
        comment: comment.trim() || null,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to submit review')
    } else {
      setSubmitted(true)
      router.refresh()
    }
    setLoading(false)
  }

  if (submitted) {
    return (
      <Card padding="sm" className="text-center bg-emerald-50 border-emerald-200">
        <p className="font-semibold text-sm text-emerald-800">Review submitted! Thank you for building campus trust.</p>
      </Card>
    )
  }

  return (
    <Card padding="sm">
      <CardHeader
        title="Leave a Verified Review"
        description="Available once per user after a completed transaction."
      />
      {error && (
        <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="text-xs font-medium text-[#252A36] mb-1.5">Rating</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="p-0.5 cursor-pointer"
              >
                <Star
                  className={`h-6 w-6 transition-colors ${
                    (hovered || rating) >= star ? 'fill-[#F2C75C] text-[#F2C75C]' : 'text-[#D5CCBC]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
        <Textarea
          label="Comment (optional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How was the item condition, communication, and handover?"
          rows={3}
        />
        <Button type="submit" size="sm" loading={loading} disabled={!rating}>
          Submit Review
        </Button>
      </form>
    </Card>
  )
}
