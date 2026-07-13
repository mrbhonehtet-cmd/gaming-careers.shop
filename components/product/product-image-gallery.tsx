'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface ProductImageGalleryProps {
  images: string[]
  productName: string
  discountNode?: React.ReactNode
}

export function ProductImageGallery({ images, productName, discountNode }: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)

  // Ensure we always have at least a placeholder
  const displayImages = images?.length > 0 ? images.slice(0, 3) : ['/placeholder.svg']
  const activeImage = displayImages[activeIndex] || '/placeholder.svg'

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-secondary/40">
        <Image
          src={activeImage}
          alt={productName}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover transition-all duration-300"
        />
        {discountNode}
      </div>

      {displayImages.length > 1 && (
        <div className="grid grid-cols-3 gap-4">
          {displayImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-xl border-2 transition-all hover:opacity-90",
                activeIndex === idx ? "border-primary" : "border-transparent"
              )}
            >
              <Image
                src={img}
                alt={`${productName} thumbnail ${idx + 1}`}
                fill
                sizes="(max-width: 768px) 33vw, 16vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
