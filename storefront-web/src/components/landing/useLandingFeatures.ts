import { useEffect, useState } from 'react'
import { apiClient } from '@/api/client'

type LandingFeatures = {
  accessibility_widget: boolean
}

let cached: LandingFeatures | null = null
let inflight: Promise<LandingFeatures> | null = null

function fetchLandingFeatures(): Promise<LandingFeatures> {
  if (cached) return Promise.resolve(cached)
  if (inflight) return inflight
  inflight = apiClient
    .get<LandingFeatures>('/catalog/landing-features')
    .then((res) => {
      cached = {
        accessibility_widget: res.data.accessibility_widget !== false,
      }
      return cached
    })
    .catch(() => {
      const fallback = { accessibility_widget: true }
      cached = fallback
      return fallback
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

/** Super Admin can disable the floating accessibility menu on marketing pages. Defaults to on. */
export function useLandingAccessibilityEnabled(): boolean {
  const [enabled, setEnabled] = useState(cached?.accessibility_widget ?? true)

  useEffect(() => {
    let cancelled = false
    fetchLandingFeatures().then((features) => {
      if (!cancelled) setEnabled(features.accessibility_widget)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return enabled
}