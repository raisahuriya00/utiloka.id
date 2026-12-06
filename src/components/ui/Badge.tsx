'use client'
// src/components/ui/Badge.tsx
import { cn } from '@/lib/utils'
import type { TransactionType } from '@/lib/types'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'borrow' | 'rent' | 'buy' | 'success' | 'warning' | 'error' | 'outline'
  className?: string
  size?: 'sm' | 'md'
}

const variantClasses = {
  default: 'bg-[#EFE9DE] text-[#252A36]',
  borrow: 'badge-borrow',
  rent: 'badge-rent',
  buy: 'badge-buy',
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  warning: 'bg-[#F2C75C]/30 text-[#6D4E00] border border-[#F2C75C]/50',
  error: 'bg-red-50 text-red-700 border border-red-200',
  outline: 'border border-[#D8D0C2] text-[#252A36] bg-white',
}

export function Badge({ children, variant = 'default', className, size = 'sm' }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-semibold rounded-md tracking-tight',
        size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1',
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
  const entry = map[type] || { label: type, variant: 'default' }
  return <Badge variant={entry.variant}>{entry.label}</Badge>
}
