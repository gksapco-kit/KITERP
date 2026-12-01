type Props = {
  className?: string
  size?: number
}

const UNIVERSAL_ACCESS_PNG = '/landing/universal-access.png'

export function AccessibilityBadgeIcon({ className, size = 40 }: Props) {
  const dimension = Math.max(24, Math.round(size))
  return (
    <img
      src={UNIVERSAL_ACCESS_PNG}
      className={className}
      width={dimension}
      height={dimension}
      alt=""
      aria-hidden
      decoding="async"
      draggable={false}
      style={{
        display: 'block',
        width: dimension,
        height: dimension,
        maxWidth: 'none',
        objectFit: 'contain',
      }}
    />
  )
}