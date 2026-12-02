import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PhoneInput } from '@/components/ui/PhoneInput'
import { useVendorStore } from '@/stores/vendorStore'
import { useAuthStore } from '@/stores/authStore'
import { isPlatformStaff, isSuperuserAdmin } from '@/lib/platformAccess'
import { useUpdateVendor } from '@/hooks/useVendor'
import { adminApi } from '@/api/admin.api'
import { formatPhoneDisplay, normalizePhoneE164 } from '@/lib/phoneE164'
import { toast } from 'sonner'
import { extractApiError } from '@/lib/errorMessages'
import { Save, Eye, EyeOff, Key, Loader2, ExternalLink, Accessibility } from 'lucide-react'

const LANDING_ACCESSIBILITY_KEY = 'landing_accessibility_enabled'

function platformSettingOn(value: string | undefined | null, defaultOn = true): boolean {
  if (value == null || !String(value).trim()) return defaultOn
  const v = String(value).trim().toLowerCase()
  return !['false', '0', 'no', 'off'].includes(v)
}

function formatAddress(vendor: {
  street_address?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
} | null | undefined) {
  if (!vendor) return 'Not set'
  const parts = [vendor.street_address, vendor.city, vendor.state, vendor.postal_code]
    .map((p) => (p || '').trim())
    .filter(Boolean)
  return parts.length ? parts.join(', ') : 'Not set'
}

export default function Settings() {
  const { vendor, setVendor } = useVendorStore()
  const { user } = useAuthStore()
  const updateVendor = useUpdateVendor()
  const isAdmin = isSuperuserAdmin(user)
  if (isPlatformStaff(user) && !isSuperuserAdmin(user)) {
    return <Navigate to="/dashboard" replace />
  }

  const [editingContact, setEditingContact] = useState(false)
  const [savingContact, setSavingContact] = useState(false)
  const [platformContact, setPlatformContact] = useState({
    email: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postal: '',
  })
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactStreet, setContactStreet] = useState('')
  const [contactCity, setContactCity] = useState('')
  const [contactState, setContactState] = useState('')
  const [contactPostal, setContactPostal] = useState('')

  // API Integrations state (admin only)
  const [gstApiKey, setGstApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [savingKey, setSavingKey] = useState(false)
  const [landingAccessibilityOn, setLandingAccessibilityOn] = useState(true)
  const [savingLandingAccessibility, setSavingLandingAccessibility] = useState(false)

  /** Platform admins have no /vendors/me — use platform settings contact instead. */
  const usePlatformContact = isAdmin && !vendor

  const displayContact = usePlatformContact
    ? {
        email: platformContact.email,
        phone: platformContact.phone,
        street_address: platformContact.street,
        city: platformContact.city,
        state: platformContact.state,
        postal_code: platformContact.postal,
      }
    : {
        email: vendor?.primary_email || vendor?.support_email || '',
        phone: vendor?.primary_phone || vendor?.support_phone || '',
        street_address: vendor?.street_address,
        city: vendor?.city,
        state: vendor?.state,
        postal_code: vendor?.postal_code,
      }

  useEffect(() => {
    if (!isAdmin) return
    adminApi
      .getPlatformSettings()
      .then((s) => {
        setGstApiKey(s.gst_api_key || '')
        setPlatformContact({
          email: s.contact_email || '',
          phone: s.contact_phone || '',
          street: s.contact_street_address || '',
          city: s.contact_city || '',
          state: s.contact_state || '',
          postal: s.contact_postal_code || '',
        })
        setLandingAccessibilityOn(platformSettingOn(s[LANDING_ACCESSIBILITY_KEY]))
      })
      .catch(() => {
        /* silently ignore if endpoint not ready */
      })
  }, [isAdmin])

  useEffect(() => {
    if (editingContact) return
    if (usePlatformContact) {
      setContactEmail(platformContact.email)
      setContactPhone(platformContact.phone)
      setContactStreet(platformContact.street)
      setContactCity(platformContact.city)
      setContactState(platformContact.state)
      setContactPostal(platformContact.postal)
      return
    }
    setContactEmail(vendor?.primary_email || vendor?.support_email || '')
    setContactPhone(vendor?.primary_phone || vendor?.support_phone || '')
    setContactStreet(vendor?.street_address ?? '')
    setContactCity(vendor?.city ?? '')
    setContactState(vendor?.state ?? '')
    setContactPostal(vendor?.postal_code ?? '')
  }, [
    usePlatformContact,
    platformContact,
    vendor?.primary_email,
    vendor?.support_email,
    vendor?.primary_phone,
    vendor?.support_phone,
    vendor?.street_address,
    vendor?.city,
    vendor?.state,
    vendor?.postal_code,
    editingContact,
  ])

  const resetContactForm = () => {
    if (usePlatformContact) {
      setContactEmail(platformContact.email)
      setContactPhone(platformContact.phone)
      setContactStreet(platformContact.street)
      setContactCity(platformContact.city)
      setContactState(platformContact.state)
      setContactPostal(platformContact.postal)
    } else {
      setContactEmail(vendor?.primary_email || vendor?.support_email || '')
      setContactPhone(vendor?.primary_phone || vendor?.support_phone || '')
      setContactStreet(vendor?.street_address ?? '')
      setContactCity(vendor?.city ?? '')
      setContactState(vendor?.state ?? '')
      setContactPostal(vendor?.postal_code ?? '')
    }
    setEditingContact(false)
  }

  const handleSaveContact = async () => {
    const email = contactEmail.trim()
    const phone = normalizePhoneE164(contactPhone.trim())
    if (!email) {
      toast.error('Email is required')
      return
    }
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      toast.error('Phone number must have at least 10 digits')
      return
    }

    const street = contactStreet.trim()
    const city = contactCity.trim()
    const state = contactState.trim()
    const postal = contactPostal.trim()

    if (usePlatformContact) {
      setSavingContact(true)
      try {
        await adminApi.updatePlatformSettings({
          contact_email: email,
          contact_phone: phone,
          contact_street_address: street || null,
          contact_city: city || null,
          contact_state: state || null,
          contact_postal_code: postal || null,
        })
        setPlatformContact({ email, phone, street, city, state, postal })
        setEditingContact(false)
        toast.success('Contact information saved')
      } catch (apiErr) {
        toast.error(extractApiError(apiErr, 'Failed to save contact information'))
      } finally {
        setSavingContact(false)
      }
      return
    }

    if (!vendor) {
      toast.error('No store profile is linked to this account')
      return
    }

    try {
      const payload: Parameters<typeof updateVendor.mutateAsync>[0] = {
        primary_email: email,
        primary_phone: phone,
        support_email: email,
        support_phone: phone,
      }
      payload.street_address = street || null
      payload.city = city || null
      payload.state = state || null
      payload.postal_code = postal || null

      const updated = await updateVendor.mutateAsync(payload)
      setVendor(updated)
      setEditingContact(false)
    } catch {
      // useUpdateVendor already toasts the API error
    }
  }

  const handleSaveApiKey = async () => {
    setSavingKey(true)
    try {
      await adminApi.updatePlatformSettings({ gst_api_key: gstApiKey || null })
      toast.success('API key saved successfully')
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Failed to save API key'))
    } finally {
      setSavingKey(false)
    }
  }

  const handleTestApiKey = async () => {
    if (!gstApiKey) return
    setSavingKey(true)
    try {
      // First save, then test via vendor gst-lookup (uses platform key as fallback)
      await adminApi.updatePlatformSettings({ gst_api_key: gstApiKey })
      toast.success('Key saved. Test it by entering a GSTIN when adding a party in vendor-web.')
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Failed to save key for testing'))
    } finally {
      setSavingKey(false)
    }
  }

  const platformAdminLayout = isAdmin && usePlatformContact

  const apiIntegrationsBlock = (
    <div className="space-y-2.5">
      <div>
        <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
          <Key className="h-4 w-4 text-indigo-600" />
          API Integrations
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Platform-wide API keys used across all vendor stores.
        </p>
      </div>
      <div className="rounded-lg border bg-indigo-50/30 p-3 space-y-2">
        <div>
          <p className="text-sm font-semibold text-gray-800">GSTINCheck API Key</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Enables auto-fetch of party name &amp; address when a GSTIN is entered in any vendor store.{' '}
            <a
              href="https://gstincheck.co.in"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline inline-flex items-center gap-0.5"
            >
              Get 20 free lookups
              <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Input
              type={showKey ? 'text' : 'password'}
              value={gstApiKey}
              onChange={e => setGstApiKey(e.target.value)}
              placeholder="Paste GSTINCheck API key here"
              className="pr-10 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowKey(v => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestApiKey}
            disabled={savingKey || !gstApiKey}
            className="whitespace-nowrap"
          >
            {savingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Test & Save'}
          </Button>
          <Button
            size="sm"
            onClick={handleSaveApiKey}
            disabled={savingKey}
            className="whitespace-nowrap"
          >
            {savingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (
              <><Save className="w-3.5 h-3.5 mr-1" />Save</>
            )}
          </Button>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {gstApiKey ? (
            <>
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
              <span className="text-green-700">Key configured — GSTIN lookups active for all vendors</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
              <span className="text-amber-700">No key — only offline PAN &amp; state extraction available</span>
            </>
          )}
        </div>
      </div>
    </div>
  )

  const contactInformationBlock = (
    <div className="space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-gray-900">Contact Information</h2>
          {usePlatformContact && (
            <p className="text-xs text-gray-500 mt-1">
              Platform support contact (saved in admin settings). For a storefront site, also set contact under that
              business in Business Accounts or vendor Settings.
            </p>
          )}
        </div>
        {!editingContact && (
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => setEditingContact(true)}>
            Edit
          </Button>
        )}
      </div>

      {!editingContact ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-gray-500">Email</dt>
          <dd className="font-medium text-right sm:text-left">{displayContact.email || 'Not set'}</dd>
          <dt className="text-gray-500">Phone</dt>
          <dd className="font-medium text-right sm:text-left">
            {displayContact.phone ? formatPhoneDisplay(displayContact.phone) : 'Not set'}
          </dd>
          <dt className="text-gray-500">Address</dt>
          <dd className="font-medium text-right sm:text-left">{formatAddress(displayContact)}</dd>
        </dl>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="contact-email">Email</Label>
              <Input
                id="contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="business@example.com"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-phone">Phone</Label>
              <PhoneInput
                id="contact-phone"
                value={contactPhone}
                onChange={setContactPhone}
                defaultCountryIso="IN"
                autoComplete="tel"
                name="contact-phone"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="contact-street">Street address</Label>
              <Input
                id="contact-street"
                name="contact-line1"
                autoComplete="off"
                value={contactStreet}
                onChange={(e) => setContactStreet(e.target.value)}
                placeholder="Street address"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-city">City</Label>
              <Input
                id="contact-city"
                name="contact-locality"
                autoComplete="off"
                value={contactCity}
                onChange={(e) => setContactCity(e.target.value)}
                placeholder="City"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-state">State</Label>
              <Input
                id="contact-state"
                name="contact-region"
                autoComplete="off"
                value={contactState}
                onChange={(e) => setContactState(e.target.value)}
                placeholder="State"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-postal">Postal code</Label>
              <Input
                id="contact-postal"
                name="contact-code"
                autoComplete="off"
                value={contactPostal}
                onChange={(e) => setContactPostal(e.target.value)}
                placeholder="Postal code"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="cancel" onClick={resetContactForm} disabled={savingContact}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveContact}
              disabled={savingContact || updateVendor.isPending}
              className="flex items-center gap-1.5"
            >
              <Save className="h-4 w-4" />
              {savingContact || updateVendor.isPending ? 'Saving...' : 'Save Contact'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )

  const handleLandingAccessibilityToggle = async () => {
    if (!isAdmin) return
    const next = !landingAccessibilityOn
    setLandingAccessibilityOn(next)
    setSavingLandingAccessibility(true)
    try {
      await adminApi.updatePlatformSettings({
        [LANDING_ACCESSIBILITY_KEY]: next ? 'true' : 'false',
      })
      toast.success(
        next ? 'Accessibility menu will show on landing pages' : 'Accessibility menu hidden on landing pages',
      )
    } catch (apiErr) {
      setLandingAccessibilityOn(!next)
      toast.error(extractApiError(apiErr, 'Failed to update landing accessibility setting'))
    } finally {
      setSavingLandingAccessibility(false)
    }
  }

  const landingPageBlock = (
    <div className="space-y-2.5">
      <div>
        <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
          <Accessibility className="h-4 w-4 text-green-600" />
          Landing page
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Control widgets shown on the public KIT marketing site (home, careers, contact, partners, etc.).
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-gray-50/80 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900">Show accessibility menu</p>
          <p className="text-xs text-gray-500 mt-0.5">Floating icon with text-size, contrast, and other a11y tools.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={landingAccessibilityOn}
          aria-label="Show accessibility menu on landing pages"
          disabled={savingLandingAccessibility}
          onClick={handleLandingAccessibilityToggle}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 disabled:opacity-60 ${
            landingAccessibilityOn ? 'bg-green-600' : 'bg-gray-300'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              landingAccessibilityOn ? 'translate-x-[1.35rem]' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    </div>
  )

  const storeInformationBlock = (
    <div className="space-y-2.5">
      <h2 className="text-base font-semibold text-gray-900">Store Information</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm lg:grid-cols-[auto_1fr_auto_1fr] lg:gap-x-6">
        <dt className="text-gray-500">Business Name</dt>
        <dd className="font-medium text-right sm:text-left">{vendor?.business_name || '—'}</dd>
        <dt className="text-gray-500">Display Name</dt>
        <dd className="font-medium text-right sm:text-left">{vendor?.display_name || '—'}</dd>
        <dt className="text-gray-500">Store URL</dt>
        <dd className="font-medium text-right sm:text-left break-all">
          https://{vendor?.subdomain || ''}.kiterp.com
        </dd>
        <dt className="text-gray-500">Status</dt>
        <dd className="font-medium text-right sm:text-left capitalize">{vendor?.status || '—'}</dd>
      </dl>
    </div>
  )

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Settings</h1>
        <p className="text-sm text-gray-600 mt-0.5">Manage your store settings</p>
      </div>

      <Card>
        <CardContent
          className={
            platformAdminLayout
              ? 'p-4 sm:p-5'
              : 'p-0 divide-y divide-gray-100'
          }
        >
          {platformAdminLayout ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6 items-start">
                {apiIntegrationsBlock}
                {contactInformationBlock}
              </div>
              <div className="border-t border-gray-100 pt-5 grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6 lg:items-start">
                {landingPageBlock}
                {storeInformationBlock}
              </div>
            </div>
          ) : (
            <>
              {isAdmin && <section className="p-4 sm:p-5">{apiIntegrationsBlock}</section>}

              <section className="p-4 sm:p-5">
                <div
                  className={
                    vendor
                      ? 'grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6 items-start'
                      : 'max-w-xl'
                  }
                >
                  {vendor ? storeInformationBlock : null}
                  {contactInformationBlock}
                </div>
              </section>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
