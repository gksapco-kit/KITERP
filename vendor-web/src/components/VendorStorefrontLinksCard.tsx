import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Store, UserCircle, Copy, ExternalLink, Check, Globe, Settings } from 'lucide-react'
import { getCustomerStorefrontBaseUrl } from '@/lib/storefrontPreviewUrl'
import {
  buildCustomerStoreLink,
  resolveStorefrontLinkMode,
  resolveStorefrontTemplateMode,
  storefrontUrlNeedsBranch,
} from '@/lib/liveStorefrontUrl'
import { buildHrEssLoginUrlForUnit, isHrEssLinkVisibleForStore } from '@/lib/hrStorefrontLinks'
import { readHrModuleSettings } from '@/lib/hrModuleSettings'
import { cn } from '@/lib/utils'
import { useVendorStore } from '@/stores/vendorStore'
import { useSidebarAppInstalled } from '@/hooks/useSidebarAppInstalled'

type Props = {
  vendorSlug: string
  /** Optional outlet / business unit (store code) — appended as `?branch=` on links when set */
  outletCode?: string | null
  /** Store id when on a unit detail panel — gates ESS link when HR is per business unit */
  storeId?: string | null
  vendorSettings?: Record<string, unknown> | null
  /** When true, do not render the outlet row (e.g. business unit is shown above this card on Store detail). */
  hideOutletRow?: boolean
  /** Flat layout without outer card chrome (use inside Business Units / store detail). */
  embedded?: boolean
}

type CopyKey = 'store' | 'hr' | 'outlet'

const iconBtnClass =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function LinkActions({
  copyKey,
  copied,
  copyValue,
  openHref,
  onCopy,
  copyLabel,
  openLabel,
}: {
  copyKey: CopyKey
  copied: CopyKey | null
  copyValue: string
  openHref: string
  onCopy: (key: CopyKey, text: string) => void
  copyLabel: string
  openLabel: string
}) {
  const isCopied = copied === copyKey
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => void onCopy(copyKey, copyValue)}
        className={cn(iconBtnClass, isCopied && 'border-emerald-200 text-emerald-700')}
        title={isCopied ? 'Copied' : copyLabel}
        aria-label={copyLabel}
      >
        {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
      <a
        href={openHref}
        target="_blank"
        rel="noopener noreferrer"
        className={iconBtnClass}
        title={openLabel}
        aria-label={openLabel}
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  )
}

function LinkRow({
  href,
  openHref: openHrefProp,
  icon: Icon,
  label,
  hint,
  iconClassName,
  copyKey,
  copied,
  onCopy,
  disabled,
}: {
  /** Text shown in the row and copied to the clipboard. */
  href: string
  /** Address opened by the link and the external-link button. Defaults to `href`. */
  openHref?: string
  icon: typeof Store
  label: string
  hint?: string
  iconClassName?: string
  copyKey: CopyKey
  copied: CopyKey | null
  onCopy: (key: CopyKey, text: string) => void
  /** When true, the address is shown but cannot be opened or copied. */
  disabled?: boolean
}) {
  const openHref = openHrefProp ?? href
  return (
    <div className="flex items-start gap-2 px-2.5 py-2">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
        <Icon className={cn('h-3.5 w-3.5 text-primary', iconClassName)} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 leading-snug">
          <span className="text-sm font-medium text-foreground">{label}</span>
          {hint ? (
            <span className="truncate text-xs text-muted-foreground">{hint}</span>
          ) : null}
        </p>
        {disabled ? (
          <p className="mt-0.5 block truncate font-mono text-xs text-muted-foreground line-through" title={href}>
            {href}
          </p>
        ) : (
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 block truncate font-mono text-xs text-blue-600 underline-offset-2 hover:text-blue-700 hover:underline"
            title={href}
          >
            {href}
          </a>
        )}
      </div>
      {disabled ? null : (
      <LinkActions
        copyKey={copyKey}
        copied={copied}
        copyValue={href}
        openHref={openHref}
        onCopy={onCopy}
        copyLabel={`Copy ${label} link`}
        openLabel={`Open ${label}`}
      />
      )}
    </div>
  )
}

function MetaRow({
  label,
  value,
  displayUrl,
  copyValue: copyValueProp,
  copyKey,
  copied,
  openHref,
  onCopy,
  linksDisabled,
}: {
  label: string
  value: string
  /** Full URL shown under the value (optional). */
  displayUrl?: string
  /** Text copied to clipboard; defaults to display URL or value. */
  copyValue?: string
  copyKey: CopyKey
  copied: CopyKey | null
  openHref: string
  onCopy: (key: CopyKey, text: string) => void
  /** Hide open/copy when the customer store is turned off. */
  linksDisabled?: boolean
}) {
  const copyValue = copyValueProp ?? displayUrl ?? value
  return (
    <div className="flex items-start gap-2 bg-muted/20 px-2.5 py-2">
      <div className="min-w-0 flex-1">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <code className="mt-0.5 block truncate font-mono text-xs font-medium text-foreground" title={value}>
          {value}
        </code>
        {displayUrl && displayUrl !== value ? (
          linksDisabled ? (
            <p className="mt-0.5 block truncate font-mono text-xs text-muted-foreground line-through" title={displayUrl}>
              {displayUrl}
            </p>
          ) : (
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 block truncate font-mono text-xs text-blue-600 underline-offset-2 hover:text-blue-700 hover:underline"
            title={displayUrl}
          >
            {displayUrl}
          </a>
          )
        ) : null}
      </div>
      {linksDisabled ? null : (
      <LinkActions
        copyKey={copyKey}
        copied={copied}
        copyValue={copyValue}
        openHref={openHref}
        onCopy={onCopy}
        copyLabel={`Copy ${label}`}
        openLabel={`Open ${label}`}
      />
      )}
    </div>
  )
}

/**
 * Business front customer URL and employee HR / ESS login for a unit.
 */
export default function VendorStorefrontLinksCard({
  vendorSlug,
  outletCode,
  storeId,
  vendorSettings,
  hideOutletRow,
  embedded,
}: Props) {
  const slug = vendorSlug.trim()
  const [copied, setCopied] = useState<CopyKey | null>(null)
  const vendor = useVendorStore(s => s.vendor)
  const websiteInstalled = useSidebarAppInstalled('website-management')
  const navigate = useNavigate()
  const extDomain = (vendor as any)?.external_domain_name
  const extEnabled = (vendor as any)?.external_domain_enabled

  const storeBase = getCustomerStorefrontBaseUrl(slug)
  const linkMode = resolveStorefrontLinkMode(vendorSettings)
  const templateMode = resolveStorefrontTemplateMode(vendorSettings)
  const outlet = (outletCode ?? '').trim()
  const branchForLink =
    outlet
    || (storefrontUrlNeedsBranch(linkMode, templateMode) ? undefined : null)
  const storeUrl = buildCustomerStoreLink(slug, branchForLink) ?? storeBase
  const showHr =
    !storeId || isHrEssLinkVisibleForStore(storeId, vendorSettings ?? undefined)
  const hrSettings = vendorSettings ?? undefined
  const hrCentral = readHrModuleSettings(hrSettings).hr_scope === 'central'
  const hrUrl = showHr ? buildHrEssLoginUrlForUnit(slug, hrSettings, outletCode) : null

  async function copyText(key: CopyKey, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      /* ignore */
    }
  }

  const storeHint = !websiteInstalled
    ? 'Unavailable while Website Management is uninstalled'
    : outlet
      ? 'Opens this business unit on the customer storefront'
      : linkMode === 'single'
        ? 'Shared link for all units'
        : 'Customer-facing shop'

  const cardBody = (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(11rem,42%)] sm:items-stretch">
      {/* Store links */}
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-background divide-y divide-border">
        <LinkRow
          href={storeUrl}
          openHref={storeBase}
          icon={Store}
          label="Customer store"
          hint={storeHint}
          copyKey="store"
          copied={copied}
          onCopy={copyText}
          disabled={!websiteInstalled}
        />
        {hrUrl ? (
          <LinkRow
            href={hrUrl}
            icon={UserCircle}
            label="HR & employee login"
            hint={hrCentral ? 'Shared ESS portal for all staff' : outletCode ? 'ESS portal for this business unit' : 'ESS portal for staff (vendor-wide)'}
            iconClassName="text-emerald-600"
            copyKey="hr"
            copied={copied}
            onCopy={copyText}
          />
        ) : null}
      </div>

      {/* External Domain */}
      <div className="flex h-full min-h-0 flex-col justify-between gap-2 overflow-hidden rounded-lg border border-border bg-background px-3 py-3">
        <div className="flex items-start gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
            <Globe className={cn('h-3.5 w-3.5', extEnabled ? 'text-primary' : 'text-muted-foreground')} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground">External Domain</p>
            {extEnabled && extDomain ? (
              <p className="mt-0.5 truncate font-mono text-[11px] text-primary" title={extDomain}>{extDomain}</p>
            ) : (
              <p className="mt-0.5 text-[11px] text-muted-foreground">Not configured</p>
            )}
            <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
              Point your own domain to this business front. Manage DNS yourself or let KIT ERP set it up.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new CustomEvent('open-settings-section', { detail: 'external-domain' }))
            navigate('/settings?section=external-domain', { replace: true })
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Settings className="h-3 w-3 shrink-0" />
          {extEnabled && extDomain ? 'Update domain' : 'Configure'}
        </button>
      </div>
    </div>
  )

  if (embedded) {
    return (
      <div className="space-y-1.5">
        {cardBody}
        {outlet && !hideOutletRow ? (
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <MetaRow
              label="Branch"
              value={outlet}
              displayUrl={storeUrl}
              copyValue={outlet}
              copyKey="outlet"
              copied={copied}
              openHref={storeUrl}
              onCopy={copyText}
              linksDisabled={!websiteInstalled}
            />
          </div>
        ) : null}
        <p className="text-xs leading-snug text-muted-foreground">
          Use the slug when your email is linked to more than one vendor account.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-3 mb-2 space-y-2 rounded-lg border border-border bg-card px-3 py-2.5 shadow-sm">
      <p className="text-xs font-medium text-foreground">Public links</p>
      {cardBody}
      {outlet && !hideOutletRow ? (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <MetaRow
            label="Branch"
            value={outlet}
            displayUrl={storeUrl}
            copyValue={outlet}
            copyKey="outlet"
            copied={copied}
            openHref={storeUrl}
            onCopy={copyText}
            linksDisabled={!websiteInstalled}
          />
        </div>
      ) : null}
      <p className="text-xs leading-snug text-muted-foreground">
        Copy or open links in a new tab. Use the slug when your email is linked to more than one vendor account.
      </p>
    </div>
  )
}
