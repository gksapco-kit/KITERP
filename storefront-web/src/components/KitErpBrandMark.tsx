import { cn } from '@/lib/utils'

type KitErpBrandMarkProps = {
  className?: string
  variant?: 'mark' | 'wordmark'
  tone?: 'light' | 'dark'
}

/** Official KITERP logo. Wordmark already includes the KITERP name. */
export function KitErpBrandMark({
  className,
  variant = 'wordmark',
  tone = 'light',
}: KitErpBrandMarkProps) {
  const src =
    variant === 'wordmark'
      ? tone === 'dark'
        ? '/kiterp-logo-on-dark.svg'
        : '/kiterp-logo.svg'
      : tone === 'dark'
        ? '/kiterp-mark-on-dark.svg'
        : '/kiterp-mark.svg'

  return (
    <img
      src={src}
      alt="KITERP"
      draggable={false}
      className={cn(
        variant === 'wordmark' ? 'h-7 w-auto' : 'h-8 w-8',
        'shrink-0 object-contain',
        className,
      )}
    />
  )
}
