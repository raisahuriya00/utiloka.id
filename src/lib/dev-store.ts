// src/lib/dev-store.ts
// Server-side development fallback store when Supabase credentials are not configured.
// Supports Vercel (/tmp fallback when project root is read-only) and local disk (.dev-data.json).
// Keeps user-created listings separate from SAMPLE_LISTINGS while implementing full
// agreements, payments, evidence stages, delivery, two-party confirmation, reviews, and disputes.

import fs from 'fs'
import path from 'path'
import { cookies } from 'next/headers'
import type {
  EvidenceChecklist,
  EvidenceMediaItem,
  EvidenceStage,
  HandoverMethod,
  Listing,
  ListingOffer,
  PaymentStatus,
  PaymentType,
  Profile,
  Report,
  ReportCategory,
  ReportStatus,
  ReportTargetType,
  Review,
  Transaction,
  TransactionAgreement,
  TransactionEvent,
  TransactionEvidence,
  TransactionPayment,
  TransactionShipment,
  TransactionStatus,
  UserRole,
} from './types'
import { CATEGORIES, isTransactionOverdue } from './utils'
import { getSampleListingById, getSampleProfileById, SAMPLE_LISTINGS, SAMPLE_PROFILES } from './sample-listings'
import {
  areAllPaymentsConfirmed,
  buildAgreementSnapshot,
  computeOfferTotalAmount,
  getExpectedPayments,
  requiresAnyPayment,
  validateStatusTransition,
} from './transaction-rules'

export interface DevUser {
  id: string
  email: string
  display_name: string
  campus: string
  role?: UserRole
  phone?: string | null
  phone_verified?: boolean
  email_verified?: boolean
  bio?: string | null
  general_location?: string | null
}

interface DevNotification {
  id: string
  user_id: string
  type: string
  message: string
  link: string | null
  read_at: string | null
  created_at: string
}

interface DevDatabase {
  profiles: Record<string, Profile>
  privateDetails: Record<string, { phone: string | null; updated_at: string }>
  listings: Listing[]
  transactions: Transaction[]
  agreements: TransactionAgreement[]
  payments: TransactionPayment[]
  evidence: TransactionEvidence[]
  shipments: TransactionShipment[]
  events: TransactionEvent[]
  wishlist: { user_id: string; listing_id: string; created_at: string }[]
  reviews: Review[]
  reports: Report[]
  notifications: DevNotification[]
}

export const DEV_AUTH_COOKIE = 'utiloka_dev_user'

function resolveDataFilePath(): string {
  const localPath = path.join(process.cwd(), '.dev-data.json')
  try {
    // On Vercel serverless, process.cwd() (/var/task) is read-only.
    fs.accessSync(process.cwd(), fs.constants.W_OK)
    return localPath
  } catch {
    return '/tmp/utiloka-dev-data.json'
  }
}

export function resolveUploadDir(): string {
  const localDir = path.join(process.cwd(), '.dev-uploads')
  try {
    fs.accessSync(process.cwd(), fs.constants.W_OK)
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true })
    return localDir
  } catch {
    const tmpDir = '/tmp/utiloka-dev-uploads'
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })
    return tmpDir
  }
}

function readDb(): DevDatabase {
  const filePath = resolveDataFilePath()
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8')
      const parsed = JSON.parse(raw)
      return {
        profiles: parsed.profiles || {},
        privateDetails: parsed.privateDetails || {},
        listings: parsed.listings || [],
        transactions: parsed.transactions || [],
        agreements: parsed.agreements || [],
        payments: parsed.payments || [],
        evidence: parsed.evidence || [],
        shipments: parsed.shipments || [],
        events: parsed.events || [],
        wishlist: parsed.wishlist || [],
        reviews: parsed.reviews || [],
        reports: parsed.reports || [],
        notifications: parsed.notifications || [],
      }
    }
  } catch {
    // ignore corrupt file
  }
  return {
    profiles: {},
    privateDetails: {},
    listings: [],
    transactions: [],
    agreements: [],
    payments: [],
    evidence: [],
    shipments: [],
    events: [],
    wishlist: [],
    reviews: [],
    reports: [],
    notifications: [],
  }
}

function writeDb(db: DevDatabase) {
  const filePath = resolveDataFilePath()
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8')
}

export async function getDevUser(): Promise<DevUser | null> {
  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get(DEV_AUTH_COOKIE)?.value
    if (!raw) return null
    return JSON.parse(raw) as DevUser
  } catch {
    return null
  }
}

export function devUserToProfile(u: DevUser): Profile {
  const db = readDb()
  const stored = db.profiles[u.id]
  const now = new Date().toISOString()
  if (stored) {
    return {
      ...stored,
      display_name: stored.display_name || u.display_name,
      campus: stored.campus || u.campus,
    }
  }
  return {
    user_id: u.id,
    display_name: u.display_name,
    avatar_url: null,
    bio: u.bio ?? 'Campus community member (Development Mode)',
    campus: u.campus,
    general_location: u.general_location ?? u.campus,
    role: u.role || 'user',
    email_verified: u.email_verified ?? true,
    phone_verified: u.phone_verified ?? false,
    completed_transactions_count: 0,
    avg_rating: null,
    review_count: 0,
    created_at: now,
    updated_at: now,
  }
}

export function getDevProfileWithTrust(userId: string): Profile | undefined {
  const db = readDb()
  const sample = getSampleProfileById(userId)
  const stored = db.profiles[userId]
  const base = stored || sample
  if (!base) return undefined

  const userReviews = db.reviews.filter((r) => r.reviewee_id === userId)
  const completedCount = db.transactions.filter(
    (t) => t.status === 'COMPLETED' && (t.owner_id === userId || t.requester_id === userId)
  ).length

  const baseCompleted = base.completed_transactions_count || 0
  const baseReviewCount = base.review_count || 0
  const totalReviews = baseReviewCount + userReviews.length

  let avgRating = base.avg_rating ?? null
  if (userReviews.length > 0) {
    const sumNew = userReviews.reduce((s, r) => s + r.rating, 0)
    const sumOld = (base.avg_rating || 0) * baseReviewCount
    avgRating = Number(((sumOld + sumNew) / totalReviews).toFixed(1))
  }

  return {
    ...base,
    completed_transactions_count: baseCompleted + completedCount,
    avg_rating: avgRating,
    review_count: totalReviews,
  }
}

export function updateDevProfile(
  user: DevUser,
  updates: {
    display_name?: string
    bio?: string
    campus?: string
    general_location?: string
    avatar_url?: string | null
    phone?: string | null
    phone_verified?: boolean
  }
): { profile: Profile; phone: string | null } {
  const db = readDb()
  const existing = devUserToProfile(user)
  const now = new Date().toISOString()

  const nextProfile: Profile = {
    ...existing,
    display_name: updates.display_name ?? existing.display_name,
    bio: updates.bio ?? existing.bio,
    campus: updates.campus ?? existing.campus,
    general_location: updates.general_location ?? existing.general_location,
    avatar_url: updates.avatar_url !== undefined ? updates.avatar_url : existing.avatar_url,
    phone_verified: updates.phone_verified ?? (updates.phone ? true : existing.phone_verified),
    updated_at: now,
  }

  db.profiles[user.id] = nextProfile

  if (updates.phone !== undefined) {
    db.privateDetails[user.id] = {
      phone: updates.phone ? updates.phone.trim() : null,
      updated_at: now,
    }
  }

  writeDb(db)
  return {
    profile: nextProfile,
    phone: db.privateDetails[user.id]?.phone ?? null,
  }
}

export function getDevPrivatePhone(userId: string): string | null {
  const db = readDb()
  return db.privateDetails[userId]?.phone ?? null
}

// ---------------- LISTINGS ----------------

export function getDevListings(ownerId?: string): Listing[] {
  const db = readDb()
  if (ownerId) {
    return db.listings.filter((l) => l.owner_id === ownerId && l.status !== 'ARCHIVED')
  }
  return db.listings.filter((l) => l.status === 'PUBLISHED')
}

export function getDevListingById(id: string): Listing | undefined {
  const db = readDb()
  const found = db.listings.find((l) => l.id === id)
  if (found) return found
  return getSampleListingById(id)
}

export function getAllCatalogListings(): Listing[] {
  const userListings = getDevListings()
  return [...userListings, ...SAMPLE_LISTINGS]
}

export function createDevListing(
  user: DevUser,
  input: {
    title: string
    description: string
    category_slug?: string
    condition: Listing['condition']
    damage_notes?: string | null
    included_accessories?: string | null
    general_location: string
    status?: Listing['status']
    offers: Array<{
      type: ListingOffer['type']
      price: number | null
      price_unit: string | null
      deposit_amount: number | null
      availability_note: string | null
      terms: string | null
    }>
    media: Array<{ url: string; media_type?: 'image' | 'video' }>
  }
): Listing {
  const db = readDb()
  const now = new Date().toISOString()
  const id = `user-listing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const cat = CATEGORIES.find((c) => c.slug === input.category_slug)

  const listing: Listing = {
    id,
    owner_id: user.id,
    category_id: cat ? `cat-${cat.slug}` : '',
    title: input.title,
    description: input.description,
    condition: input.condition,
    damage_notes: input.damage_notes || null,
    included_accessories: input.included_accessories || null,
    general_location: input.general_location,
    status: input.status || 'PUBLISHED',
    is_demo: false,
    created_at: now,
    updated_at: now,
    profiles: getDevProfileWithTrust(user.id) || devUserToProfile(user),
    categories: cat
      ? { id: `cat-${cat.slug}`, name: cat.name, slug: cat.slug, icon: cat.icon, is_active: true }
      : undefined,
    listing_images: input.media.map((m, idx) => ({
      id: `img-${Date.now()}-${idx}`,
      listing_id: id,
      image_url: m.url,
      media_type: m.media_type || 'image',
      sort_order: idx,
    })),
    listing_offers: input.offers.map((o, idx) => ({
      id: `offer-${Date.now()}-${idx}`,
      listing_id: id,
      type: o.type,
      price: o.price,
      price_unit: o.price_unit,
      deposit_amount: o.deposit_amount,
      availability_note: o.availability_note,
      terms: o.terms,
      is_active: true,
      created_at: now,
    })),
  }

  db.listings.unshift(listing)
  writeDb(db)
  return listing
}

export function updateDevListing(
  id: string,
  ownerId: string,
  updates: Partial<
    Pick<Listing, 'title' | 'description' | 'condition' | 'damage_notes' | 'included_accessories' | 'general_location' | 'status'>
  > & {
    category_slug?: string
    media?: Array<{ url: string; media_type?: 'image' | 'video' }>
    offers?: Array<{
      id?: string
      type: ListingOffer['type']
      price: number | null
      price_unit: string | null
      deposit_amount: number | null
      availability_note: string | null
      terms: string | null
    }>
  }
): Listing | null {
  const db = readDb()
  const idx = db.listings.findIndex((l) => l.id === id)
  if (idx === -1) return null
  if (db.listings[idx].owner_id !== ownerId) return null

  const current = db.listings[idx]
  const cat = updates.category_slug ? CATEGORIES.find((c) => c.slug === updates.category_slug) : undefined
  const now = new Date().toISOString()

  const updated: Listing = {
    ...current,
    title: updates.title ?? current.title,
    description: updates.description ?? current.description,
    condition: updates.condition ?? current.condition,
    damage_notes: updates.damage_notes !== undefined ? updates.damage_notes : current.damage_notes,
    included_accessories:
      updates.included_accessories !== undefined ? updates.included_accessories : current.included_accessories,
    general_location: updates.general_location ?? current.general_location,
    status: updates.status ?? current.status,
    categories: cat
      ? { id: `cat-${cat.slug}`, name: cat.name, slug: cat.slug, icon: cat.icon, is_active: true }
      : current.categories,
    listing_images: updates.media
      ? updates.media.map((m, i) => ({
          id: `img-${Date.now()}-${i}`,
          listing_id: id,
          image_url: m.url,
          media_type: m.media_type || 'image',
          sort_order: i,
        }))
      : current.listing_images,
    listing_offers: updates.offers
      ? updates.offers.map((o, i) => ({
          id: o.id || `offer-${Date.now()}-${i}`,
          listing_id: id,
          type: o.type,
          price: o.price,
          price_unit: o.price_unit,
          deposit_amount: o.deposit_amount,
          availability_note: o.availability_note,
          terms: o.terms,
          is_active: true,
          created_at: now,
        }))
      : current.listing_offers,
    updated_at: now,
  }

  db.listings[idx] = updated
  writeDb(db)
  return updated
}

export function deleteDevListing(id: string, ownerId: string): boolean {
  const db = readDb()
  const idx = db.listings.findIndex((l) => l.id === id)
  if (idx === -1 || db.listings[idx].owner_id !== ownerId) return false
  db.listings[idx].status = 'ARCHIVED'
  db.listings[idx].updated_at = new Date().toISOString()
  writeDb(db)
  return true
}

export function findOfferAndListing(offerId: string): { listing: Listing; offer: ListingOffer } | null {
  const all = getAllCatalogListings()
  for (const listing of all) {
    const offer = listing.listing_offers?.find((o) => o.id === offerId && o.is_active)
    if (offer) return { listing, offer }
  }
  return null
}

// ---------------- TRANSACTIONS ----------------

function pushDevNotification(db: DevDatabase, user_id: string, type: string, message: string, link: string) {
  db.notifications.unshift({
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    user_id,
    type,
    message,
    link,
    read_at: null,
    created_at: new Date().toISOString(),
  })
}

function hydrateTransaction(db: DevDatabase, tx: Transaction): Transaction {
  const agreement = db.agreements.find((a) => a.transaction_id === tx.id) || null
  const payments = db.payments.filter((p) => p.transaction_id === tx.id)
  const evidence = db.evidence.filter((e) => e.transaction_id === tx.id)
  const shipment = db.shipments.find((s) => s.transaction_id === tx.id) || null

  // Check overdue dynamically for BORROW / RENT
  let status = tx.status
  if (status === 'ACTIVE' && isTransactionOverdue(tx)) {
    status = 'OVERDUE'
  }

  return {
    ...tx,
    status,
    agreement,
    payments,
    evidence,
    shipment,
  }
}

export function createDevTransaction(
  requester: DevUser,
  input: {
    offer_id: string
    start_date?: string | null
    end_date?: string | null
    note?: string | null
    handover_method?: HandoverMethod
    courier_name?: string | null
    delivery_fee?: number | null
    handover_location?: string | null
    handover_time?: string | null
  }
): { data?: Transaction; error?: string; statusCode?: number } {
  const found = findOfferAndListing(input.offer_id)
  if (!found) return { error: 'Offer not found or inactive', statusCode: 404 }

  const { listing, offer } = found
  if (listing.status !== 'PUBLISHED') return { error: 'Listing is not available', statusCode: 400 }
  if (listing.owner_id === requester.id) return { error: 'You cannot request your own listing', statusCode: 400 }

  if (offer.type !== 'BUY') {
    if (!input.start_date || !input.end_date) {
      return { error: 'Start date and end date are required for Borrow/Rent', statusCode: 400 }
    }
    if (new Date(input.end_date) < new Date(input.start_date)) {
      return { error: 'End date must be on or after start date', statusCode: 400 }
    }
  }

  const handoverMethod: HandoverMethod = input.handover_method || 'MEETUP'
  if (handoverMethod === 'DELIVERY' && !input.courier_name) {
    return { error: 'Please select a courier option for delivery', statusCode: 400 }
  }

  const deliveryFee = handoverMethod === 'DELIVERY' ? Math.max(0, Number(input.delivery_fee || 0)) : 0
  const itemAmount = computeOfferTotalAmount(offer, input.start_date, input.end_date)

  const db = readDb()
  const now = new Date().toISOString()
  const txId = `tx-dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const ownerProfile =
    getDevProfileWithTrust(listing.owner_id) ||
    listing.profiles ||
    getSampleProfileById(listing.owner_id) ||
    devUserToProfile(requester)
  const requesterProfile = getDevProfileWithTrust(requester.id) || devUserToProfile(requester)

  const agreedLocation = input.handover_location?.trim() || listing.general_location

  const tx: Transaction = {
    id: txId,
    offer_id: offer.id,
    requester_id: requester.id,
    owner_id: listing.owner_id,
    start_date: input.start_date || null,
    end_date: input.end_date || null,
    total_amount: itemAmount,
    delivery_fee: deliveryFee,
    handover_method: handoverMethod,
    courier_name: handoverMethod === 'DELIVERY' ? input.courier_name || null : null,
    handover_location: agreedLocation,
    handover_time: input.handover_time || null,
    status: 'PENDING_OWNER',
    note: input.note || null,
    created_at: now,
    updated_at: now,
    listing_offers: {
      ...offer,
      listings: listing,
    },
    requester: requesterProfile,
    owner: ownerProfile,
  }

  // Create immutable agreement snapshot
  const snapshot = buildAgreementSnapshot({
    listing,
    offer,
    owner: ownerProfile,
    requester: requesterProfile,
    startDate: input.start_date || null,
    endDate: input.end_date || null,
    totalItemAmount: itemAmount,
    handoverMethod,
    courierName: handoverMethod === 'DELIVERY' ? input.courier_name || null : null,
    deliveryFee,
    agreedLocation,
    agreedTime: input.handover_time || null,
  })

  db.agreements.push({
    id: `agr-${Date.now()}`,
    transaction_id: txId,
    snapshot,
    owner_approved_at: null,
    requester_approved_at: null,
    created_at: now,
    updated_at: now,
  })

  // Create expected payment obligation records (if any apply)
  const expectedPayments = getExpectedPayments({
    offerType: offer.type,
    totalItemAmount: itemAmount,
    depositAmount: offer.deposit_amount ?? null,
    handoverMethod,
    deliveryFee,
  })

  for (const item of expectedPayments) {
    db.payments.push({
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      transaction_id: txId,
      payment_type: item.payment_type,
      amount: item.amount,
      paid_at: null,
      sender_id: requester.id,
      sender_name: requesterProfile.display_name,
      recipient_id: listing.owner_id,
      recipient_name: ownerProfile.display_name,
      notes: null,
      proof_url: null,
      status: 'UNPAID',
      reviewed_by: null,
      reviewed_at: null,
      review_note: null,
      created_at: now,
      updated_at: now,
    })
  }

  // Create initial shipment/handover record
  db.shipments.push({
    id: `shp-${Date.now()}`,
    transaction_id: txId,
    handover_method: handoverMethod,
    courier_name: handoverMethod === 'DELIVERY' ? input.courier_name || null : null,
    tracking_number: null,
    delivery_fee: deliveryFee,
    pickup_location: agreedLocation,
    scheduled_time: input.handover_time || null,
    booking_proof_url: null,
    booking_note: null,
    shipped_at: null,
    delivered_at: null,
    created_at: now,
    updated_at: now,
  })

  db.transactions.unshift(tx)
  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: txId,
    actor_id: requester.id,
    status: 'PENDING_OWNER',
    note: `Request submitted (${handoverMethod}${handoverMethod === 'DELIVERY' && input.courier_name ? ` via ${input.courier_name}` : ''}).`,
    created_at: now,
    profiles: requesterProfile,
  })

  pushDevNotification(
    db,
    listing.owner_id,
    'NEW_REQUEST',
    `${requesterProfile.display_name} requested to ${offer.type.toLowerCase()} "${listing.title}".`,
    `/transactions/${txId}`
  )

  writeDb(db)
  return { data: hydrateTransaction(db, tx) }
}

export function getDevTransactionsForUser(userId: string): Transaction[] {
  const db = readDb()
  return db.transactions
    .filter((t) => t.requester_id === userId || t.owner_id === userId)
    .map((t) => hydrateTransaction(db, t))
}

export function getDevTransactionById(
  id: string
): { transaction?: Transaction; events: TransactionEvent[]; reports: Report[]; reviews: Review[] } {
  const db = readDb()
  const found = db.transactions.find((t) => t.id === id)
  if (!found) return { events: [], reports: [], reviews: [] }
  const transaction = hydrateTransaction(db, found)
  const events = db.events.filter((e) => e.transaction_id === id)
  const reports = db.reports.filter((r) => r.transaction_id === id)
  const reviews = db.reviews.filter((r) => r.transaction_id === id)
  return { transaction, events, reports, reviews }
}

export function approveDevAgreement(
  txId: string,
  actor: DevUser,
  updates?: { delivery_fee?: number; agreed_location?: string; agreed_time?: string }
): { data?: TransactionAgreement; transactionStatus?: TransactionStatus; error?: string } {
  const db = readDb()
  const txIdx = db.transactions.findIndex((t) => t.id === txId)
  const agrIdx = db.agreements.findIndex((a) => a.transaction_id === txId)
  if (txIdx === -1 || agrIdx === -1) return { error: 'Transaction agreement not found' }

  const tx = db.transactions[txIdx]
  if (tx.owner_id !== actor.id && tx.requester_id !== actor.id) {
    return { error: 'Forbidden' }
  }
  if (!['ACCEPTED', 'AGREEMENT_PENDING'].includes(tx.status)) {
    return { error: 'Agreement can only be approved during the Agreement Pending stage' }
  }

  const now = new Date().toISOString()
  const agr = db.agreements[agrIdx]

  // Only before both approve can agreed delivery fee or meetup spot be confirmed by owner
  let updatedSnapshot = agr.snapshot
  if (updates && tx.owner_id === actor.id && !agr.requester_approved_at) {
    const newFee =
      updates.delivery_fee !== undefined && tx.handover_method === 'DELIVERY'
        ? Math.max(0, Number(updates.delivery_fee))
        : updatedSnapshot.delivery_fee
    updatedSnapshot = {
      ...updatedSnapshot,
      delivery_fee: newFee,
      agreed_location: updates.agreed_location?.trim() || updatedSnapshot.agreed_location,
      agreed_time: updates.agreed_time !== undefined ? updates.agreed_time : updatedSnapshot.agreed_time,
    }
    if (updates.delivery_fee !== undefined && tx.handover_method === 'DELIVERY') {
      tx.delivery_fee = newFee || 0
      const feePaymentIdx = db.payments.findIndex(
        (p) => p.transaction_id === txId && p.payment_type === 'DELIVERY_FEE'
      )
      if (feePaymentIdx !== -1) {
        db.payments[feePaymentIdx].amount = newFee || 0
      } else if (newFee && newFee > 0) {
        db.payments.push({
          id: `pay-${Date.now()}-del`,
          transaction_id: txId,
          payment_type: 'DELIVERY_FEE',
          amount: newFee,
          paid_at: null,
          sender_id: tx.requester_id,
          sender_name: tx.requester?.display_name,
          recipient_id: tx.owner_id,
          recipient_name: tx.owner?.display_name,
          notes: null,
          proof_url: null,
          status: 'UNPAID',
          reviewed_by: null,
          reviewed_at: null,
          review_note: null,
          created_at: now,
          updated_at: now,
        })
      }
    }
  }

  if (tx.owner_id === actor.id) agr.owner_approved_at = now
  if (tx.requester_id === actor.id) agr.requester_approved_at = now
  agr.snapshot = updatedSnapshot
  agr.updated_at = now
  db.agreements[agrIdx] = agr

  db.events.push({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
    transaction_id: txId,
    actor_id: actor.id,
    status: 'AGREEMENT_PENDING',
    note: `${actor.display_name} approved the digital transaction agreement.`,
    created_at: now,
    profiles: devUserToProfile(actor),
  })

  // If BOTH parties approved, transition automatically!
  if (agr.owner_approved_at && agr.requester_approved_at) {
    const txPayments = db.payments.filter((p) => p.transaction_id === txId)
    const needsPay = requiresAnyPayment(txPayments) && !areAllPaymentsConfirmed(txPayments)
    const nextStatus: TransactionStatus = needsPay
      ? 'PAYMENT_PENDING'
      : tx.handover_method === 'DELIVERY'
        ? 'SHIPPING_PENDING'
        : 'HANDOVER_PENDING'

    db.transactions[txIdx] = { ...tx, status: nextStatus, updated_at: now }
    db.events.push({
      id: `evt-${Date.now() + 1}`,
      transaction_id: txId,
      actor_id: actor.id,
      status: nextStatus,
      note: needsPay
        ? 'Both parties approved the agreement. Awaiting payment evidence.'
        : 'Both parties approved the agreement. Ready for handover documentation.',
      created_at: now,
      profiles: devUserToProfile(actor),
    })
  }

  writeDb(db)
  return { data: agr, transactionStatus: db.transactions[txIdx].status }
}

export function submitDevPaymentProof(
  txId: string,
  actor: DevUser,
  input: {
    payment_id?: string
    payment_type: PaymentType
    amount: number
    paid_at?: string
    notes?: string
    proof_url: string
  }
): { data?: TransactionPayment; error?: string } {
  const db = readDb()
  const txIdx = db.transactions.findIndex((t) => t.id === txId)
  if (txIdx === -1) return { error: 'Transaction not found' }
  const tx = db.transactions[txIdx]
  if (tx.requester_id !== actor.id && tx.owner_id !== actor.id) {
    return { error: 'Forbidden' }
  }
  if (!input.proof_url) return { error: 'Payment proof screenshot or photo is required' }

  const now = new Date().toISOString()
  let payIdx = input.payment_id
    ? db.payments.findIndex((p) => p.id === input.payment_id && p.transaction_id === txId)
    : db.payments.findIndex((p) => p.transaction_id === txId && p.payment_type === input.payment_type)

  if (payIdx === -1) {
    const newPay: TransactionPayment = {
      id: `pay-${Date.now()}`,
      transaction_id: txId,
      payment_type: input.payment_type,
      amount: input.amount,
      paid_at: input.paid_at || now,
      sender_id: actor.id,
      sender_name: actor.display_name,
      recipient_id: actor.id === tx.requester_id ? tx.owner_id : tx.requester_id,
      recipient_name: actor.id === tx.requester_id ? tx.owner?.display_name : tx.requester?.display_name,
      notes: input.notes || null,
      proof_url: input.proof_url,
      status: 'PAYMENT_SUBMITTED',
      reviewed_by: null,
      reviewed_at: null,
      review_note: null,
      created_at: now,
      updated_at: now,
    }
    db.payments.push(newPay)
    payIdx = db.payments.length - 1
  } else {
    db.payments[payIdx] = {
      ...db.payments[payIdx],
      amount: input.amount || db.payments[payIdx].amount,
      paid_at: input.paid_at || now,
      notes: input.notes || null,
      proof_url: input.proof_url,
      status: 'PAYMENT_SUBMITTED',
      review_note: null,
      reviewed_at: null,
      reviewed_by: null,
      updated_at: now,
    }
  }

  if (tx.status === 'PAYMENT_REJECTED') {
    db.transactions[txIdx] = { ...tx, status: 'PAYMENT_PENDING', updated_at: now }
  }

  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: txId,
    actor_id: actor.id,
    status: 'PAYMENT_SUBMITTED',
    note: `Uploaded ${input.payment_type.replace('_', ' ')} evidence (awaiting recipient confirmation).`,
    created_at: now,
    profiles: devUserToProfile(actor),
  })

  const notifyTo = db.payments[payIdx].recipient_id
  pushDevNotification(
    db,
    notifyTo,
    'PAYMENT_SUBMITTED',
    `${actor.display_name} submitted payment evidence. Please verify funds before confirming.`,
    `/transactions/${txId}`
  )

  writeDb(db)
  return { data: db.payments[payIdx] }
}

export function reviewDevPayment(
  txId: string,
  actor: DevUser,
  input: { payment_id: string; decision: 'PAYMENT_CONFIRMED' | 'PAYMENT_REJECTED' | 'REFUNDED'; review_note?: string }
): { data?: TransactionPayment; transactionStatus?: TransactionStatus; error?: string } {
  const db = readDb()
  const txIdx = db.transactions.findIndex((t) => t.id === txId)
  const payIdx = db.payments.findIndex((p) => p.id === input.payment_id && p.transaction_id === txId)
  if (txIdx === -1 || payIdx === -1) return { error: 'Payment record not found' }

  const tx = db.transactions[txIdx]
  const pay = db.payments[payIdx]

  // Only the receiving party (or sender for deposit refund confirmation if owner refunded) can confirm/reject
  if (input.decision !== 'REFUNDED' && pay.recipient_id !== actor.id) {
    return { error: 'Only the payment recipient can confirm or reject received funds' }
  }
  if (input.decision === 'REFUNDED' && tx.owner_id !== actor.id && tx.requester_id !== actor.id) {
    return { error: 'Forbidden' }
  }

  const now = new Date().toISOString()
  db.payments[payIdx] = {
    ...pay,
    status: input.decision as PaymentStatus,
    reviewed_by: actor.id,
    reviewed_at: now,
    review_note: input.review_note || null,
    updated_at: now,
  }

  const txPayments = db.payments.filter((p) => p.transaction_id === txId)
  if (input.decision === 'PAYMENT_REJECTED') {
    db.transactions[txIdx] = { ...tx, status: 'PAYMENT_REJECTED', updated_at: now }
  } else if (
    input.decision === 'PAYMENT_CONFIRMED' &&
    ['PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(tx.status) &&
    areAllPaymentsConfirmed(txPayments)
  ) {
    db.transactions[txIdx] = {
      ...tx,
      status: tx.handover_method === 'DELIVERY' ? 'SHIPPING_PENDING' : 'HANDOVER_PENDING',
      updated_at: now,
    }
  }

  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: txId,
    actor_id: actor.id,
    status: input.decision,
    note:
      input.review_note ||
      (input.decision === 'PAYMENT_CONFIRMED'
        ? `${pay.payment_type.replace('_', ' ')} confirmed received.`
        : input.decision === 'PAYMENT_REJECTED'
          ? `${pay.payment_type.replace('_', ' ')} evidence rejected.`
          : 'Deposit marked refunded.'),
    created_at: now,
    profiles: devUserToProfile(actor),
  })

  writeDb(db)
  return { data: db.payments[payIdx], transactionStatus: db.transactions[txIdx].status }
}

export function submitDevEvidence(
  txId: string,
  actor: DevUser,
  input: {
    stage: EvidenceStage
    media_items: EvidenceMediaItem[]
    checklist: EvidenceChecklist
    notes?: string
    condition_ok?: boolean
  }
): { data?: TransactionEvidence; error?: string } {
  const db = readDb()
  const txIdx = db.transactions.findIndex((t) => t.id === txId)
  if (txIdx === -1) return { error: 'Transaction not found' }

  const tx = db.transactions[txIdx]
  const isOwner = tx.owner_id === actor.id
  const isRequester = tx.requester_id === actor.id
  if (!isOwner && !isRequester) return { error: 'Forbidden' }

  if ((input.stage === 'BEFORE_HANDOVER' || input.stage === 'AFTER_RETURN') && !isOwner) {
    return { error: `Only the listing owner can submit ${input.stage} documentation` }
  }
  if ((input.stage === 'AFTER_RECEIVING' || input.stage === 'BEFORE_RETURN') && !isRequester) {
    return { error: `Only the borrower/renter/buyer can submit ${input.stage} documentation` }
  }

  const now = new Date().toISOString()
  const ev: TransactionEvidence = {
    id: `evd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    transaction_id: txId,
    stage: input.stage,
    actor_id: actor.id,
    media_items: input.media_items || [],
    checklist: input.checklist || {},
    notes: input.notes || null,
    condition_ok: input.condition_ok ?? true,
    created_at: now,
    profiles: devUserToProfile(actor),
  }

  db.evidence.push(ev)
  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: txId,
    actor_id: actor.id,
    status: input.stage,
    note: input.notes || `Submitted ${input.stage.replace('_', ' ').toLowerCase()} documentation (${input.media_items.length} file(s)).`,
    created_at: now,
    profiles: devUserToProfile(actor),
  })

  writeDb(db)
  return { data: ev }
}

export function updateDevShipment(
  txId: string,
  actor: DevUser,
  input: {
    courier_name?: string
    tracking_number?: string
    pickup_location?: string
    scheduled_time?: string
    booking_proof_url?: string
    booking_note?: string
    mark_shipped?: boolean
  }
): { data?: TransactionShipment; transaction?: Transaction; error?: string } {
  const db = readDb()
  const txIdx = db.transactions.findIndex((t) => t.id === txId)
  if (txIdx === -1) return { error: 'Transaction not found' }
  const tx = db.transactions[txIdx]
  if (tx.owner_id !== actor.id) return { error: 'Only the owner can update handover/shipment details' }

  const now = new Date().toISOString()
  let shpIdx = db.shipments.findIndex((s) => s.transaction_id === txId)
  if (shpIdx === -1) {
    db.shipments.push({
      id: `shp-${Date.now()}`,
      transaction_id: txId,
      handover_method: tx.handover_method || 'MEETUP',
      courier_name: tx.courier_name || null,
      tracking_number: null,
      delivery_fee: tx.delivery_fee || 0,
      pickup_location: tx.handover_location || null,
      scheduled_time: tx.handover_time || null,
      booking_proof_url: null,
      booking_note: null,
      shipped_at: null,
      delivered_at: null,
      created_at: now,
      updated_at: now,
    })
    shpIdx = db.shipments.length - 1
  }

  const cur = db.shipments[shpIdx]
  const next: TransactionShipment = {
    ...cur,
    courier_name: input.courier_name ?? cur.courier_name,
    tracking_number: input.tracking_number !== undefined ? input.tracking_number : cur.tracking_number,
    pickup_location: input.pickup_location ?? cur.pickup_location,
    scheduled_time: input.scheduled_time ?? cur.scheduled_time,
    booking_proof_url: input.booking_proof_url ?? cur.booking_proof_url,
    booking_note: input.booking_note ?? cur.booking_note,
    shipped_at: input.mark_shipped ? now : cur.shipped_at,
    updated_at: now,
  }
  db.shipments[shpIdx] = next

  if (input.mark_shipped) {
    db.transactions[txIdx] = {
      ...tx,
      courier_name: next.courier_name,
      owner_handover_confirmed_at: now,
      updated_at: now,
    }
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: txId,
      actor_id: actor.id,
      status: tx.handover_method === 'DELIVERY' ? 'SHIPPING_PENDING' : 'HANDOVER_PENDING',
      note:
        tx.handover_method === 'DELIVERY'
          ? `Owner shipped via ${next.courier_name || 'courier'}${next.tracking_number ? ` (Tracking: ${next.tracking_number})` : ''}.`
          : `Owner confirmed item handover readiness at ${next.pickup_location || 'campus spot'}.`,
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    pushDevNotification(
      db,
      tx.requester_id,
      'HANDOVER_READY',
      `Owner confirmed ${tx.handover_method === 'DELIVERY' ? 'shipment' : 'handover'}. Confirm reception once you receive the item.`,
      `/transactions/${txId}`
    )
  }

  writeDb(db)
  return { data: next, transaction: hydrateTransaction(db, db.transactions[txIdx]) }
}

export function updateDevTransactionStatus(
  id: string,
  actor: DevUser,
  newStatus: TransactionStatus,
  note?: string,
  action?: 'OWNER_HANDOVER' | 'RECIPIENT_RECEIVED' | 'REQUESTER_RETURN' | 'OWNER_RETURN' | 'CONFIRM_COMPLETION'
): { data?: Transaction; error?: string } {
  const db = readDb()
  const idx = db.transactions.findIndex((t) => t.id === id)
  if (idx === -1) return { error: 'Transaction not found' }

  const tx = db.transactions[idx]
  const isOwner = tx.owner_id === actor.id
  const isRequester = tx.requester_id === actor.id
  const isAdmin = actor.role === 'admin'
  if (!isOwner && !isRequester && !isAdmin) return { error: 'Forbidden' }

  const offerType = tx.listing_offers?.type || 'BORROW'
  const now = new Date().toISOString()

  // Handle granular two-party confirmation actions
  if (action === 'OWNER_HANDOVER') {
    if (!isOwner) return { error: 'Only the owner can confirm handover/shipment' }
    if (!['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(tx.status)) {
      return { error: 'Transaction is not in handover/shipping stage' }
    }
    db.transactions[idx] = { ...tx, owner_handover_confirmed_at: now, updated_at: now }
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: id,
      actor_id: actor.id,
      status: tx.status,
      note: note || 'Owner confirmed item handover / dispatch.',
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    pushDevNotification(db, tx.requester_id, 'STATUS_UPDATE', 'Owner confirmed handover. Please confirm upon receiving.', `/transactions/${id}`)
    writeDb(db)
    return { data: hydrateTransaction(db, db.transactions[idx]) }
  }

  if (action === 'RECIPIENT_RECEIVED') {
    if (!isRequester) return { error: 'Only the borrower/renter/buyer can confirm item reception' }
    if (!tx.owner_handover_confirmed_at) {
      return { error: 'Owner must confirm handover/shipment first' }
    }
    const nextStatus: TransactionStatus = offerType === 'BUY' ? 'RECEIVED' : 'ACTIVE'
    db.transactions[idx] = {
      ...tx,
      status: nextStatus,
      recipient_received_confirmed_at: now,
      updated_at: now,
    }
    const shpIdx = db.shipments.findIndex((s) => s.transaction_id === id)
    if (shpIdx !== -1) db.shipments[shpIdx].delivered_at = now
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: id,
      actor_id: actor.id,
      status: nextStatus,
      note: note || 'Recipient confirmed item reception.',
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    pushDevNotification(db, tx.owner_id, 'STATUS_UPDATE', 'Recipient confirmed receiving the item.', `/transactions/${id}`)
    writeDb(db)
    return { data: hydrateTransaction(db, db.transactions[idx]) }
  }

  if (action === 'REQUESTER_RETURN') {
    if (!isRequester) return { error: 'Only the borrower/renter can initiate return' }
    if (offerType === 'BUY') return { error: 'Buy transactions do not have a return stage' }
    db.transactions[idx] = {
      ...tx,
      status: 'RETURN_PENDING',
      requester_return_confirmed_at: now,
      updated_at: now,
    }
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: id,
      actor_id: actor.id,
      status: 'RETURN_PENDING',
      note: note || 'Borrower/renter confirmed return initiation.',
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    pushDevNotification(db, tx.owner_id, 'STATUS_UPDATE', 'Item return initiated. Inspect and confirm once received.', `/transactions/${id}`)
    writeDb(db)
    return { data: hydrateTransaction(db, db.transactions[idx]) }
  }

  if (action === 'OWNER_RETURN') {
    if (!isOwner) return { error: 'Only the owner can confirm receiving the returned item' }
    if (tx.status !== 'RETURN_PENDING') return { error: 'Item return has not been initiated yet' }
    db.transactions[idx] = {
      ...tx,
      owner_return_confirmed_at: now,
      updated_at: now,
    }
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: id,
      actor_id: actor.id,
      status: 'RETURN_PENDING',
      note: note || 'Owner confirmed receiving the returned item.',
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    pushDevNotification(db, tx.requester_id, 'STATUS_UPDATE', 'Owner confirmed returned item reception. Confirm completion.', `/transactions/${id}`)
    writeDb(db)
    return { data: hydrateTransaction(db, db.transactions[idx]) }
  }

  if (action === 'CONFIRM_COMPLETION') {
    const check = validateStatusTransition({
      tx,
      offerType,
      actorId: actor.id,
      isAdmin,
      targetStatus: 'COMPLETED',
    })
    if (!check.ok) return { error: check.error }

    const ownerDone = isOwner ? now : tx.owner_completed_confirmed_at || null
    const reqDone = isRequester ? now : tx.requester_completed_confirmed_at || null
    const bothDone = Boolean(ownerDone && reqDone)

    db.transactions[idx] = {
      ...tx,
      owner_completed_confirmed_at: ownerDone,
      requester_completed_confirmed_at: reqDone,
      status: bothDone ? 'COMPLETED' : tx.status,
      updated_at: now,
    }
    db.events.push({
      id: `evt-${Date.now()}`,
      transaction_id: id,
      actor_id: actor.id,
      status: bothDone ? 'COMPLETED' : tx.status,
      note: note || (bothDone ? 'Both parties confirmed completion. Transaction closed.' : `${actor.display_name} confirmed completion. Waiting for counterparty.`),
      created_at: now,
      profiles: devUserToProfile(actor),
    })
    writeDb(db)
    return { data: hydrateTransaction(db, db.transactions[idx]) }
  }

  const validation = validateStatusTransition({
    tx,
    offerType,
    actorId: actor.id,
    isAdmin,
    targetStatus: newStatus,
  })
  if (!validation.ok) return { error: validation.error }

  const resolved = validation.resolvedStatus
  db.transactions[idx] = {
    ...tx,
    status: resolved,
    overdue_at: resolved === 'OVERDUE' ? now : tx.overdue_at,
    updated_at: now,
  }
  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: id,
    actor_id: actor.id,
    status: resolved,
    note: note || null,
    created_at: now,
    profiles: devUserToProfile(actor),
  })

  const notifyTo = isOwner ? tx.requester_id : tx.owner_id
  pushDevNotification(db, notifyTo, 'STATUS_UPDATE', `Transaction updated to ${resolved}.`, `/transactions/${id}`)

  writeDb(db)
  return { data: hydrateTransaction(db, db.transactions[idx]) }
}

// ---------------- WISHLIST ----------------

export function getDevWishlist(userId: string): Listing[] {
  const db = readDb()
  const ids = db.wishlist.filter((w) => w.user_id === userId).map((w) => w.listing_id)
  return ids
    .map((id) => getDevListingById(id))
    .filter((l): l is Listing => Boolean(l && l.status === 'PUBLISHED'))
}

export function isDevWishlisted(userId: string, listingId: string): boolean {
  const db = readDb()
  return db.wishlist.some((w) => w.user_id === userId && w.listing_id === listingId)
}

export function toggleDevWishlist(userId: string, listingId: string, add: boolean) {
  const db = readDb()
  if (add) {
    if (!db.wishlist.some((w) => w.user_id === userId && w.listing_id === listingId)) {
      db.wishlist.unshift({ user_id: userId, listing_id: listingId, created_at: new Date().toISOString() })
    }
  } else {
    db.wishlist = db.wishlist.filter((w) => !(w.user_id === userId && w.listing_id === listingId))
  }
  writeDb(db)
}

// ---------------- REVIEWS ----------------

export function createDevReview(
  reviewer: DevUser,
  input: { transaction_id: string; reviewee_id: string; rating: number; comment?: string | null }
): { data?: Review; error?: string } {
  const db = readDb()
  const tx = db.transactions.find((t) => t.id === input.transaction_id)
  if (!tx) return { error: 'Transaction not found' }
  if (tx.status !== 'COMPLETED') return { error: 'Reviews can only be submitted after completed transactions' }
  if (tx.owner_id !== reviewer.id && tx.requester_id !== reviewer.id) {
    return { error: 'Forbidden' }
  }
  const already = db.reviews.find(
    (r) => r.transaction_id === input.transaction_id && r.reviewer_id === reviewer.id
  )
  if (already) return { error: 'You have already reviewed this transaction' }

  const review: Review = {
    id: `rev-${Date.now()}`,
    transaction_id: input.transaction_id,
    reviewer_id: reviewer.id,
    reviewee_id: input.reviewee_id,
    rating: Math.min(5, Math.max(1, Number(input.rating))),
    comment: input.comment?.trim() || null,
    created_at: new Date().toISOString(),
    reviewer: devUserToProfile(reviewer),
  }
  db.reviews.unshift(review)
  writeDb(db)
  return { data: review }
}

export function getDevReviewsForUser(userId: string): Review[] {
  const db = readDb()
  return db.reviews.filter((r) => r.reviewee_id === userId)
}

// ---------------- REPORTS & DISPUTE CENTER ----------------

export function createDevReport(
  reporter: DevUser,
  input: {
    target_type: ReportTargetType
    target_id: string
    transaction_id?: string | null
    category: ReportCategory
    reason: string
    evidence_urls?: EvidenceMediaItem[]
  }
): { data?: Report; error?: string } {
  const db = readDb()
  const now = new Date().toISOString()
  const report: Report = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    reporter_id: reporter.id,
    target_type: input.target_type,
    target_id: input.target_id,
    transaction_id: input.transaction_id || null,
    category: input.category,
    reason: input.reason,
    evidence_urls: input.evidence_urls || [],
    status: 'OPEN',
    admin_note: null,
    resolution_outcome: null,
    resolved_by: null,
    resolved_at: null,
    created_at: now,
    reporter: devUserToProfile(reporter),
  }
  db.reports.unshift(report)

  if (input.transaction_id) {
    const txIdx = db.transactions.findIndex((t) => t.id === input.transaction_id)
    if (txIdx !== -1 && !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(db.transactions[txIdx].status)) {
      db.transactions[txIdx].status = 'DISPUTED'
      db.transactions[txIdx].updated_at = now
      db.events.push({
        id: `evt-${Date.now()}`,
        transaction_id: input.transaction_id,
        actor_id: reporter.id,
        status: 'DISPUTED',
        note: `Dispute opened (${input.category}): ${input.reason}`,
        created_at: now,
        profiles: devUserToProfile(reporter),
      })
      const otherId =
        db.transactions[txIdx].owner_id === reporter.id
          ? db.transactions[txIdx].requester_id
          : db.transactions[txIdx].owner_id
      pushDevNotification(
        db,
        otherId,
        'DISPUTE_OPENED',
        `A report/dispute was filed on transaction #${input.transaction_id.slice(-6)}.`,
        `/transactions/${input.transaction_id}`
      )
    }
  }

  writeDb(db)
  return { data: report }
}

export function getDevReports(userId?: string, isAdmin?: boolean): Report[] {
  const db = readDb()
  if (isAdmin) return db.reports
  if (!userId) return []
  return db.reports.filter((r) => {
    if (r.reporter_id === userId) return true
    if (r.transaction_id) {
      const tx = db.transactions.find((t) => t.id === r.transaction_id)
      return tx ? tx.owner_id === userId || tx.requester_id === userId : false
    }
    return false
  })
}

export function updateDevReport(
  admin: DevUser,
  input: {
    id: string
    status: ReportStatus
    admin_note?: string | null
    resolution_outcome?: string | null
    notify_parties_message?: string | null
  }
): { data?: Report; error?: string } {
  const db = readDb()
  const idx = db.reports.findIndex((r) => r.id === input.id)
  if (idx === -1) return { error: 'Report not found' }

  const now = new Date().toISOString()
  const cur = db.reports[idx]
  const isClosed = ['RESOLVED', 'ACTIONED', 'DISMISSED'].includes(input.status)

  db.reports[idx] = {
    ...cur,
    status: input.status,
    admin_note: input.admin_note !== undefined ? input.admin_note : cur.admin_note,
    resolution_outcome:
      input.resolution_outcome !== undefined ? input.resolution_outcome : cur.resolution_outcome,
    resolved_by: isClosed ? admin.id : cur.resolved_by,
    resolved_at: isClosed ? now : cur.resolved_at,
  }

  if (input.notify_parties_message?.trim() && cur.transaction_id) {
    const tx = db.transactions.find((t) => t.id === cur.transaction_id)
    if (tx) {
      pushDevNotification(db, tx.owner_id, 'ADMIN_MESSAGE', `Admin update: ${input.notify_parties_message}`, `/transactions/${tx.id}`)
      pushDevNotification(db, tx.requester_id, 'ADMIN_MESSAGE', `Admin update: ${input.notify_parties_message}`, `/transactions/${tx.id}`)
    }
  }

  writeDb(db)
  return { data: db.reports[idx] }
}

// ---------------- NOTIFICATIONS ----------------

export function getDevNotifications(userId: string): DevNotification[] {
  const db = readDb()
  return db.notifications.filter((n) => n.user_id === userId)
}

export function markDevNotificationsRead(userId: string) {
  const db = readDb()
  const now = new Date().toISOString()
  db.notifications = db.notifications.map((n) => (n.user_id === userId && !n.read_at ? { ...n, read_at: now } : n))
  writeDb(db)
}

export function getDevAdminStats() {
  const db = readDb()
  const profileCount = Object.keys(SAMPLE_PROFILES).length + Object.keys(db.profiles).length
  const publishedCount = db.listings.filter((l) => l.status === 'PUBLISHED').length + SAMPLE_LISTINGS.length
  return {
    totalUsers: profileCount,
    totalListings: publishedCount,
    totalTransactions: db.transactions.length,
    openReports: db.reports.filter((r) => ['OPEN', 'UNDER_REVIEW'].includes(r.status)).length,
    profiles: [...Object.values(SAMPLE_PROFILES), ...Object.values(db.profiles)],
    listings: [...db.listings, ...SAMPLE_LISTINGS],
    reports: db.reports,
  }
}
