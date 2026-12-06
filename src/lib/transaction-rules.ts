// src/lib/transaction-rules.ts
// Shared business logic for Utiloka's agreement snapshots, payment rules,
// handover/delivery validation, and strict two-party status transitions.

import type {
  AgreementSnapshot,
  HandoverMethod,
  Listing,
  ListingOffer,
  PaymentType,
  Profile,
  Transaction,
  TransactionPayment,
  TransactionStatus,
  TransactionType,
} from './types'
import { computeDays } from './utils'

export interface ExpectedPaymentItem {
  payment_type: PaymentType
  amount: number
  label: string
}

/**
 * Computes which payment obligations apply to a transaction based on offer type,
 * optional deposit, and handover method.
 *
 * Rules:
 * - BUY: ITEM_PURCHASE + (DELIVERY_FEE if DELIVERY and fee > 0)
 * - RENT: RENTAL_FEE + (DEPOSIT if > 0) + (DELIVERY_FEE if DELIVERY and fee > 0)
 * - BORROW: No borrowing fee; DEPOSIT only if > 0; DELIVERY_FEE only if DELIVERY and fee > 0
 */
export function getExpectedPayments(params: {
  offerType: TransactionType
  totalItemAmount: number | null
  depositAmount: number | null
  handoverMethod: HandoverMethod
  deliveryFee: number | null
}): ExpectedPaymentItem[] {
  const items: ExpectedPaymentItem[] = []
  const { offerType, totalItemAmount, depositAmount, handoverMethod, deliveryFee } = params

  if (offerType === 'BUY' && totalItemAmount && totalItemAmount > 0) {
    items.push({
      payment_type: 'ITEM_PURCHASE',
      amount: totalItemAmount,
      label: 'Item Purchase',
    })
  }

  if (offerType === 'RENT' && totalItemAmount && totalItemAmount > 0) {
    items.push({
      payment_type: 'RENTAL_FEE',
      amount: totalItemAmount,
      label: 'Rental Fee',
    })
  }

  if ((offerType === 'BORROW' || offerType === 'RENT') && depositAmount && depositAmount > 0) {
    items.push({
      payment_type: 'DEPOSIT',
      amount: depositAmount,
      label: 'Agreed Security Deposit',
    })
  }

  if (handoverMethod === 'DELIVERY' && deliveryFee && deliveryFee > 0) {
    items.push({
      payment_type: 'DELIVERY_FEE',
      amount: deliveryFee,
      label: 'Delivery Fee',
    })
  }

  return items
}

export function requiresAnyPayment(payments: TransactionPayment[] | undefined): boolean {
  return Boolean(payments && payments.some((p) => p.amount > 0))
}

export function areAllPaymentsConfirmed(payments: TransactionPayment[] | undefined): boolean {
  if (!payments || payments.length === 0) return true
  return payments.every((p) => p.amount <= 0 || p.status === 'PAYMENT_CONFIRMED' || p.status === 'REFUNDED')
}

export function buildAgreementSnapshot(params: {
  listing: Listing
  offer: ListingOffer
  owner: Profile
  requester: Profile
  startDate: string | null
  endDate: string | null
  totalItemAmount: number | null
  handoverMethod: HandoverMethod
  courierName: string | null
  deliveryFee: number
  agreedLocation: string
  agreedTime: string | null
}): AgreementSnapshot {
  const {
    listing,
    offer,
    owner,
    requester,
    startDate,
    endDate,
    totalItemAmount,
    handoverMethod,
    courierName,
    deliveryFee,
    agreedLocation,
    agreedTime,
  } = params

  const isReturnable = offer.type === 'BORROW' || offer.type === 'RENT'

  return {
    listing_id: listing.id,
    item_title: listing.title,
    owner_id: owner.user_id,
    owner_name: owner.display_name || 'Listing Owner',
    requester_id: requester.user_id,
    requester_name: requester.display_name || 'Campus Student',
    transaction_type: offer.type,
    item_condition: listing.condition,
    damage_notes: listing.damage_notes || null,
    included_accessories: listing.included_accessories || null,
    unit_price: offer.price ?? null,
    price_unit: offer.price_unit ?? null,
    total_item_amount: totalItemAmount,
    deposit_amount: offer.deposit_amount ?? null,
    delivery_fee: handoverMethod === 'DELIVERY' ? deliveryFee : 0,
    start_date: startDate,
    end_date: endDate,
    return_deadline: isReturnable ? endDate : null,
    handover_method: handoverMethod,
    courier_name: handoverMethod === 'DELIVERY' ? courierName : null,
    agreed_location: agreedLocation,
    agreed_time: agreedTime,
    cancellation_conditions:
      'Either party may cancel before item handover/shipment without penalty. After payment confirmation, any cancellation or refund must be documented and agreed by both parties.',
    owner_responsibilities: [
      'Provide the item in the exact condition and completeness described in this agreement.',
      'Upload Before Handover photo/video documentation prior to passing over or shipping the item.',
      'Only confirm receipt of manual payments after verifying actual funds received.',
      ...(isReturnable
        ? ['Inspect the returned item promptly and return any refundable deposit when returned in agreed condition.']
        : []),
    ],
    requester_responsibilities: [
      'Inspect the item upon receiving and upload After Receiving documentation before confirming.',
      'Pay agreed fees/deposits directly via the agreed method and upload genuine payment proof.',
      ...(isReturnable
        ? [
            'Take reasonable care of the item and avoid unauthorized transfers or modifications.',
            'Upload Before Return documentation and return the item with all accessories by the return deadline.',
          ]
        : ['Report any material mismatch or missing parts immediately through Report an Issue before confirming.']),
    ],
    offer_terms: offer.terms ?? null,
    captured_at: new Date().toISOString(),
  }
}

export function computeOfferTotalAmount(
  offer: Pick<ListingOffer, 'type' | 'price' | 'price_unit'>,
  startDate?: string | null,
  endDate?: string | null
): number | null {
  if (offer.type === 'BORROW') return 0
  if (offer.type === 'BUY') return offer.price ?? 0
  if (offer.type === 'RENT' && offer.price) {
    const days = computeDays(startDate, endDate)
    if (offer.price_unit === 'per week') {
      const weeks = Math.max(1, Math.ceil(days / 7))
      return offer.price * weeks
    }
    if (offer.price_unit === 'per month') {
      const months = Math.max(1, Math.ceil(days / 30))
      return offer.price * months
    }
    return offer.price * days
  }
  return offer.price ?? 0
}

/**
 * Validates role-authorized direct status transitions on a transaction.
 * Notice two-party confirmation rules:
 * - Owner CANNOT confirm recipient's reception or requester's return initiation.
 * - Requester CANNOT confirm owner's handover/shipment or owner's return reception.
 */
export function validateStatusTransition(params: {
  tx: Pick<
    Transaction,
    | 'status'
    | 'owner_id'
    | 'requester_id'
    | 'handover_method'
    | 'owner_handover_confirmed_at'
    | 'recipient_received_confirmed_at'
    | 'requester_return_confirmed_at'
    | 'owner_return_confirmed_at'
    | 'owner_completed_confirmed_at'
    | 'requester_completed_confirmed_at'
  >
  offerType: TransactionType
  actorId: string
  isAdmin?: boolean
  targetStatus: TransactionStatus
}): { ok: true; resolvedStatus: TransactionStatus } | { ok: false; error: string } {
  const { tx, offerType, actorId, isAdmin, targetStatus } = params
  const isOwner = tx.owner_id === actorId
  const isRequester = tx.requester_id === actorId

  if (!isOwner && !isRequester && !isAdmin) {
    return { ok: false, error: 'Forbidden: you are not a participant in this transaction' }
  }

  const current = tx.status
  const isBorrowOrRent = offerType === 'BORROW' || offerType === 'RENT'

  // Admins can intervene on disputes or mark overdue
  if (isAdmin && ['DISPUTED', 'CANCELLED', 'COMPLETED', 'OVERDUE'].includes(targetStatus)) {
    return { ok: true, resolvedStatus: targetStatus }
  }

  // Dispute can be raised by either participant on active/post-acceptance transactions
  if (
    targetStatus === 'DISPUTED' &&
    !['PENDING_OWNER', 'REJECTED', 'CANCELLED', 'COMPLETED'].includes(current)
  ) {
    return { ok: true, resolvedStatus: 'DISPUTED' }
  }

  // Cancellation allowed before handover confirmation
  if (
    targetStatus === 'CANCELLED' &&
    ['PENDING_OWNER', 'ACCEPTED', 'AGREEMENT_PENDING', 'PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(current)
  ) {
    return { ok: true, resolvedStatus: 'CANCELLED' }
  }

  // Owner accepts or rejects request -> moves to AGREEMENT_PENDING (recorded via ACCEPTED step)
  if (current === 'PENDING_OWNER') {
    if (!isOwner) return { ok: false, error: 'Only the listing owner can accept or reject requests' }
    if (targetStatus === 'REJECTED') return { ok: true, resolvedStatus: 'REJECTED' }
    if (targetStatus === 'ACCEPTED' || targetStatus === 'AGREEMENT_PENDING') {
      return { ok: true, resolvedStatus: 'AGREEMENT_PENDING' }
    }
  }

  // Owner marks handover / shipped
  if (
    ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(current) &&
    ['HANDOVER_CONFIRMED', 'SHIPPING_PENDING'].includes(targetStatus)
  ) {
    if (!isOwner) return { ok: false, error: 'Only the owner/seller can confirm handover or shipment' }
    return {
      ok: true,
      resolvedStatus: tx.handover_method === 'DELIVERY' ? 'SHIPPING_PENDING' : current,
    }
  }

  // Recipient confirms item reception (never owner!)
  if (
    ['HANDOVER_PENDING', 'SHIPPING_PENDING', 'HANDOVER_CONFIRMED'].includes(current) &&
    ['ACTIVE', 'RECEIVED'].includes(targetStatus)
  ) {
    if (!isRequester) {
      return { ok: false, error: 'Only the borrower/renter/buyer can confirm item reception' }
    }
    if (!tx.owner_handover_confirmed_at) {
      return { ok: false, error: 'Owner must confirm handover or shipment before recipient confirms receiving' }
    }
    return { ok: true, resolvedStatus: isBorrowOrRent ? 'ACTIVE' : 'RECEIVED' }
  }

  // Borrower / renter initiates return (BORROW / RENT only)
  if (
    isBorrowOrRent &&
    ['ACTIVE', 'OVERDUE'].includes(current) &&
    targetStatus === 'RETURN_PENDING'
  ) {
    if (!isRequester) {
      return { ok: false, error: 'Only the borrower/renter can confirm item return' }
    }
    return { ok: true, resolvedStatus: 'RETURN_PENDING' }
  }

  // Overdue trigger
  if (isBorrowOrRent && current === 'ACTIVE' && targetStatus === 'OVERDUE') {
    return { ok: true, resolvedStatus: 'OVERDUE' }
  }

  // Completion confirmation (two-party!)
  if (targetStatus === 'COMPLETED') {
    if (isBorrowOrRent) {
      if (current !== 'RETURN_PENDING') {
        return { ok: false, error: 'Item return must be initiated before marking completed' }
      }
      if (!isOwner && !tx.owner_return_confirmed_at) {
        return { ok: false, error: 'Owner must confirm returned item reception first' }
      }
    } else {
      if (current !== 'RECEIVED') {
        return { ok: false, error: 'Buyer must confirm item reception before completing' }
      }
    }
    return { ok: true, resolvedStatus: 'COMPLETED' }
  }

  return {
    ok: false,
    error: `Invalid transition from ${current} to ${targetStatus} for your role`,
  }
}
