'use client'
// src/components/ui/Badge.tsx
import { cn } from '@/lib/utils'
import { TransactionType } from '@/lib/types'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'borrow' | 'rent' | 'buy' | 'success' | 'warning' | 'error' | 'outline'
  className?: string
  size?: 'sm' | 'md'
}

const variantClasses = {
  default: 'bg-gray-100 text-gray-800',
  borrow: 'badge-borrow',
  rent: 'badge-rent',
  buy: 'badge-buy',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-yellow-100 text-yellow-800',
  error: 'bg-red-100 text-red-800',
  outline: 'border border-[#3049C7] text-[#3049C7] bg-transparent',
}

export function Badge({ children, variant = 'default', className, size = 'sm' }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-semibold rounded-full',
        size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  )
}

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  const map: Record<TransactionType, { label: string; variant: BadgeProps['variant'] }> = {
    BORROW: { label: 'Borrow', variant: 'borrow' },
    RENT: { label: 'Rent', variant: 'rent' },
    BUY: { label: 'Buy', variant: 'buy' },
  }
  const { label, variant } = map[type]
  return <Badge variant={variant}>{label}</Badge>
}
