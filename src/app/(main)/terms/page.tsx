// src/app/(main)/terms/page.tsx
import { Card } from '@/components/ui/Card'

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="font-heading font-bold text-3xl text-[#252A36] mb-6">Terms of Service</h1>
      <Card className="space-y-4 text-sm text-gray-600 leading-relaxed">
        <p>
          Welcome to <strong>Utiloka</strong>. By creating an account or using the platform, you agree to follow our campus community guidelines.
        </p>
        <h2 className="font-heading font-semibold text-base text-[#252A36] pt-2">1. Community Marketplace</h2>
        <p>
          Utiloka connects students to borrow, rent, or buy campus supplies. Users coordinate payment and handover directly outside the platform during the MVP phase.
        </p>
        <h2 className="font-heading font-semibold text-base text-[#252A36] pt-2">2. Prohibited Items</h2>
        <p>
          Hazardous chemicals, biological samples, contaminated items, medication, illegal goods, and unsafe shared items are strictly prohibited. Single-use items may only be sold, not borrowed or rented.
        </p>
        <h2 className="font-heading font-semibold text-base text-[#252A36] pt-2">3. Transactions &amp; Deposits</h2>
        <p>
          Any optional deposit is agreed upon directly between the owner and requester. Utiloka does not collect or hold deposits during the MVP.
        </p>
      </Card>
    </div>
  )
}
