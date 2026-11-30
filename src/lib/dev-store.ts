// src/lib/dev-store.ts
// Server-side development fallback store when Supabase credentials are not configured.
// Keeps user-created listings separate from SAMPLE_LISTINGS.

import fs from 'fs'
import path from 'path'
import { cookies } from 'next/headers'
import type {
  Listing,
  ListingOffer,
  Profile,
  Transaction,
  TransactionEvent,
  TransactionStatus,
} from './types'
import { CATEGORIES } from './utils'
import { getSampleListingById, getSampleProfileById, SAMPLE_LISTINGS } from './sample-listings'

export interface DevUser {
  id: string
  email: string
  display_name: string
  campus: string
}

interface DevDatabase {
  listings: Listing[]
  transactions: Transaction[]
  events: TransactionEvent[]
  wishlist: { user_id: string; listing_id: string; created_at: string }[]
}

const DATA_FILE = path.join(process.cwd(), '.dev-data.json')
export const DEV_AUTH_COOKIE = 'utiloka_dev_user'

function readDb(): DevDatabase {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8')
      const parsed = JSON.parse(raw)
      return {
        listings: parsed.listings || [],
        transactions: parsed.transactions || [],
        events: parsed.events || [],
        wishlist: parsed.wishlist || [],
      }
    }
  } catch {
    // ignore corrupt file and return fresh
  }
  return { listings: [], transactions: [], events: [], wishlist: [] }
}

function writeDb(db: DevDatabase) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8')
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
  const now = new Date().toISOString()
  return {
    user_id: u.id,
    display_name: u.display_name,
    avatar_url: null,
    bio: 'Campus community member (Development Mode)',
    campus: u.campus,
    general_location: u.campus,
    role: 'user',
    created_at: now,
    updated_at: now,
  }
}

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
    imageUrls: string[]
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
    general_location: input.general_location,
    status: input.status || 'PUBLISHED',
    is_demo: false,
    created_at: now,
    updated_at: now,
    profiles: devUserToProfile(user),
    categories: cat
      ? { id: `cat-${cat.slug}`, name: cat.name, slug: cat.slug, icon: cat.icon, is_active: true }
      : undefined,
    listing_images: input.imageUrls.map((url, idx) => ({
      id: `img-${Date.now()}-${idx}`,
      listing_id: id,
      image_url: url,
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
  updates: Partial<Pick<Listing, 'title' | 'description' | 'condition' | 'general_location' | 'status'>> & {
    category_slug?: string
  }
): Listing | null {
  const db = readDb()
  const idx = db.listings.findIndex((l) => l.id === id)
  if (idx === -1) return null
  if (db.listings[idx].owner_id !== ownerId) return null

  const current = db.listings[idx]
  const cat = updates.category_slug ? CATEGORIES.find((c) => c.slug === updates.category_slug) : undefined

  const updated: Listing = {
    ...current,
    title: updates.title ?? current.title,
    description: updates.description ?? current.description,
    condition: updates.condition ?? current.condition,
    general_location: updates.general_location ?? current.general_location,
    status: updates.status ?? current.status,
    categories: cat
      ? { id: `cat-${cat.slug}`, name: cat.name, slug: cat.slug, icon: cat.icon, is_active: true }
      : current.categories,
    updated_at: new Date().toISOString(),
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

export function createDevTransaction(
  requester: DevUser,
  input: { offer_id: string; start_date?: string | null; end_date?: string | null; note?: string | null }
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

  let total_amount: number | null = null
  if (offer.type === 'RENT' && offer.price && input.start_date && input.end_date) {
    const days = Math.max(
      1,
      Math.ceil((new Date(input.end_date).getTime() - new Date(input.start_date).getTime()) / (1000 * 60 * 60 * 24))
    )
    total_amount = offer.price * days
  } else if (offer.type === 'BUY') {
    total_amount = offer.price
  }

  const db = readDb()
  const now = new Date().toISOString()
  const txId = `tx-dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const ownerProfile = listing.profiles || getSampleProfileById(listing.owner_id) || devUserToProfile(requester)

  const tx: Transaction = {
    id: txId,
    offer_id: offer.id,
    requester_id: requester.id,
    owner_id: listing.owner_id,
    start_date: input.start_date || null,
    end_date: input.end_date || null,
    total_amount,
    status: 'PENDING_OWNER',
    note: input.note || null,
    created_at: now,
    updated_at: now,
    listing_offers: {
      ...offer,
      listings: listing,
    },
    requester: devUserToProfile(requester),
    owner: ownerProfile,
  }

  db.transactions.unshift(tx)
  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: txId,
    actor_id: requester.id,
    status: 'PENDING_OWNER',
    note: 'Request submitted.',
    created_at: now,
    profiles: devUserToProfile(requester),
  })
  writeDb(db)

  return { data: tx }
}

export function getDevTransactionsForUser(userId: string): Transaction[] {
  const db = readDb()
  return db.transactions.filter((t) => t.requester_id === userId || t.owner_id === userId)
}

export function getDevTransactionById(id: string): { transaction?: Transaction; events: TransactionEvent[] } {
  const db = readDb()
  const transaction = db.transactions.find((t) => t.id === id)
  const events = db.events.filter((e) => e.transaction_id === id)
  return { transaction, events }
}

export function updateDevTransactionStatus(
  id: string,
  actor: DevUser,
  newStatus: TransactionStatus,
  note?: string
): { data?: Transaction; error?: string } {
  const db = readDb()
  const idx = db.transactions.findIndex((t) => t.id === id)
  if (idx === -1) return { error: 'Transaction not found' }

  const tx = db.transactions[idx]
  if (tx.owner_id !== actor.id && tx.requester_id !== actor.id) {
    return { error: 'Forbidden' }
  }

  const offerType = tx.listing_offers?.type
  let resolved = newStatus
  if (offerType === 'BUY' && resolved === 'HANDOVER_CONFIRMED') {
    resolved = 'COMPLETED'
  }

  const now = new Date().toISOString()
  db.transactions[idx] = { ...tx, status: resolved, updated_at: now }
  db.events.push({
    id: `evt-${Date.now()}`,
    transaction_id: id,
    actor_id: actor.id,
    status: resolved,
    note: note || null,
    created_at: now,
    profiles: devUserToProfile(actor),
  })
  writeDb(db)
  return { data: db.transactions[idx] }
}
