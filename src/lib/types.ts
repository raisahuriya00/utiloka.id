// src/lib/types.ts
// Core type definitions for Utiloka MVP

export type TransactionType = 'BORROW' | 'RENT' | 'BUY'
export type ItemCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR'
export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'ARCHIVED'
export type TransactionStatus =
  | 'PENDING_OWNER'
  | 'REJECTED'
  | 'ACCEPTED'
  | 'HANDOVER_CONFIRMED'
  | 'RETURN_PENDING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED'

export type UserRole = 'user' | 'admin'
export type ReportTargetType = 'listing' | 'user'
export type ReportStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED'

export interface Profile {
  user_id: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  campus: string | null
  general_location: string | null
  role: UserRole
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
  is_active: boolean
}

export interface ListingImage {
  id: string
  listing_id: string
  image_url: string
  sort_order: number
}

export interface ListingOffer {
  id: string
  listing_id: string
  type: TransactionType
  price: number | null
  price_unit: string | null
  deposit_amount: number | null
  availability_note: string | null
  terms: string | null
  is_active: boolean
  created_at: string
}

export interface Listing {
  id: string
  owner_id: string
  category_id: string
  title: string
  description: string
  condition: ItemCondition
  general_location: string
  status: ListingStatus
  is_demo?: boolean
  created_at: string
  updated_at: string
  // Joined fields
  profiles?: Profile
  categories?: Category
  listing_images?: ListingImage[]
  listing_offers?: ListingOffer[]
}

export interface Transaction {
  id: string
  offer_id: string
  requester_id: string
  owner_id: string
  start_date: string | null
  end_date: string | null
  total_amount: number | null
  status: TransactionStatus
  note: string | null
  created_at: string
  updated_at: string
  // Joined fields
  listing_offers?: ListingOffer & { listings?: Listing }
  requester?: Profile
  owner?: Profile
}

export interface TransactionEvent {
  id: string
  transaction_id: string
  actor_id: string
  status: TransactionStatus
  note: string | null
  created_at: string
  profiles?: Profile
}

export interface WishlistItem {
  user_id: string
  listing_id: string
  created_at: string
  listings?: Listing
}

export interface Review {
  id: string
  transaction_id: string
  reviewer_id: string
  reviewee_id: string
  rating: number
  comment: string | null
  created_at: string
  reviewer?: Profile
  reviewee?: Profile
}

export interface Notification {
  id: string
  user_id: string
  type: string
  message: string
  read_at: string | null
  link: string | null
  created_at: string
}

export interface Report {
  id: string
  reporter_id: string
  target_type: ReportTargetType
  target_id: string
  reason: string
  status: ReportStatus
  admin_note: string | null
  created_at: string
  reporter?: Profile
}

// Pagination helper
export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

// Filter types
export interface ListingFilters {
  search?: string
  category?: string
  type?: TransactionType
  condition?: ItemCondition
  location?: string
  minPrice?: number
  maxPrice?: number
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular'
  page?: number
  pageSize?: number
}
