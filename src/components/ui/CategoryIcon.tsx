// src/components/ui/CategoryIcon.tsx
import {
  FlaskConical,
  Calculator,
  Laptop,
  Camera,
  LampDesk,
  BookOpen,
  ShoppingBag,
  Package,
} from 'lucide-react'

export function CategoryIcon({
  iconKey,
  className = 'h-4 w-4',
}: {
  iconKey?: string | null
  className?: string
}) {
  switch (iconKey) {
    case 'flask':
    case 'lab-essentials':
      return <FlaskConical className={className} />
    case 'calculator':
    case 'study-supplies':
      return <Calculator className={className} />
    case 'laptop':
    case 'tech-gadgets':
      return <Laptop className={className} />
    case 'camera':
    case 'creative-tools':
      return <Camera className={className} />
    case 'lamp':
    case 'daily-essentials':
      return <LampDesk className={className} />
    case 'book':
    case 'books-notes':
      return <BookOpen className={className} />
    case 'bag':
    case 'pre-loved-finds':
      return <ShoppingBag className={className} />
    default:
      return <Package className={className} />
  }
}
