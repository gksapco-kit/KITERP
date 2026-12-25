import { useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '@/stores/authStore'
import {
  SIDEBAR_APPS_CHANGED_EVENT,
  loadEnabledSectionIds,
  isPinnedSidebarSection,
} from '@/layouts/sidebarNavApps'
import type { NavOrderScope } from '@/layouts/sidebarNavOrder'

/**
 * Whether a sidebar app (All Apps install state) is currently installed for this user/role.
 * Pinned apps (e.g. My Kit) are always treated as installed.
 */
export function useSidebarAppInstalled(sectionId: string): boolean {
  const user = useAuthStore((s) => s.user)
  const vendorRole = useAuthStore((s) => s.user?.vendor_role)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const refresh = () => setRevision((n) => n + 1)
    window.addEventListener(SIDEBAR_APPS_CHANGED_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(SIDEBAR_APPS_CHANGED_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  return useMemo(() => {
    if (isPinnedSidebarSection(sectionId)) return true
    if (!user?.id) {
      // Before session resolves, treat as installed so we don't flash empty chrome.
      return true
    }
    const roleKey = vendorRole?.role_id ?? vendorRole?.role ?? vendorRole?.role_name ?? 'member'
    const scope: NavOrderScope = { userId: user.id, roleKey: String(roleKey) }
    return loadEnabledSectionIds(['my-kit', sectionId], scope).includes(sectionId)
  }, [sectionId, user?.id, vendorRole?.role_id, vendorRole?.role, vendorRole?.role_name, revision])
}
