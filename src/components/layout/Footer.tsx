// src/components/layout/Footer.tsx
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="bg-[#252A36] text-white mt-20 border-t border-[#323846]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-8 h-8 bg-[#D8F36A] rounded-lg flex items-center justify-center text-[#252A36] text-sm font-bold font-heading">
                U
              </span>
              <span className="font-heading font-bold text-lg">Utiloka</span>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">
              Campus supply marketplace built for students. Borrow, rent, or buy verified student gear safely.
            </p>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-gray-400 mb-4">
              Marketplace
            </h4>
            <ul className="space-y-2.5 text-sm text-gray-300">
              <li>
                <Link href="/shop" className="hover:text-[#D8F36A] transition-colors">
                  Browse All Items
                </Link>
              </li>
              <li>
                <Link href="/shop?type=BORROW" className="hover:text-[#D8F36A] transition-colors">
                  Borrow Free
                </Link>
              </li>
              <li>
                <Link href="/shop?type=RENT" className="hover:text-[#D8F36A] transition-colors">
                  Rent Short-Term
                </Link>
              </li>
              <li>
                <Link href="/shop?type=BUY" className="hover:text-[#D8F36A] transition-colors">
                  Buy Pre-Loved
                </Link>
              </li>
              <li>
                <Link href="/listings/new" className="hover:text-[#D8F36A] transition-colors">
                  Start Listing
                </Link>
              </li>
            </ul>
          </div>

          {/* Trust & Safety */}
          <div>
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-gray-400 mb-4">
              Trust &amp; Support
            </h4>
            <ul className="space-y-2.5 text-sm text-gray-300">
              <li>
                <Link href="/disputes" className="hover:text-[#D8F36A] transition-colors">
                  Dispute &amp; Report Center
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[#D8F36A] transition-colors">
                  How Transactions Work
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-[#D8F36A] transition-colors">
                  Safety Guidelines
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#D8F36A] transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-gray-400 mb-4">
              Policies
            </h4>
            <ul className="space-y-2.5 text-sm text-gray-300">
              <li>
                <Link href="/terms" className="hover:text-[#D8F36A] transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#D8F36A] transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>© {new Date().getFullYear()} Utiloka. Campus community supply marketplace.</p>
          <div className="flex items-center gap-2 text-gray-300">
            <ShieldCheck className="h-4 w-4 text-[#D8F36A]" />
            <span>Two-party agreements &amp; documented campus handovers</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
