'use client'
// src/components/listings/RequestButton.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import type { TransactionType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface RequestButtonProps {
  offerId: string
  offerType: TransactionType
  listingId: string
  className?: string
}

export default function RequestButton({ offerId, offerType, listingId, className }: RequestButtonProps) {
  const router = useRouter()
  const handleClick = () => {
    router.push(`/listings/${listingId}/request?offerId=${offerId}&type=${offerType}`)
  }
  return (
    <Button size="sm" className={cn(className)} onClick={handleClick}>
      {offerType === 'BORROW' ? 'Request to Borrow' : offerType === 'RENT' ? 'Request to Rent' : 'Buy Now'}
    </Button>
  )
}
