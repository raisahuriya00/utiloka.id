// src/app/(main)/help/page.tsx
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import Button from '@/components/ui/Button'

export default function HelpPage() {
  const faqs = [
    {
      q: 'How do Borrow, Rent, and Buy differ?',
      a: 'Borrow lets you use an item for free (with optional owner-agreed deposit). Rent has a fixed rate per day/hour/week. Buy is a permanent purchase of new or pre-loved campus supplies.',
    },
    {
      q: 'How does payment work in the MVP?',
      a: 'Utiloka records your agreed request and status history. Payment and handover are arranged directly between the requester and owner at a safe campus meeting point.',
    },
    {
      q: 'What items are prohibited?',
      a: 'Hazardous chemicals, biological samples, contaminated items, medication, illegal items, or unsafe shared goods are strictly prohibited. Single-use items may only be listed for Buy.',
    },
    {
      q: 'What if there is a problem during a transaction?',
      a: 'You can report the listing or user via the Report button. Our moderation team will review the status history and take appropriate action.',
    },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="font-heading font-bold text-3xl text-[#252A36] mb-3">Help Center</h1>
      <p className="text-gray-500 mb-8">Frequently asked questions about using Utiloka safely on campus.</p>

      <div className="space-y-4 mb-10">
        {faqs.map((faq) => (
          <Card key={faq.q}>
            <h2 className="font-heading font-semibold text-base text-[#252A36] mb-2">{faq.q}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{faq.a}</p>
          </Card>
        ))}
      </div>

      <Card className="bg-[#3049C7] text-white border-0 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-heading font-bold text-lg">Still need help?</h3>
          <p className="text-blue-100 text-sm">Reach out to our campus community team.</p>
        </div>
        <Link href="/contact">
          <Button variant="secondary" size="sm">Contact Us</Button>
        </Link>
      </Card>
    </div>
  )
}
