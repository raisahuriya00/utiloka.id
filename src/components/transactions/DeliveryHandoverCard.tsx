'use client'
// src/components/transactions/DeliveryHandoverCard.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Truck, MapPin, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import { COURIER_OPTIONS, HANDOVER_METHOD_LABELS, formatDateTime, formatPrice } from '@/lib/utils'
import type { EvidenceMediaItem, HandoverMethod, TransactionShipment, TransactionStatus } from '@/lib/types'

interface Props {
  transactionId: string
  transactionStatus: TransactionStatus
  handoverMethod: HandoverMethod
  shipment: TransactionShipment | null
  isOwner: boolean
  ownerHandoverConfirmedAt?: string | null
}

export default function DeliveryHandoverCard({
  transactionId,
  transactionStatus,
  handoverMethod,
  shipment,
  isOwner,
  ownerHandoverConfirmedAt,
}: Props) {
  const router = useRouter()
  const [courier, setCourier] = useState(shipment?.courier_name || 'GoSend')
  const [tracking, setTracking] = useState(shipment?.tracking_number || '')
  const [pickupLocation, setPickupLocation] = useState(shipment?.pickup_location || '')
  const [scheduledTime, setScheduledTime] = useState(shipment?.scheduled_time || '')
  const [bookingNote, setBookingNote] = useState(shipment?.booking_note || '')
  const [proofMedia, setProofMedia] = useState<EvidenceMediaItem[]>(
    shipment?.booking_proof_url ? [{ url: shipment.booking_proof_url, media_type: 'image' }] : []
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const canOwnerUpdate =
    isOwner && ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(transactionStatus)

  const handleSave = async (markShipped: boolean) => {
    setLoading(true)
    setError('')
    const res = await fetch(`/api/transactions/${transactionId}/shipment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courier_name: handoverMethod === 'DELIVERY' ? courier : null,
        tracking_number: tracking.trim() || null,
        pickup_location: pickupLocation.trim() || null,
        scheduled_time: scheduledTime.trim() || null,
        booking_proof_url: proofMedia[0]?.url || null,
        booking_note: bookingNote.trim() || null,
        mark_shipped: markShipped,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setError(json.error || 'Failed to update handover details')
    } else {
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F0EAE0]">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#3049C7]" />
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">
              Handover &amp; Delivery
            </h2>
            <p className="text-xs text-[#5E6472]">{HANDOVER_METHOD_LABELS[handoverMethod]}</p>
          </div>
        </div>
        {ownerHandoverConfirmedAt && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {handoverMethod === 'DELIVERY' ? 'Dispatched' : 'Handover Ready'} · {formatDateTime(ownerHandoverConfirmedAt)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-4">
        <div className="p-3 rounded-lg bg-[#FCFBF8] border border-[#EAE3D5] space-y-1">
          <p className="font-semibold text-[#252A36] flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#3049C7]" />
            Agreed Campus / Public Location
          </p>
          <p className="text-[#4B505C]">{shipment?.pickup_location || 'To be confirmed'}</p>
          {shipment?.scheduled_time && (
            <p className="text-[#5E6472]">Scheduled Time: {shipment.scheduled_time}</p>
          )}
        </div>

        {handoverMethod === 'DELIVERY' ? (
          <div className="p-3 rounded-lg bg-[#FCFBF8] border border-[#EAE3D5] space-y-1">
            <p className="font-semibold text-[#252A36]">Courier &amp; Tracking</p>
            <p className="text-[#4B505C]">
              Courier: <strong>{shipment?.courier_name || 'Pending'}</strong>
            </p>
            <p className="text-[#4B505C]">
              Tracking / Booking Ref: <strong>{shipment?.tracking_number || 'Not entered yet'}</strong>
            </p>
            {shipment?.delivery_fee !== null && shipment?.delivery_fee !== undefined && (
              <p className="text-[#5E6472]">Delivery Fee: {formatPrice(shipment.delivery_fee)}</p>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-[#F7F1E7] border border-[#E5DDD0] space-y-1">
            <p className="font-semibold text-[#252A36] flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#3049C7]" />
              Campus Safety Reminder
            </p>
            <p className="text-[#5E6472]">
              No delivery fee applies. Meet in a busy campus spot (library lobby, faculty canteen, or student center). Private home addresses are never exposed.
            </p>
          </div>
        )}
      </div>

      {shipment?.booking_proof_url && (
        <div className="mb-4">
          <p className="text-xs font-semibold text-[#252A36] mb-1.5">Courier Booking / Waybill Evidence</p>
          <a
            href={shipment.booking_proof_url}
            target="_blank"
            rel="noreferrer"
            className="inline-block w-40 aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DDD0]"
          >
            <img src={shipment.booking_proof_url} alt="Booking evidence" className="w-full h-full object-cover" />
          </a>
        </div>
      )}

      {handoverMethod === 'DELIVERY' && (
        <p className="text-[11px] text-[#5E6472] bg-[#F7F1E7] rounded px-3 py-2 mb-4">
          Manual Courier Arrangement: The owner books {shipment?.courier_name || 'the courier'} directly and enters the tracking number or booking receipt here. Live courier API tracking is not connected.
        </p>
      )}

      {error && (
        <div className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
      )}

      {canOwnerUpdate && (
        <div className="pt-3 border-t border-[#F0EAE0] space-y-3">
          <p className="text-xs font-semibold text-[#252A36]">
            Owner: Update Handover / Shipping Info
          </p>
          {handoverMethod === 'DELIVERY' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Courier Service"
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  options={COURIER_OPTIONS.map((c) => ({ value: c, label: c }))}
                />
                <Input
                  label="Tracking Number / Booking ID"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  placeholder="e.g. JNE12345678 / GK-9081"
                />
              </div>
              <Input
                label="Delivery Booking Note"
                value={bookingNote}
                onChange={(e) => setBookingNote(e.target.value)}
                placeholder="e.g. Picked up by GoSend driver at 13:15"
              />
              <MediaCaptureUploader
                bucket="transaction-evidence"
                transactionId={transactionId}
                value={proofMedia}
                onChange={setProofMedia}
                maxItems={1}
                allowVideo={false}
                label="Courier Receipt / Waybill Photo (optional)"
                helperText="Private to transaction participants and moderators."
              />
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Campus Meetup Point"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
              />
              <Input
                label="Confirmed Time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" loading={loading} onClick={() => handleSave(false)}>
              Save Details
            </Button>
            {!ownerHandoverConfirmedAt && (
              <Button type="button" size="sm" loading={loading} onClick={() => handleSave(true)}>
                {handoverMethod === 'DELIVERY' ? 'Confirm Shipped via Courier' : 'Confirm Item Ready / Handed Over'}
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}
