'use client'
// src/components/transactions/TransactionEvidencePanel.tsx
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Textarea from '@/components/ui/Textarea'
import MediaCaptureUploader from '@/components/media/MediaCaptureUploader'
import { EVIDENCE_STAGE_LABELS, formatDateTime } from '@/lib/utils'
import type { EvidenceMediaItem, EvidenceStage, TransactionEvidence, TransactionStatus, TransactionType } from '@/lib/types'
import Link from 'next/link'

interface Props {
  transactionId: string
  offerType: TransactionType
  status: TransactionStatus
  evidence: TransactionEvidence[]
  isOwner: boolean
  isRequester: boolean
  ownerHandoverConfirmedAt?: string | null
  recipientReceivedConfirmedAt?: string | null
  requesterReturnConfirmedAt?: string | null
  ownerReturnConfirmedAt?: string | null
}

export default function TransactionEvidencePanel({
  transactionId,
  offerType,
  status,
  evidence,
  isOwner,
  isRequester,
  ownerHandoverConfirmedAt,
  recipientReceivedConfirmedAt,
  requesterReturnConfirmedAt,
  ownerReturnConfirmedAt,
}: Props) {
  const router = useRouter()
  const isBorrowOrRent = offerType === 'BORROW' || offerType === 'RENT'

  const stages: { stage: EvidenceStage; actorLabel: string; visible: boolean }[] = [
    { stage: 'BEFORE_HANDOVER', actorLabel: 'Owner', visible: true },
    { stage: 'AFTER_RECEIVING', actorLabel: offerType === 'BUY' ? 'Buyer' : 'Borrower / Renter', visible: true },
    { stage: 'BEFORE_RETURN', actorLabel: 'Borrower / Renter', visible: isBorrowOrRent },
    { stage: 'AFTER_RETURN', actorLabel: 'Owner', visible: isBorrowOrRent },
  ]

  const [activeStage, setActiveStage] = useState<EvidenceStage | null>(null)
  const [media, setMedia] = useState<EvidenceMediaItem[]>([])
  const [notes, setNotes] = useState('')
  const [checklist, setChecklist] = useState({
    condition_matches: true,
    accessories_complete: true,
    item_clean_and_functional: true,
    has_new_damage: false,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const canSubmitForStage = (stage: EvidenceStage): boolean => {
    if (['PENDING_OWNER', 'REJECTED', 'CANCELLED', 'AGREEMENT_PENDING', 'PAYMENT_PENDING', 'PAYMENT_REJECTED'].includes(status)) {
      return false
    }
    if (stage === 'BEFORE_HANDOVER') {
      return isOwner && ['HANDOVER_PENDING', 'SHIPPING_PENDING'].includes(status)
    }
    if (stage === 'AFTER_RECEIVING') {
      return isRequester && Boolean(ownerHandoverConfirmedAt) && ['HANDOVER_PENDING', 'SHIPPING_PENDING', 'HANDOVER_CONFIRMED', 'ACTIVE', 'RECEIVED'].includes(status)
    }
    if (stage === 'BEFORE_RETURN') {
      return isRequester && isBorrowOrRent && ['ACTIVE', 'OVERDUE', 'RETURN_PENDING'].includes(status)
    }
    if (stage === 'AFTER_RETURN') {
      return isOwner && isBorrowOrRent && status === 'RETURN_PENDING'
    }
    return false
  }

  const handleSaveEvidence = async (stage: EvidenceStage, alsoConfirmAction?: string) => {
    if (media.length === 0) {
      setError('Please capture or upload at least 1 photo or video for this stage.')
      return
    }
    setLoading(true)
    setError('')

    const evRes = await fetch(`/api/transactions/${transactionId}/evidence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stage,
        media_items: media,
        checklist,
        notes: notes.trim() || null,
        condition_ok: !checklist.has_new_damage && checklist.condition_matches && checklist.accessories_complete,
      }),
    })
    const evJson = await evRes.json()
    if (!evRes.ok) {
      setError(evJson.error || 'Failed to save documentation')
      setLoading(false)
      return
    }

    if (alsoConfirmAction) {
      const stRes = await fetch(`/api/transactions/${transactionId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: alsoConfirmAction, note: notes.trim() || undefined }),
      })
      if (!stRes.ok) {
        const stJson = await stRes.json()
        setError(stJson.error || 'Documentation saved, but confirmation failed')
        setLoading(false)
        router.refresh()
        return
      }
    }

    setActiveStage(null)
    setMedia([])
    setNotes('')
    setLoading(false)
    router.refresh()
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F0EAE0]">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-[#3049C7]" />
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">
              Condition Documentation Stages
            </h2>
            <p className="text-[11px] text-[#5E6472]">
              Photo, video, and checklist records tied directly to transaction #{transactionId.slice(-6)}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {stages
          .filter((s) => s.visible)
          .map(({ stage, actorLabel }) => {
            const stageRecords = evidence.filter((e) => e.stage === stage)
            const canAdd = canSubmitForStage(stage)
            const isOpen = activeStage === stage

            return (
              <div key={stage} className="border border-[#E5DDD0] rounded-lg p-4 bg-[#FCFBF8]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <p className="font-heading font-semibold text-sm text-[#252A36]">
                      {EVIDENCE_STAGE_LABELS[stage]}
                    </p>
                    <p className="text-[11px] text-[#5E6472]">Responsible party: {actorLabel}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {stageRecords.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        <CheckCircle2 className="h-3 w-3" /> {stageRecords.length} Submitted
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#7A7E89]">Not submitted yet</span>
                    )}
                    {canAdd && !isOpen && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveStage(stage)
                          setMedia([])
                          setNotes('')
                          setError('')
                        }}
                      >
                        Add Documentation
                      </Button>
                    )}
                  </div>
                </div>

                {/* Existing Records */}
                {stageRecords.map((rec) => (
                  <div key={rec.id} className="mt-3 p-3 bg-white border border-[#EAE3D5] rounded-lg space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E6472]">
                      <span>
                        Submitted by <strong>{rec.profiles?.display_name || actorLabel}</strong> on{' '}
                        {formatDateTime(rec.created_at)}
                      </span>
                      <span
                        className={`font-semibold ${rec.condition_ok ? 'text-emerald-700' : 'text-[#D94E34]'}`}
                      >
                        {rec.condition_ok ? 'Condition OK' : 'Issue / Damage Noted'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {rec.media_items.map((m, idx) =>
                        m.media_type === 'video' ? (
                          <video
                            key={idx}
                            src={m.url}
                            controls
                            className="w-32 h-24 rounded-md object-cover border border-[#E5DDD0]"
                          />
                        ) : (
                          <a
                            key={idx}
                            href={m.url}
                            target="_blank"
                            rel="noreferrer"
                            className="w-24 h-20 rounded-md overflow-hidden border border-[#E5DDD0] block"
                          >
                            <img src={m.url} alt={`${stage} evidence`} className="w-full h-full object-cover" />
                          </a>
                        )
                      )}
                    </div>

                    {rec.notes && <p className="text-xs text-[#4B505C]">{rec.notes}</p>}
                  </div>
                ))}

                {/* Interactive Upload + Checklist Form */}
                {isOpen && (
                  <div className="mt-3 p-4 bg-white border border-[#3049C7]/30 rounded-lg space-y-4">
                    {error && (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                        {error}
                      </div>
                    )}

                    <MediaCaptureUploader
                      bucket="transaction-evidence"
                      transactionId={transactionId}
                      value={media}
                      onChange={setMedia}
                      maxItems={5}
                      allowVideo={true}
                      label={`Upload / Capture ${EVIDENCE_STAGE_LABELS[stage]} Photos or Video`}
                    />

                    <div className="space-y-2 border-t border-[#F0EAE0] pt-3 text-xs">
                      <p className="font-semibold text-[#252A36]">Item Condition Checklist</p>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checklist.condition_matches}
                          onChange={(e) => setChecklist({ ...checklist, condition_matches: e.target.checked })}
                          className="accent-[#3049C7]"
                        />
                        <span>Condition matches the agreed listing description</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checklist.accessories_complete}
                          onChange={(e) => setChecklist({ ...checklist, accessories_complete: e.target.checked })}
                          className="accent-[#3049C7]"
                        />
                        <span>All listed accessories and parts are complete</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checklist.item_clean_and_functional}
                          onChange={(e) => setChecklist({ ...checklist, item_clean_and_functional: e.target.checked })}
                          className="accent-[#3049C7]"
                        />
                        <span>Item is clean and functioning properly</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-[#D94E34]">
                        <input
                          type="checkbox"
                          checked={checklist.has_new_damage}
                          onChange={(e) => setChecklist({ ...checklist, has_new_damage: e.target.checked })}
                          className="accent-[#D94E34]"
                        />
                        <span>There is new damage, missing part, or discrepancy</span>
                      </label>
                    </div>

                    <Textarea
                      label="Checklist Notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add details about item condition, packaging, or accessories..."
                      rows={2}
                    />

                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setActiveStage(null)}>
                        Cancel
                      </Button>

                      {stage === 'BEFORE_HANDOVER' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            loading={loading}
                            onClick={() => handleSaveEvidence('BEFORE_HANDOVER', ownerHandoverConfirmedAt ? undefined : 'OWNER_HANDOVER')}
                          >
                            Save &amp; {ownerHandoverConfirmedAt ? 'Update Documentation' : 'Confirm Handover'}
                          </Button>
                        </>
                      )}

                      {stage === 'AFTER_RECEIVING' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            loading={loading}
                            onClick={() => handleSaveEvidence('AFTER_RECEIVING', recipientReceivedConfirmedAt ? undefined : 'RECIPIENT_RECEIVED')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {recipientReceivedConfirmedAt ? 'Save Documentation' : 'Confirm Received'}
                          </Button>
                          <Link href={`/report?type=transaction&id=${transactionId}&txId=${transactionId}`}>
                            <Button type="button" variant="danger" size="sm">
                              <ShieldAlert className="h-3.5 w-3.5" /> Report an Issue
                            </Button>
                          </Link>
                        </>
                      )}

                      {stage === 'BEFORE_RETURN' && (
                        <Button
                          type="button"
                          size="sm"
                          loading={loading}
                          onClick={() => handleSaveEvidence('BEFORE_RETURN', requesterReturnConfirmedAt ? undefined : 'REQUESTER_RETURN')}
                        >
                          Save &amp; {requesterReturnConfirmedAt ? 'Update Documentation' : 'Confirm Item Return'}
                        </Button>
                      )}

                      {stage === 'AFTER_RETURN' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            loading={loading}
                            onClick={() => handleSaveEvidence('AFTER_RETURN', ownerReturnConfirmedAt ? undefined : 'OWNER_RETURN')}
                          >
                            Save &amp; {ownerReturnConfirmedAt ? 'Update Documentation' : 'Confirm Return Received'}
                          </Button>
                          <Link href={`/report?type=transaction&id=${transactionId}&txId=${transactionId}&category=ITEM_DAMAGED`}>
                            <Button type="button" variant="danger" size="sm">
                              <AlertTriangle className="h-3.5 w-3.5" /> Dispute Condition / Damage
                            </Button>
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
      </div>
    </Card>
  )
}
