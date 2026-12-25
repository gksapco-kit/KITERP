/** Sidebar app that publishes the public customer store. */
export const WEBSITE_MANAGEMENT_APP_ID = 'website-management'

/**
 * Customer store stays open until the vendor saves an app list that omits Website Management.
 * A missing list means apps were never trimmed, so the store stays available.
 */
export function isCustomerStoreOpen(settings: Record<string, unknown> | null | undefined): boolean {
  const raw = settings?.sidebar_enabled_sections
  if (!Array.isArray(raw)) return true
  return raw.some((id) => String(id) === WEBSITE_MANAGEMENT_APP_ID)
}
