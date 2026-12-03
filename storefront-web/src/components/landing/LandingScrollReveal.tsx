import { motion, useReducedMotion, type Variants } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useLandingA11yPauseMotion } from '@/components/landing/useLandingA11yPauseMotion'

export type LandingScrollRevealVariant = 'section' | 'card' | 'pop' | 'tilt' | 'depth'

/** GPU-friendly: opacity + translate; `depth` adds mild rotateX (no blur — blur janks on scroll). */
const REVEAL_VARIANTS: Record<LandingScrollRevealVariant, Variants> = {
  section: {
    hidden: { opacity: 0, y: 28 },
    visible: { opacity: 1, y: 0 },
  },
  card: {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  },
  pop: {
    hidden: { opacity: 0, scale: 0.98 },
    visible: { opacity: 1, scale: 1 },
  },
  tilt: {
    hidden: { opacity: 0, x: -12 },
    visible: { opacity: 1, x: 0 },
  },
  depth: {
    hidden: { opacity: 0, y: 28, rotateX: 12, scale: 0.97 },
    visible: { opacity: 1, y: 0, rotateX: 0, scale: 1 },
  },
}

type Props = {
  children: ReactNode
  className?: string
  variant?: LandingScrollRevealVariant
  delay?: number
}

export function LandingScrollReveal({
  children,
  className,
  variant = 'section',
  delay = 0,
}: Props) {
  const reduceMotion = useReducedMotion()
  const pauseFromA11y = useLandingA11yPauseMotion()

  if (reduceMotion || pauseFromA11y) {
    return <div className={className}>{children}</div>
  }

  const isDepth = variant === 'depth'

  return (
    <motion.div
      className={cn('kiterp-scroll-reveal', isDepth && 'kiterp-scroll-reveal--depth', className)}
      variants={REVEAL_VARIANTS[variant]}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: isDepth ? 0.18 : 0.12, margin: '0px 0px -8% 0px' }}
      style={
        isDepth
          ? { transformPerspective: 920, transformOrigin: '50% 100%' }
          : undefined
      }
      transition={{
        duration: isDepth ? 0.62 : 0.5,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  )
}