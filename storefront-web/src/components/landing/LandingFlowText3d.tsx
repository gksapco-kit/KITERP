import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useLandingA11yPauseMotion } from '@/components/landing/useLandingA11yPauseMotion'
import { KiterpHighlight } from '@/components/landing/KiterpHighlight'

const WORD_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    y: 22,
    rotateX: 22,
    scale: 0.92,
  },
  visible: {
    opacity: 1,
    y: 0,
    rotateX: 0,
    scale: 1,
    transition: {
      duration: 0.52,
      ease: [0.22, 1, 0.36, 1],
    },
  },
}

type Props = {
  text: string
  className?: string
  lineDelay?: number
  wordStagger?: number
  /** `words` = per-word cascade; `line` = whole line tilts in once. */
  mode?: 'words' | 'line'
  display?: 'block' | 'inline'
  /** Wrap the full line in script highlight underline (hero accent). */
  highlight?: boolean
}

export function LandingFlowText3d({
  text,
  className,
  lineDelay = 0,
  wordStagger,
  mode = 'words',
  display = 'block',
  highlight = false,
}: Props) {
  const reduceMotion = useReducedMotion()
  const pauseFromA11y = useLandingA11yPauseMotion()
  const words = text.trim().split(/\s+/).filter(Boolean)
  const trimmed = text.trim()

  if (reduceMotion || pauseFromA11y || !trimmed) {
    const plain = highlight ? <KiterpHighlight className={className}>{trimmed}</KiterpHighlight> : trimmed
    return display === 'inline' ? <span className={className}>{plain}</span> : <span className={className}>{plain}</span>
  }

  const effectiveStagger = wordStagger ?? (words.length > 14 ? 0.034 : words.length > 8 ? 0.048 : 0.065)

  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: mode === 'words' ? effectiveStagger : 0,
        delayChildren: lineDelay,
      },
    },
  }

  const inner =
    mode === 'line' ? (
      <motion.span className="kiterp-flow-text-3d-word inline-block" variants={WORD_VARIANTS} style={{ transformOrigin: '50% 100%' }}>
        {highlight ? <KiterpHighlight>{trimmed}</KiterpHighlight> : trimmed}
      </motion.span>
    ) : (
      words.map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          className="kiterp-flow-text-3d-word"
          variants={WORD_VARIANTS}
          style={{ transformOrigin: '50% 100%' }}
        >
          {word}
          {i < words.length - 1 ? '\u00a0' : null}
        </motion.span>
      ))
    )

  return (
    <motion.span
      className={cn('kiterp-flow-text-3d', display === 'inline' && 'kiterp-flow-text-3d--inline', className)}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12, margin: '0px 0px -4% 0px' }}
      style={{
        transformPerspective: 960,
        display: display === 'inline' ? 'inline' : 'block',
      }}
    >
      {inner}
    </motion.span>
  )
}