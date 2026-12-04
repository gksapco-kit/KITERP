import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { cn } from '@/lib/utils'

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
  mode?: 'words' | 'line'
  display?: 'block' | 'inline'
  /** Auth hero is in view on load — animate immediately instead of scroll. */
  playOnMount?: boolean
}

export function AuthFlowText3d({
  text,
  className,
  lineDelay = 0,
  wordStagger,
  mode = 'words',
  display = 'block',
  playOnMount = false,
}: Props) {
  const reduceMotion = useReducedMotion()
  const words = text.trim().split(/\s+/).filter(Boolean)
  const trimmed = text.trim()

  if (reduceMotion || !trimmed) {
    return <span className={className}>{trimmed}</span>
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
      <motion.span
        className="auth-flow-text-3d-word inline-block"
        variants={WORD_VARIANTS}
        style={{ transformOrigin: '50% 100%' }}
      >
        {trimmed}
      </motion.span>
    ) : (
      words.map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          className="auth-flow-text-3d-word"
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
      className={cn('auth-flow-text-3d', display === 'inline' && 'auth-flow-text-3d--inline', className)}
      variants={containerVariants}
      initial="hidden"
      animate={playOnMount ? 'visible' : undefined}
      whileInView={playOnMount ? undefined : 'visible'}
      viewport={playOnMount ? undefined : { once: true, amount: 0.12 }}
      style={{
        transformPerspective: 960,
        display: display === 'inline' ? 'inline' : 'block',
      }}
    >
      {inner}
    </motion.span>
  )
}