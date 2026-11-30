// src/app/(main)/contact/page.tsx
import { Mail, MapPin, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/Card'

export default function ContactPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="font-heading font-bold text-3xl text-[#252A36] mb-3">Contact Us</h1>
      <p className="text-gray-500 mb-8">Questions, feedback, or safety concerns? Get in touch with the Utiloka team.</p>

      <div className="space-y-4">
        <Card className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#3049C7] flex items-center justify-center shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">Email Support</h2>
            <p className="text-sm text-gray-600 mt-1">support@utiloka.id</p>
          </div>
        </Card>

        <Card className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-lime-100 text-[#252A36] flex items-center justify-center shrink-0">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">Campus Pilot Area</h2>
            <p className="text-sm text-gray-600 mt-1">Always meet in well-lit, public campus areas for handovers and returns.</p>
          </div>
        </Card>

        <Card className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F08062] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-base text-[#252A36]">Trust &amp; Safety</h2>
            <p className="text-sm text-gray-600 mt-1">Use the Report button on any listing to flag prohibited or unsafe items for admin review.</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
