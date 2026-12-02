import { LandingAccessibility } from '@/components/landing/LandingAccessibility'
import { useLandingAccessibilityEnabled } from '@/components/landing/useLandingFeatures'

export function LandingAccessibilityGate() {
  const enabled = useLandingAccessibilityEnabled()
  if (!enabled) return null
  return <LandingAccessibility />
}