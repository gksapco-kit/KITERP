import { useId } from 'react'

export type ContrastMonitorVariant =
  | 'invert'
  | 'light'
  | 'dark'
  | 'plus'
  | 'smart'
  | 'monochrome'

export function A11yContrastMonitorIcon({ variant }: { variant: ContrastMonitorVariant }) {
  const clipId = useId()

  return (
    <svg
      className="kiterp-a11y-monitor-icon"
      viewBox="0 0 48 48"
      width={44}
      height={44}
      aria-hidden
      focusable="false"
    >
      <rect x="8" y="10" width="32" height="22" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M18 38h12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M24 34v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <g transform="translate(8 10)">
        <rect width="32" height="22" rx="1" fill="#fff" stroke="currentColor" strokeWidth="0.5" />
        {variant === 'invert' && (
          <>
            <path d="M0 0 L32 22 L0 22 Z" fill="currentColor" />
            <path d="M0 0 L32 22" stroke="currentColor" strokeWidth="1.25" fill="none" />
            <circle cx="16" cy="11" r="5.5" fill="#fff" />
            <path d={`M16 5.5 A5.5 5.5 0 0 1 16 16.5 Z`} fill="currentColor" />
          </>
        )}
        {variant === 'light' && <circle cx="16" cy="11" r="6.25" fill="currentColor" />}
        {variant === 'dark' && (
          <>
            <rect width="32" height="22" rx="1" fill="currentColor" />
            <circle cx="16" cy="11" r="6.25" fill="#fff" />
          </>
        )}
        {variant === 'plus' && (
          <>
            <rect width="32" height="22" rx="1" fill="currentColor" opacity="0.12" />
            <path d="M16 6v10M11 11h10" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
          </>
        )}
        {variant === 'smart' && (
          <>
            <circle cx="16" cy="11" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <circle cx="16" cy="11" r="3.25" fill="currentColor" />
          </>
        )}
        {variant === 'monochrome' && (
          <>
            <rect width="16" height="22" fill="currentColor" opacity="0.28" />
            <rect x="16" width="16" height="22" fill="currentColor" opacity="0.78" />
          </>
        )}
      </g>
      {/* clipId reserved for future variants */}
      <defs>
        <clipPath id={clipId}>
          <rect x="8" y="10" width="32" height="22" rx="2" />
        </clipPath>
      </defs>
    </svg>
  )
}