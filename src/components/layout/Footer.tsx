// src/components/layout/Footer.tsx
import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="bg-[#252A36] text-white mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 bg-[#D8F36A] rounded-lg flex items-center justify-center text-[#252A36] text-sm font-bold">U</div>
              <span className="font-heading font-bold text-xl">Utiloka</span>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">
              Good things go around.<br />
              Borrow it. Rent it. Buy it. Pass it on.
            </p>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-heading font-semibold text-sm uppercase tracking-wider text-gray-300 mb-4">Explore</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li><Link href="/shop" className="hover:text-[#D8F36A] transition-colors">Shop</Link></li>
              <li><Link href="/shop?type=BORROW" className="hover:text-[#D8F36A] transition-colors">Borrow</Link></li>
              <li><Link href="/shop?type=RENT" className="hover:text-[#D8F36A] transition-colors">Rent</Link></li>
              <li><Link href="/listings/new" className="hover:text-[#D8F36A] transition-colors">Start Listing</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-heading font-semibold text-sm uppercase tracking-wider text-gray-300 mb-4">Support</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li><Link href="/#how-it-works" className="hover:text-[#D8F36A] transition-colors">How It Works</Link></li>
              <li><Link href="/#about" className="hover:text-[#D8F36A] transition-colors">About</Link></li>
              <li><Link href="/help" className="hover:text-[#D8F36A] transition-colors">Help Center</Link></li>
              <li><Link href="/contact" className="hover:text-[#D8F36A] transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-heading font-semibold text-sm uppercase tracking-wider text-gray-300 mb-4">Legal</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li><Link href="/terms" className="hover:text-[#D8F36A] transition-colors">Terms of Service</Link></li>
              <li><Link href="/privacy" className="hover:text-[#D8F36A] transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-10 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Utiloka. Built for campus communities.
          </p>
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <span className="text-[#D8F36A] text-base">♻️</span>
            Give things a second life.
          </div>
        </div>
      </div>
    </footer>
  )
}
