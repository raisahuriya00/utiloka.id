// src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type {
  TransactionType,
  ItemCondition,
  TransactionStatus,
  ListingStatus,
  HandoverMethod,
  CourierOption,
  PaymentType,
  PaymentStatus,
  EvidenceStage,
  ReportCategory,
  ReportStatus,
} from './types'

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

export function formatDateTime(date: string | null | undefined): string {
  if (!date) return '-'
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function formatRelativeDate(date: string): string {
  const now = new Date()
  const then = new Date(date)
  const diffMs = now.getTime() - then.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Today'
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
  BORROW: 'bg-[#D8F36A] text-[#252A36]',
  RENT: 'bg-[#3049C7] text-white',
  BUY: 'bg-[#F08062] text-white',
}

export const CONDITION_LABELS: Record<ItemCondition, string> = {
  NEW: 'New',
  LIKE_NEW: 'Like New',
  GOOD: 'Good',
  FAIR: 'Fair',
}

export const STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDING_OWNER: 'Pending Owner',
  REJECTED: 'Rejected',
  ACCEPTED: 'Accepted',
  AGREEMENT_PENDING: 'Agreement Pending',
  PAYMENT_PENDING: 'Payment Pending',
  PAYMENT_REJECTED: 'Payment Rejected',
  HANDOVER_PENDING: 'Handover Pending',
  SHIPPING_PENDING: 'Shipping Pending',
  HANDOVER_CONFIRMED: 'Handover Confirmed',
  ACTIVE: 'Active',
  RECEIVED: 'Received',
  RETURN_PENDING: 'Return Pending',
  OVERDUE: 'Overdue',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  DISPUTED: 'Disputed',
}

export const STATUS_COLORS: Record<TransactionStatus, string> = {
  PENDING_OWNER: 'bg-[#F2C75C]/25 text-[#6D4E00] border border-[#F2C75C]/50',
  REJECTED: 'bg-red-50 text-red-700 border border-red-200',
  ACCEPTED: 'bg-[#3049C7]/10 text-[#3049C7] border border-[#3049C7]/25',
  AGREEMENT_PENDING: 'bg-[#3049C7]/10 text-[#3049C7] border border-[#3049C7]/25',
  PAYMENT_PENDING: 'bg-[#F2C75C]/25 text-[#6D4E00] border border-[#F2C75C]/50',
  PAYMENT_REJECTED: 'bg-red-50 text-red-700 border border-red-200',
  HANDOVER_PENDING: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  SHIPPING_PENDING: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  HANDOVER_CONFIRMED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  ACTIVE: 'bg-[#D8F36A]/45 text-[#252A36] border border-[#b5d639]',
  RECEIVED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  RETURN_PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  OVERDUE: 'bg-red-100 text-red-800 border border-red-300',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  CANCELLED: 'bg-gray-100 text-gray-700 border border-gray-200',
  DISPUTED: 'bg-red-50 text-red-700 border border-red-200',
}

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  PAUSED: 'Paused',
  ARCHIVED: 'Archived',
}

export const HANDOVER_METHOD_LABELS: Record<HandoverMethod, string> = {
  MEETUP: 'Meet-up / Direct Handover',
  SELF_PICKUP: 'Self Pick-up',
  DELIVERY: 'Delivery (Courier)',
}

export const COURIER_OPTIONS: CourierOption[] = [
  'GoSend',
  'GrabExpress',
  'Lalamove',
  'JNE',
  'J&T Express',
  'Paxel',
]

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  ITEM_PURCHASE: 'Item Purchase',
  RENTAL_FEE: 'Rental Fee',
  DEPOSIT: 'Security Deposit',
  DELIVERY_FEE: 'Delivery Fee',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: 'Unpaid',
  PAYMENT_SUBMITTED: 'Payment Submitted',
  PAYMENT_CONFIRMED: 'Payment Confirmed',
  PAYMENT_REJECTED: 'Payment Rejected',
  REFUNDED: 'Refunded',
}

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, string> = {
  UNPAID: 'bg-gray-100 text-gray-700',
  PAYMENT_SUBMITTED: 'bg-[#F2C75C]/30 text-[#6D4E00]',
  PAYMENT_CONFIRMED: 'bg-emerald-100 text-emerald-800',
  PAYMENT_REJECTED: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-blue-100 text-blue-800',
}

export const EVIDENCE_STAGE_LABELS: Record<EvidenceStage, string> = {
  BEFORE_HANDOVER: 'Before Handover',
  AFTER_RECEIVING: 'After Receiving',
  BEFORE_RETURN: 'Before Return',
  AFTER_RETURN: 'After Return',
}

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  ITEM_MISMATCH: 'Item does not match description',
  ITEM_DAMAGED: 'Item is damaged',
  NOT_DELIVERED: 'Item was not delivered',
  NOT_RETURNED: 'Item was not returned',
  NO_HANDOVER: 'Owner did not hand over the item',
  PAYMENT_ISSUE: 'Payment evidence issue',
  SUSPECTED_FRAUD: 'Suspected fraud',
  OTHER: 'Other issue',
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: 'Open',
  UNDER_REVIEW: 'Under Review',
  REVIEWED: 'Reviewed',
  DISMISSED: 'Dismissed',
  ACTIONED: 'Actioned',
  RESOLVED: 'Resolved',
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

export function computeDays(startDate?: string | null, endDate?: string | null): number {
  if (!startDate || !endDate) return 1
  const diff = new Date(endDate).getTime() - new Date(startDate).getTime()
  return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function isTransactionOverdue(tx: { status: string; end_date?: string | null }): boolean {
  if (!tx.end_date) return false
  if (!['ACTIVE', 'HANDOVER_CONFIRMED', 'OVERDUE'].includes(tx.status)) return false
  const end = new Date(tx.end_date)
  end.setHours(23, 59, 59, 999)
  return Date.now() > end.getTime()
}

export const CATEGORIES = [
  { slug: 'lab-essentials', name: 'Lab Essentials', icon: 'flask', description: 'Coats, goggles & lab tools' },
  { slug: 'study-supplies', name: 'Study Supplies', icon: 'calculator', description: 'Calculators, calipers & kits' },
  { slug: 'tech-gadgets', name: 'Tech & Gadgets', icon: 'laptop', description: 'Audio, chargers & devices' },
  { slug: 'creative-tools', name: 'Creative Tools', icon: 'camera', description: 'Lights, mics & studio gear' },
  { slug: 'daily-essentials', name: 'Daily Essentials', icon: 'lamp', description: 'Kost & room essentials' },
  { slug: 'books-notes', name: 'Books & Notes', icon: 'book', description: 'Textbooks & study notes' },
  { slug: 'pre-loved-finds', name: 'Pre-loved Finds', icon: 'bag', description: 'Totes, storage & campus gear' },
] as const
