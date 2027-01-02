import { publicAsset } from '@/lib/publicAsset'
import { cn } from '@/lib/utils'

type KitErpBrandMarkProps = {
  className?: string
  variant?: 'mark' | 'wordmark'
  tone?: 'auto' | 'light' | 'dark'
}

const MARK_LIGHT = publicAsset('kiterp-mark.svg')
const MARK_DARK = publicAsset('kiterp-mark-on-dark.svg')
const WORDMARK_LIGHT = publicAsset('kiterp-logo.svg')
const WORDMARK_DARK = publicAsset('kiterp-logo-on-dark.svg')

/** Official KITERP logo. Wordmark already includes the KITERP name. */
export function KitErpBrandMark({
  className,
  variant = 'mark',
  tone = 'auto',
}: KitErpBrandMarkProps) {
  const lightSrc = variant === 'wordmark' ? WORDMARK_LIGHT : MARK_LIGHT
  const darkSrc = variant === 'wordmark' ? WORDMARK_DARK : MARK_DARK
  const sizeClass = variant === 'wordmark' ? 'h-7 w-auto' : 'h-8 w-8'

  if (tone === 'light' || tone === 'dark') {
    return (
      <img
        src={tone === 'dark' ? darkSrc : lightSrc}
        alt="KITERP"
        draggable={false}
        className={cn(sizeClass, 'shrink-0 object-contain', className)}
      />
    )
  }

  return (
    <>
      <img
        src={lightSrc}
        alt="KITERP"
        draggable={false}
        className={cn(sizeClass, 'shrink-0 object-contain dark:hidden', className)}
      />
      <img
        src={darkSrc}
        alt=""
        draggable={false}
        aria-hidden
        className={cn(sizeClass, 'hidden shrink-0 object-contain dark:block', className)}
      />
    </>
  )
}
