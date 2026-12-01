import { useEffect, useState } from 'react'
import { LANDING_A11Y_CHANGED_EVENT } from '@/components/landing/landingA11y'

function isPauseMotionOn() {
  if (typeof document === 'undefined') return false
  const root = document.documentElement
  return (
    root.hasAttribute('data-kiterp-a11y-stop-motion') ||
    Boolean(document.querySelector('.kiterp-landing[data-a11y-stop-motion]'))
  )
}

/** True when user turned on Pause Animations in the landing accessibility menu. */
export function useLandingA11yPauseMotion() {
  const [paused, setPaused] = useState(isPauseMotionOn)

  useEffect(() => {
    const sync = () => setPaused(isPauseMotionOn())
    sync()
    window.addEventListener(LANDING_A11Y_CHANGED_EVENT, sync)
    return () => window.removeEventListener(LANDING_A11Y_CHANGED_EVENT, sync)
  }, [])

  return paused
}