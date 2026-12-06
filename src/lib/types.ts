// src/lib/types.ts
// Core type definitions for Utiloka Marketplace, Trust & Safety

export type TransactionType = 'BORROW' | 'RENT' | 'BUY'
export type ItemCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR'
export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'ARCHIVED'
export type MediaType = 'image' | 'video'

export type TransactionStatus =
  | 'PENDING_OWNER'
  | 'REJECTED'
  | 'ACCEPTED'
  | 'AGREEMENT_PENDING'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_REJECTED'
  | 'HANDOVER_PENDING'
  | 'SHIPPING_PENDING'
  | 'HANDOVER_CONFIRMED'
  | 'ACTIVE'
  | 'RECEIVED'
  | 'RETURN_PENDING'
  | 'OVERDUE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED'

export type HandoverMethod = 'MEETUP' | 'SELF_PICKUP' | 'DELIVERY'

export type CourierOption =
  | 'GoSend'
  | 'GrabExpress'
  | 'Lalamove'
  | 'JNE'
  | 'J&T Express'
  | 'Paxel'

export type PaymentType =
  | 'ITEM_PURCHASE'
  | 'RENTAL_FEE'
  | 'DEPOSIT'
  | 'DELIVERY_FEE'

export type PaymentStatus =
  | 'UNPAID'
  | 'PAYMENT_SUBMITTED'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_REJECTED'
  | 'REFUNDED'

export type EvidenceStage =
  | 'BEFORE_HANDOVER'
  | 'AFTER_RECEIVING'
  | 'BEFORE_RETURN'
  | 'AFTER_RETURN'

export type ReportCategory =
  | 'ITEM_MISMATCH'
  | 'ITEM_DAMAGED'
  | 'NOT_DELIVERED'
  | 'NOT_RETURNED'
  | 'NO_HANDOVER'
  | 'PAYMENT_ISSUE'
  | 'SUSPECTED_FRAUD'
  | 'OTHER'

export type UserRole = 'user' | 'admin'
export type ReportTargetType = 'listing' | 'user' | 'transaction'
export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED' | 'RESOLVED'

export interface Profile {
  user_id: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  campus: string | null
  general_location: string | null
  role: UserRole
  is_suspended?: boolean
  email_verified?: boolean
  phone_verified?: boolean
  completed_transactions_count?: number
  avg_rating?: number | null
  review_count?: number
  created_at: string
  updated_at: string
}

export interface UserPrivateDetails {
  user_id: string
  phone: string | null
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
  media_type?: MediaType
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
  damage_notes?: string | null
  included_accessories?: string | null
  general_location: string
  status: ListingStatus
  is_demo?: boolean
  view_count?: number
  created_at: string
  updated_at: string
  // Joined fields
  profiles?: Profile
  categories?: Category
  listing_images?: ListingImage[]
  listing_offers?: ListingOffer[]
}

export interface AgreementSnapshot {
  listing_id: string
  item_title: string
  owner_id: string
  owner_name: string
  requester_id: string
  requester_name: string
  transaction_type: TransactionType
  item_condition: ItemCondition
  damage_notes: string | null
  included_accessories: string | null
  unit_price: number | null
  price_unit: string | null
  total_item_amount: number | null
  deposit_amount: number | null
  delivery_fee: number | null
  start_date: string | null
  end_date: string | null
  return_deadline: string | null
  handover_method: HandoverMethod
  courier_name: string | null
  agreed_location: string
  agreed_time: string | null
  cancellation_conditions: string
  owner_responsibilities: string[]
  requester_responsibilities: string[]
  offer_terms: string | null
  captured_at: string
}

export interface TransactionAgreement {
  id: string
  transaction_id: string
  snapshot: AgreementSnapshot
  owner_approved_at: string | null
  requester_approved_at: string | null
  created_at: string
  updated_at: string
}

export interface TransactionPayment {
  id: string
  transaction_id: string
  payment_type: PaymentType
  amount: number
  paid_at: string | null
  sender_id: string
  sender_name?: string | null
  recipient_id: string
  recipient_name?: string | null
  notes: string | null
  proof_url: string | null
  status: PaymentStatus
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  created_at: string
  updated_at: string
}

export interface EvidenceMediaItem {
  url: string
  media_type: MediaType
  caption?: string
}

export interface EvidenceChecklist {
  condition_matches?: boolean
  accessories_complete?: boolean
  item_clean_and_functional?: boolean
  has_new_damage?: boolean
  damage_description?: string
}

export interface TransactionEvidence {
  id: string
  transaction_id: string
  stage: EvidenceStage
  actor_id: string
  media_items: EvidenceMediaItem[]
  checklist: EvidenceChecklist
  notes: string | null
  condition_ok: boolean
  created_at: string
  profiles?: Profile
}

export interface TransactionShipment {
  id: string
  transaction_id: string
  handover_method: HandoverMethod
  courier_name: string | null
  tracking_number: string | null
  delivery_fee: number | null
  pickup_location: string | null
  scheduled_time: string | null
  booking_proof_url: string | null
  booking_note: string | null
  shipped_at: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
}

export interface Transaction {
  id: string
  offer_id: string
  requester_id: string
  owner_id: string
  start_date: string | null
  end_date: string | null
  total_amount: number | null
  delivery_fee?: number | null
  handover_method?: HandoverMethod
  courier_name?: string | null
  handover_location?: string | null
  handover_time?: string | null
  status: TransactionStatus
  note: string | null
  owner_handover_confirmed_at?: string | null
  recipient_received_confirmed_at?: string | null
  requester_return_confirmed_at?: string | null
  owner_return_confirmed_at?: string | null
  owner_completed_confirmed_at?: string | null
  requester_completed_confirmed_at?: string | null
  overdue_at?: string | null
  created_at: string
  updated_at: string
  // Joined fields
  listing_offers?: ListingOffer & { listings?: Listing }
  requester?: Profile
  owner?: Profile
  agreement?: TransactionAgreement | null
  payments?: TransactionPayment[]
  evidence?: TransactionEvidence[]
  shipment?: TransactionShipment | null
}

export interface TransactionEvent {
  id: string
  transaction_id: string
  actor_id: string
  status: TransactionStatus | string
  note: string | null
  metadata?: Record<string, unknown> | null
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
  transaction_id?: string | null
  category: ReportCategory
  reason: string
  evidence_urls?: EvidenceMediaItem[]
  status: ReportStatus
  admin_note: string | null
  resolution_outcome?: string | null
  resolved_by?: string | null
  resolved_at?: string | null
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
