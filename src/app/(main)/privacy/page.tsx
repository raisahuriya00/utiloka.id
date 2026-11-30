// src/app/(main)/privacy/page.tsx
import { Card } from '@/components/ui/Card'

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="font-heading font-bold text-3xl text-[#252A36] mb-6">Privacy Policy</h1>
      <Card className="space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>
          Utiloka respects your privacy and only collects information necessary to run the campus marketplace.
        </p>
        <h2 className="font-heading font-semibold text-base text-[#252A36] pt-2">1. Information Shown Publicly</h2>
        <p>
          Your display name, avatar, bio, campus, and general area are shown on your public profile and listings. Never share your private home address publicly.
        </p>
        <h2 className="font-heading font-semibold text-base text-[#252A36] pt-2">2. Transaction Privacy</h2>
        <p>
          Transaction details and status history are accessible only to the requester, listing owner, and authorized platform moderators.
        </p>
      </Card>
    </div>
  )
}
