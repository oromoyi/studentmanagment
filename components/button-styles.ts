import { cn } from '@/lib/utils'

// Class names for links that look like buttons (Button only renders <button> elements).
export function buttonStyles(variant: 'default' | 'outline' | 'ghost', size: 'default' | 'sm' = 'default') {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    size === 'sm' ? 'h-8 px-3 text-sm' : 'h-9 px-4 text-sm',
    variant === 'default' && 'bg-primary text-primary-foreground hover:bg-primary/90',
    variant === 'outline' && 'border border-input bg-background hover:bg-muted',
    variant === 'ghost' && 'hover:bg-muted',
  )
}
