// src/app/(auth)/layout.tsx
import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F1E7] flex flex-col">
      <div className="p-4">
        <Link href="/" className="inline-flex items-center gap-2 font-heading font-bold text-xl text-[#252A36]">
          <div className="w-8 h-8 bg-[#3049C7] rounded-lg flex items-center justify-center text-white text-sm font-bold">U</div>
          Utiloka
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        {children}
      </div>
    </div>
  )
}
