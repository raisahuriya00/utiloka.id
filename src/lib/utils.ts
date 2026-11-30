// src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { TransactionType, ItemCondition, TransactionStatus, ListingStatus } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(price: number | null | undefined, unit?: string | null): string {
  if (price === null || price === undefined) return 'Free'
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price)
  return unit ? `${formatted}/${unit}` : formatted
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '-'
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date))
}

export function formatRelativeDate(date: string): string {
  const now = new Date()
  const then = new Date(date)
  const diffMs = now.getTime() - then.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  return formatDate(date)
}

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  BORROW: 'Borrow',
  RENT: 'Rent',
  BUY: 'Buy',
}

export const TRANSACTION_TYPE_COLORS: Record<TransactionType, string> = {
  BORROW: 'bg-lime-200 text-lime-800',
  RENT: 'bg-blue-100 text-blue-800',
  BUY: 'bg-coral-100 text-orange-800',
}

export const CONDITION_LABELS: Record<ItemCondition, string> = {
  NEW: 'New',
  LIKE_NEW: 'Like New',
  GOOD: 'Good',
  FAIR: 'Fair',
}

export const STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDING_OWNER: 'Pending Response',
  REJECTED: 'Rejected',
  ACCEPTED: 'Accepted',
  HANDOVER_CONFIRMED: 'Handover Confirmed',
  RETURN_PENDING: 'Return Pending',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  DISPUTED: 'Disputed',
}

export const STATUS_COLORS: Record<TransactionStatus, string> = {
  PENDING_OWNER: 'bg-yellow-100 text-yellow-800',
  REJECTED: 'bg-red-100 text-red-800',
  ACCEPTED: 'bg-blue-100 text-blue-800',
  HANDOVER_CONFIRMED: 'bg-purple-100 text-purple-800',
  RETURN_PENDING: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-gray-100 text-gray-800',
  DISPUTED: 'bg-red-100 text-red-800',
}

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  PAUSED: 'Paused',
  ARCHIVED: 'Archived',
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
}

export const CATEGORIES = [
  { slug: 'lab-essentials', name: 'Lab Essentials', icon: '🧪', color: 'bg-blue-50 text-blue-700' },
  { slug: 'study-supplies', name: 'Study Supplies', icon: '📚', color: 'bg-yellow-50 text-yellow-700' },
  { slug: 'tech-gadgets', name: 'Tech & Gadgets', icon: '💻', color: 'bg-purple-50 text-purple-700' },
  { slug: 'creative-tools', name: 'Creative Tools', icon: '🎨', color: 'bg-pink-50 text-pink-700' },
  { slug: 'daily-essentials', name: 'Daily Essentials', icon: '🏠', color: 'bg-green-50 text-green-700' },
  { slug: 'books-notes', name: 'Books & Notes', icon: '📖', color: 'bg-orange-50 text-orange-700' },
  { slug: 'pre-loved-finds', name: 'Pre-loved Finds', icon: '♻️', color: 'bg-teal-50 text-teal-700' },
]
