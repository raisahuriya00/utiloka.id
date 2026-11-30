'use client'
// src/components/transactions/ReviewForm.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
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
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    await supabase.from('reviews').insert({
      transaction_id: transactionId,
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      rating,
      comment: comment.trim() || null,
    })
    setSubmitted(true)
    router.refresh()
    setLoading(false)
  }

  if (submitted) {
    return (
      <Card padding="sm" className="text-center bg-green-50 border-green-200">
        <p className="font-semibold text-green-700">✓ Review submitted! Thank you.</p>
      </Card>
    )
  }

  return (
    <Card padding="sm">
      <CardHeader title="Leave a Review" description="Rate your experience with this transaction." />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="text-sm font-medium text-[#252A36] mb-2">Rating</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="p-0.5"
              >
                <Star
                  className={`h-7 w-7 transition-colors ${(hovered || rating) >= star ? 'fill-[#F2C75C] text-[#F2C75C]' : 'text-gray-300'}`}
                />
              </button>
            ))}
          </div>
        </div>
        <Textarea
          label="Comment (optional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your experience..."
          rows={3}
        />
        <Button type="submit" size="sm" loading={loading} disabled={!rating}>
          Submit Review
        </Button>
      </form>
    </Card>
  )
}
