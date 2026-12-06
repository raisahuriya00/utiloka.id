'use client'
// src/components/listings/ListingMediaGallery.tsx
import { useState } from 'react'
import Image from 'next/image'
import { ImageOff, Play } from 'lucide-react'
import type { ListingImage } from '@/lib/types'

interface Props {
  title: string
  media: ListingImage[]
}

export default function ListingMediaGallery({ title, media }: Props) {
  const sorted = [...media].sort((a, b) => a.sort_order - b.sort_order)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const active = sorted[selectedIndex]

  if (sorted.length === 0) {
    return (
      <div className="relative aspect-[4/3] bg-[#EFE9DE] rounded-xl overflow-hidden border border-[#E5DDD0] flex flex-col items-center justify-center text-[#8A8375]">
        <ImageOff className="h-10 w-10 mb-2 opacity-60" />
        <span className="text-xs font-medium">No photos uploaded for this item</span>
      </div>
    )
  }

  const isUnoptimized = Boolean(
    active?.image_url &&
      (active.image_url.startsWith('data:') ||
        active.image_url.startsWith('/api/storage/file') ||
        active.image_url.endsWith('.svg'))
  )

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] bg-[#EFE9DE] rounded-xl overflow-hidden border border-[#E5DDD0]">
        {active.media_type === 'video' ? (
          <video
            src={active.image_url}
            controls
            className="w-full h-full object-cover"
          />
        ) : (
          <Image
            src={active.image_url}
            alt={title}
            fill
            unoptimized={isUnoptimized}
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, 66vw"
            priority
          />
        )}
      </div>

      {sorted.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {sorted.map((item, idx) => {
            const thumbUnopt =
              item.image_url.startsWith('data:') ||
              item.image_url.startsWith('/api/storage/file') ||
              item.image_url.endsWith('.svg')
            return (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`relative w-20 h-16 shrink-0 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                  selectedIndex === idx ? 'border-[#3049C7]' : 'border-[#E5DDD0] hover:border-[#ACA393]'
                }`}
              >
                {item.media_type === 'video' ? (
                  <div className="w-full h-full bg-[#252A36] flex items-center justify-center text-white">
                    <Play className="h-5 w-5" />
                  </div>
                ) : (
                  <Image
                    src={item.image_url}
                    alt={`${title} thumbnail ${idx + 1}`}
                    fill
                    unoptimized={thumbUnopt}
                    className="object-cover"
                    sizes="80px"
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
