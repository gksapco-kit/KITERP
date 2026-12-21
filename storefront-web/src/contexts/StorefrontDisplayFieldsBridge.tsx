import { useContext, useMemo, type ReactNode } from 'react'
import { useBranch } from '@/contexts/BranchContext'
import { VendorContext } from '@/contexts/VendorContext'
import {
  isAssignedStorefrontTemplatePending,
  resolveAssignedStorefrontTemplateId,
} from '@/lib/storefrontTemplateAssignment'
import {
  createDefaultTemplateDisplayFields,
  resolveTemplateDisplayFieldsFromSettings,
  soleDisplayFieldsTemplateId,
  SIGN_IN_MANDATORY_FIELD,
  type TemplateDisplayFields,
} from '@/lib/storefrontDisplayFields'

/** Hide every toggle until the default unit's template is known, so badges do not flash on. */
function hiddenUntilBranchResolved(): TemplateDisplayFields {
  const defaults = createDefaultTemplateDisplayFields()
  const hide = (map: Record<string, boolean>) =>
    Object.fromEntries(Object.keys(map).map((key) => [key, false]))
  return { product: hide(defaults.product), service: hide(defaults.service) }
}

const PENDING_DISPLAY_FIELDS = hiddenUntilBranchResolved()

/** Re-resolves display fields from the active BU + assigned website template (inside BranchProvider). */
export function StorefrontDisplayFieldsBridge({ children }: { children: ReactNode }) {
  const parent = useContext(VendorContext)
  const { branches, branchCode, loading } = useBranch()
  const templatePending = isAssignedStorefrontTemplatePending(
    parent.vendor?.settings,
    branchCode,
    loading,
  )
  const templateId = useMemo(() => {
    const assigned = resolveAssignedStorefrontTemplateId(parent.vendor?.settings, branches, branchCode, {
      branchesLoading: loading,
    })
    if (assigned) return assigned
    return soleDisplayFieldsTemplateId(parent.vendor?.settings)
  }, [parent.vendor?.settings, branches, branchCode, loading])
  const displayFields = useMemo(() => {
    const resolved = resolveTemplateDisplayFieldsFromSettings(parent.vendor?.settings, templateId)
    if (!templatePending) return resolved
    // Keep badges hidden until the unit is known, but keep the sign-in rule.
    // Otherwise a guest can open checkout before branches finish loading.
    return {
      product: { ...PENDING_DISPLAY_FIELDS.product, [SIGN_IN_MANDATORY_FIELD]: resolved.product[SIGN_IN_MANDATORY_FIELD] },
      service: { ...PENDING_DISPLAY_FIELDS.service, [SIGN_IN_MANDATORY_FIELD]: resolved.service[SIGN_IN_MANDATORY_FIELD] },
    }
  }, [parent.vendor?.settings, templateId, templatePending])
  const value = useMemo(
    () => ({ ...parent, displayFields }),
    [parent, displayFields],
  )
  return <VendorContext.Provider value={value}>{children}</VendorContext.Provider>
}
