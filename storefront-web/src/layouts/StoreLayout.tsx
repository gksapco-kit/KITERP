import { Outlet, Link, NavLink, useNavigate, useLocation, useParams, useSearchParams, Navigate } from 'react-router-dom'
import { cn, imgUrl } from '@/lib/utils'
import {
  Store, AlertTriangle, Loader2,
  Phone, Mail, Clock,
  ArrowUp, Search, User, ChevronDown, Package, LogOut, ShoppingCart, MapPin, Home,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCart, useCustomerLogout, useCustomerMe } from '@/hooks/useStore'
import { UnifiedNav, AnnouncementBar } from '@/kit/header/UnifiedNav'
import { useAuthStore } from '@/stores/authStore'
import { useIsCustomerLoggedIn } from '@/hooks/useAuthHydrated'
import { countCartItems } from '@/stores/cartStore'
import { VendorProvider, useVendor } from '@/contexts/VendorContext'
import { StorefrontDisplayFieldsBridge } from '@/contexts/StorefrontDisplayFieldsBridge'
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext'
import { BuilderSiteProvider, useBuilderSite } from '@/contexts/BuilderSiteContext'
import AnalyticsInjector from '@/components/builder/AnalyticsInjector'
import { useAssignedStorefrontTemplateId, useStoreSpecificAssignedTemplateId } from '@/hooks/useAssignedStorefrontTemplateId'
import { hasRememberedBuilderShell, shouldHideStoreLayoutChrome, siteHasNavShell } from '@/lib/storefrontLayoutChrome'
import { BuilderSiteShellChrome } from '@/components/builder/BuilderSiteShellChrome'
import { LayoutOwnsShellProvider } from '@/contexts/LayoutOwnsShellContext'
import { useStorefrontHeaderNav } from '@/hooks/useStorefrontHeaderNav'
import { useState, useRef, useEffect } from 'react'
import CrmChatWidget from '@/components/CrmChatWidget'
import { CustomerNotificationsBell } from '@/components/CustomerNotificationsBell'
import { useJourneyBeacon } from '@/hooks/useJourneyBeacon'
import { BranchProvider, useBranch } from '@/contexts/BranchContext'
import { useEffectiveVendor } from '@/hooks/useEffectiveVendor'
import { isCustomerStoreOpen } from '@/lib/customerStoreAccess'
import { notifyDraftPreviewParentRoute, notifyDraftPreviewHome, rememberDraftEmbedPreviewToken, recallDraftEmbedPreviewToken, storefrontPathToDraftEmbedRoute } from '@/lib/draftEmbedPreview'
import { buildDraftCatalogEmbedStorePath, isDraftCatalogEmbedPath } from '@/lib/draftCatalogEmbed'
import { StoreBranchPicker } from '@/components/store/StoreBranchPicker'
import StorefrontBuAuthSync from '@/components/store/StorefrontBuAuthSync'
import { SocialLinksIconRow } from '@/components/store/SocialLinksIconRow'
import {
  buildFooterContactLinks,
  collectBusinessContactAddresses,
  collectBusinessContactEmails,
  collectBusinessContactPhones,
} from '@/lib/businessContact'
import StoreRouteSeo from '@/components/seo/StoreRouteSeo'
import { isVendorSubpath, storefrontPath } from '@/lib/storefrontPaths'
import { normalizeCatalogOffering } from '@/lib/catalogNavCapabilities'

function catalogOfferingFlags(vendor: { offering_type?: string | null } | null | undefined) {
  const offering = normalizeCatalogOffering(vendor?.offering_type)
  return {
    showProducts: offering === 'products' || offering === 'both',
    showServices: offering === 'services' || offering === 'both',
  }
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function SearchForm({ onSearch, searchQuery, setSearchQuery, accentColor, dark = false, placeholder = 'Search products…' }: {
  onSearch: (e: React.FormEvent) => void
  searchQuery: string
  setSearchQuery: (v: string) => void
  accentColor: string
  dark?: boolean
  placeholder?: string
}) {
  return (
    <form onSubmit={onSearch} className="flex w-full">
      <div className="flex w-full rounded-lg overflow-hidden shadow-sm ring-1 ring-black/10">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={placeholder}
          className={cn(
            'flex-1 px-4 py-2.5 text-sm focus:outline-none',
            dark ? 'bg-white/15 text-white placeholder-white/60 focus:bg-white/20' : 'bg-white text-gray-900 placeholder-gray-400'
          )}
        />
        <button type="submit" className="px-4 flex items-center justify-center transition-opacity hover:opacity-90 shrink-0" style={{ backgroundColor: accentColor }}>
          <Search className="w-4 h-4 text-white" />
        </button>
      </div>
    </form>
  )
}

function AccountDropdown({ isAuthenticated, customer, storePath, logout, accountOpen, setAccountOpen, accountRef, dark = false }: {
  isAuthenticated: boolean
  customer: any
  storePath: (p: string) => string
  logout: () => void
  accountOpen: boolean
  setAccountOpen: (v: boolean) => void
  accountRef: React.RefObject<HTMLDivElement>
  dark?: boolean
}) {
  const textClass = dark ? 'text-white' : 'text-gray-700'
  const subTextClass = dark ? 'text-white/70' : 'text-gray-500'
  const hoverClass = dark ? 'hover:bg-white/10' : 'hover:bg-gray-50'
  return (
    <div ref={accountRef} className="relative">
      <button onClick={() => setAccountOpen(!accountOpen)}
        className={cn('flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-sm font-medium', hoverClass, textClass)}>
        <User className="w-4 h-4" />
        <span className="hidden sm:inline">{isAuthenticated ? customer?.full_name?.split(' ')[0] || 'Account' : 'Sign In'}</span>
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>
      {accountOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-xl shadow-2xl border border-gray-100 z-50 py-1.5 overflow-hidden max-h-[90vh] overflow-y-auto">
          {isAuthenticated ? (
            <>
              <div className="px-4 py-3 bg-gray-50 border-b">
                <p className="font-semibold text-gray-900 text-sm">{customer?.full_name}</p>
                <p className="text-xs text-gray-500 truncate">{customer?.email}</p>
              </div>
              <Link to={storePath('/account')} onClick={() => setAccountOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
                <User className="w-4 h-4 text-gray-400" /> My Account
              </Link>
              <Link to={storePath('/account/orders')} onClick={() => setAccountOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
                <Package className="w-4 h-4 text-gray-400" /> My Orders
              </Link>
              <div className="border-t my-1" />
              <button onClick={() => { logout(); setAccountOpen(false) }}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 w-full text-left">
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </>
          ) : (
            <div className="px-4 py-3">
              <Link to={storePath('/login')} onClick={() => setAccountOpen(false)}>
                <Button className="w-full" size="sm">Sign In</Button>
              </Link>
              <p className="text-xs text-gray-500 mt-2 text-center">
                New customer?{' '}
                <Link to={storePath('/register')} onClick={() => setAccountOpen(false)}
                  className="text-blue-600 hover:underline font-medium">Register</Link>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function CartButton({ itemCount, to, dark = false }: { itemCount: number; to: string; dark?: boolean }) {
  const textClass = dark ? 'text-white' : 'text-gray-700'
  return (
    <Link to={to} className={cn('relative flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-colors hover:bg-black/5 text-sm font-medium', dark && 'hover:bg-white/10', textClass)}>
      <div className="relative">
        <ShoppingCart className="w-5 h-5" />
        {itemCount > 0 && (
          <span className="absolute -top-2 -right-2 text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 bg-red-500 shadow-sm">
            {itemCount}
          </span>
        )}
      </div>
      <span className="hidden sm:inline">Cart</span>
    </Link>
  )
}

function MobileMenu({ menuOpen, navLinks, storePath, isAuthenticated, logout, setMenuOpen }: {
  menuOpen: boolean
  navLinks: { to: string; label: string; end?: boolean }[]
  storePath: (p: string) => string
  isAuthenticated: boolean
  logout: () => void
  setMenuOpen: (v: boolean) => void
}) {
  if (!menuOpen) return null
  return (
    <div className="md:hidden bg-white border-b shadow-xl z-40 animate-in slide-in-from-top-2 duration-200">
      <div className="px-4 py-3 space-y-0.5">
        {navLinks.map((link) => (
          <Link key={link.to} to={link.to} onClick={() => setMenuOpen(false)}
            className="flex items-center py-2.5 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg">
            {link.label}
          </Link>
        ))}
        <div className="border-t my-2" />
        {isAuthenticated ? (
          <>
            <Link to={storePath('/account')} onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-2.5 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg">
              <User className="w-4 h-4 text-gray-400" /> My Account
            </Link>
            <Link to={storePath('/account/orders')} onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-2.5 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg">
              <Package className="w-4 h-4 text-gray-400" /> My Orders
            </Link>
            <button onClick={() => { logout(); setMenuOpen(false) }}
              className="flex items-center gap-2 w-full text-left py-2.5 px-3 text-sm text-red-600 hover:bg-red-50 rounded-lg">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </>
        ) : (
          <>
            <Link to={storePath('/login')} onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-2.5 px-3 text-sm font-semibold text-blue-600 hover:bg-blue-50 rounded-lg">
              Sign In
            </Link>
            <Link to={storePath('/register')} onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-2.5 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg">
              Create Account
            </Link>
          </>
        )}
      </div>
    </div>
  )
}

// ── Footer variants ───────────────────────────────────────────────────────────

function footerSurface(theme: ReturnType<typeof useTheme>) {
  const isLight = theme.template !== 'dark'
  return {
    isLight,
    style: { backgroundColor: isLight ? theme.colors.background : theme.colors.secondary },
    rootClass: isLight ? 'text-gray-700 border-t border-gray-200' : 'text-gray-300',
    titleClass: isLight ? 'text-gray-900' : 'text-white',
    linkClass: isLight ? 'hover:text-gray-900 transition-colors' : 'hover:text-white transition-colors',
    mutedClass: isLight ? 'text-gray-600' : 'text-gray-300',
    borderClass: isLight ? 'border-gray-200' : 'border-white/10',
    iconClass: isLight ? 'text-gray-400' : 'text-white/60',
    socialClass: isLight
      ? 'p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors text-gray-600'
      : 'p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors',
    backToTopClass: isLight
      ? 'bg-gray-50 hover:bg-gray-100 border-b border-gray-200 text-gray-700'
      : 'bg-white/5 hover:bg-white/10 border-b border-white/10',
    brandLinkStyle: { color: theme.colors.primary },
  }
}

function FooterContactLines({
  vendor,
  surface,
  compact = false,
}: {
  vendor: ReturnType<typeof useVendor>['vendor']
  surface: ReturnType<typeof footerSurface>
  compact?: boolean
}) {
  const phones = collectBusinessContactPhones(undefined, vendor)
  const emails = collectBusinessContactEmails(undefined, vendor)
  const addresses = collectBusinessContactAddresses(undefined, vendor)

  if (phones.length === 0 && emails.length === 0 && addresses.length === 0) return null

  return (
    <div className={cn('space-y-2.5 text-sm', compact && 'text-sm')}>
      {phones.map((phone) => (
        <p key={phone} className="flex items-center gap-2">
          <Phone className="w-3.5 h-3.5 shrink-0" />
          <a href={`tel:${phone.replace(/\s+/g, '')}`} className={surface.linkClass}>{phone}</a>
        </p>
      ))}
      {emails.map((email) => (
        <p key={email} className="flex items-center gap-2">
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <a href={`mailto:${email}`} className={surface.linkClass}>{email}</a>
        </p>
      ))}
      {addresses.map((address) => (
        <p key={address} className="flex items-start gap-2">
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{address}</span>
        </p>
      ))}
    </div>
  )
}

function FooterSimple({ vendor, storePath, theme }: { vendor: any; storePath: (p: string) => string; theme: ReturnType<typeof useTheme> }) {
  const surface = footerSurface(theme)
  const { showProducts, showServices } = catalogOfferingFlags(vendor)
  return (
    <footer style={surface.style} className={cn('mt-auto', surface.rootClass)}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-3">
          {vendor?.logo_url ? (
            <img src={imgUrl(vendor.logo_url)} alt={vendor.display_name} className="h-10 w-auto max-w-[160px] object-contain" />
          ) : (
            <Store className={cn('w-5 h-5', surface.iconClass)} />
          )}
          <span className={cn('font-semibold', surface.titleClass)}>{vendor?.display_name}</span>
        </div>
        <div className={cn('flex items-center gap-4 text-xs', surface.mutedClass)}>
          {showProducts && <Link to={storePath('/products')} className={surface.linkClass}>Products</Link>}
          {showServices && <Link to={storePath('/services')} className={surface.linkClass}>Services</Link>}
          <Link to={storePath('/rentals')} className={surface.linkClass}>Rentals</Link>
          <Link to={storePath('/contact')} className={surface.linkClass}>Contact</Link>
          <Link to={storePath('/policies')} className={surface.linkClass}>Policies</Link>
          <Link to={storePath('/account')} className={surface.linkClass}>Account</Link>
        </div>
        <p className={cn('text-xs', surface.mutedClass)}>&copy; {new Date().getFullYear()} {vendor?.display_name}</p>
      </div>
    </footer>
  )
}

function FooterStandard({ vendor, storePath, theme }: { vendor: any; storePath: (p: string) => string; theme: ReturnType<typeof useTheme> }) {
  const surface = footerSurface(theme)
  const { showProducts, showServices } = catalogOfferingFlags(vendor)
  return (
    <footer style={surface.style} className={cn('mt-auto', surface.rootClass)}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 py-10">
          <div>
            <div className="flex items-center gap-2 mb-3">
              {vendor?.logo_url ? (
                <img src={imgUrl(vendor.logo_url)} alt={vendor.display_name} className="h-11 w-auto max-w-[180px] object-contain" />
              ) : (
                <Store className={cn('w-6 h-6', surface.iconClass)} />
              )}
              <span className={cn('font-bold text-base', surface.titleClass)}>{vendor?.display_name}</span>
            </div>
            {vendor?.description && <p className={cn('text-sm leading-relaxed line-clamp-3', surface.mutedClass)}>{vendor.description}</p>}
            {vendor?.social_links && (
              <SocialLinksIconRow
                links={vendor.social_links}
                settings={vendor.settings}
                linkClassName={surface.socialClass}
                className="mt-4"
              />
            )}
          </div>
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>Shop</h4>
            <div className="space-y-2.5 text-sm">
              {showProducts && <Link to={storePath('/products')} className={cn('block', surface.linkClass)}>All Products</Link>}
              {showServices && <Link to={storePath('/services')} className={cn('block', surface.linkClass)}>All Services</Link>}
              <Link to={storePath('/rentals')} className={cn('block', surface.linkClass)}>Rentals</Link>
              <Link to={storePath('/contact')} className={cn('block', surface.linkClass)}>Contact Us</Link>
              <Link to={storePath('/policies')} className={cn('block', surface.linkClass)}>Store Policies</Link>
            </div>
          </div>
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>
              <Link to={storePath('/contact')} className={surface.linkClass}>Contact</Link>
            </h4>
            <FooterContactLines vendor={vendor} surface={surface} />
          </div>
        </div>
        <div className={cn('border-t py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs', surface.borderClass, surface.mutedClass)}>
          <p>&copy; {new Date().getFullYear()} {vendor?.display_name}. All rights reserved.</p>
          <p>Powered by <Link to="/" className="hover:underline font-medium" style={surface.brandLinkStyle}>KIT ERP</Link></p>
        </div>
      </div>
    </footer>
  )
}

function FooterFull({ vendor, storePath, theme }: { vendor: any; storePath: (p: string) => string; theme: ReturnType<typeof useTheme> }) {
  const surface = footerSurface(theme)
  const { showProducts, showServices } = catalogOfferingFlags(vendor)
  return (
    <footer style={surface.style} className={cn('mt-auto', surface.rootClass)}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className={cn('w-full flex items-center justify-center gap-2 transition-colors py-3 text-sm', surface.backToTopClass)}>
          <ArrowUp className="w-4 h-4" /> Back to top
        </button>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-10">
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>Get to Know Us</h4>
            <div className="space-y-2.5 text-sm">
              <Link to={storePath('/')} className={cn('block', surface.linkClass)}>About {vendor?.display_name}</Link>
              {showProducts && <Link to={storePath('/products')} className={cn('block', surface.linkClass)}>All Products</Link>}
              {showServices && <Link to={storePath('/services')} className={cn('block', surface.linkClass)}>All Services</Link>}
              <Link to={storePath('/rentals')} className={cn('block', surface.linkClass)}>Rentals</Link>
              <Link to={storePath('/contact')} className={cn('block', surface.linkClass)}>Contact Us</Link>
              <Link to={storePath('/policies')} className={cn('block', surface.linkClass)}>Store Policies</Link>
            </div>
          </div>
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>Your Account</h4>
            <div className="space-y-2.5 text-sm">
              <Link to={storePath('/account')} className={cn('block', surface.linkClass)}>My Profile</Link>
              <Link to={storePath('/account/orders')} className={cn('block', surface.linkClass)}>Your Orders</Link>
              <Link to={storePath('/account/bookings')} className={cn('block', surface.linkClass)}>My Bookings</Link>
              <Link to={storePath('/account/rentals')} className={cn('block', surface.linkClass)}>My Rentals</Link>
              <Link to={storePath('/cart')} className={cn('block', surface.linkClass)}>Cart</Link>
            </div>
          </div>
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>
              <Link to={storePath('/contact')} className={surface.linkClass}>Contact Us</Link>
            </h4>
            <FooterContactLines vendor={vendor} surface={surface} />
            {vendor?.gstin && <p className={cn('mt-2 text-xs', surface.mutedClass)}>GSTIN: {vendor.gstin}</p>}
          </div>
          <div>
            <h4 className={cn('font-semibold text-sm mb-4', surface.titleClass)}>Business Hours</h4>
            <div className="space-y-1 text-xs">
              {vendor?.business_hours && Object.keys(vendor.business_hours).length > 0 ? (
                Object.entries(vendor.business_hours).map(([day, hours]) => (
                  <div key={day} className="flex justify-between">
                    <span className="capitalize">{day}</span>
                    <span>{(hours as any)?.closed ? 'Closed' : `${(hours as any)?.open || '?'} – ${(hours as any)?.close || '?'}`}</span>
                  </div>
                ))
              ) : (
                <p className={cn('flex items-center gap-1.5', surface.mutedClass)}><Clock className="w-3.5 h-3.5" />Contact us for hours</p>
              )}
            </div>
            {vendor?.social_links && Object.keys(vendor.social_links).length > 0 && (
              <div className="mt-5">
                <h4 className={cn('font-semibold text-sm mb-2.5', surface.titleClass)}>Follow Us</h4>
                <SocialLinksIconRow
                  links={vendor.social_links}
                  settings={vendor.settings}
                  linkClassName={surface.socialClass}
                />
              </div>
            )}
          </div>
        </div>
        <div className={cn('border-t py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs', surface.borderClass, surface.mutedClass)}>
          <p>&copy; {new Date().getFullYear()} {vendor?.display_name}. All rights reserved.</p>
          <p>Powered by <Link to="/" className="hover:underline font-medium" style={surface.brandLinkStyle}>KIT ERP</Link></p>
        </div>
      </div>
    </footer>
  )
}

// ── Draft catalog embed chrome ────────────────────────────────────────────────

function DraftEmbedHomeBar({
  homePath,
}: {
  homePath: string
}) {
  const inPreviewIframe = typeof window !== 'undefined' && window.parent !== window

  return (
    <div className="sticky top-0 z-50 flex shrink-0 items-center gap-2 border-b border-gray-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur-sm">
      <Link
        to={homePath}
        onClick={(e) => {
          if (inPreviewIframe) {
            e.preventDefault()
            notifyDraftPreviewHome()
          }
        }}
        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-gray-800 hover:bg-gray-100 transition-colors"
      >
        <Home className="h-4 w-4" aria-hidden />
        Home
      </Link>
    </div>
  )
}

// ── Main StoreContent ─────────────────────────────────────────────────────────

function StoreContent() {
  const { pathname } = useLocation()
  const { vendorSlug: paramSlug } = useParams<{ vendorSlug: string }>()
  const [searchParams] = useSearchParams()
  const draftCatalogEmbed = searchParams.get('draft_embed') === '1'

  useEffect(() => {
    if (draftCatalogEmbed && searchParams.get('preview_token')?.trim()) {
      rememberDraftEmbedPreviewToken(searchParams.get('preview_token')!.trim())
    }
  }, [draftCatalogEmbed, searchParams])

  // Reset scroll to the top whenever the route (page) changes so newly opened
  // pages (products, product/service detail, account/addresses, etc.) start at
  // the top instead of inheriting the previous page's scroll position.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }
  }, [pathname])
  const { builderSite } = useBuilderSite()
  const { isLoading, error, errorKind, vendorSlug: ctxSlug, isCustomDomain } = useVendor()
  const vendorSlug = (paramSlug || ctxSlug || '').trim()
  const knownBuilderShell = hasRememberedBuilderShell(vendorSlug)
  const vendor = useEffectiveVendor()
  const { storePath } = useBranch()
  const assignedTemplateId = useAssignedStorefrontTemplateId()
  const storeSpecificTemplateId = useStoreSpecificAssignedTemplateId()
  const { customer } = useAuthStore()
  const { isLoggedIn } = useIsCustomerLoggedIn()
  const { data: liveCart } = useCart()
  const cartCount = countCartItems(liveCart)
  const logout = useCustomerLogout()
  const navigate = useNavigate()
  const theme = useTheme()

  // Live chat widget is opt-out: shown unless the vendor turned it off in My Kit → Inbox.
  const liveChatEnabled =
    (vendor?.settings as Record<string, unknown> | undefined)?.live_chat_enabled !== false

  // GA4 / Meta Pixel / custom tags — mount once for all store routes (builder,
  // catalog templates, product pages). Page-level injectors are idempotent.
  const analyticsNode = builderSite ? <AnalyticsInjector site={builderSite} /> : null

  const legacyDraftCatalogRedirect = (() => {
    if (isDraftCatalogEmbedPath(pathname)) return null
    if (searchParams.get('draft_embed') !== '1') return null
    const token = searchParams.get('preview_token')?.trim() || recallDraftEmbedPreviewToken()
    if (!token || !vendorSlug) return null
    const route = storefrontPathToDraftEmbedRoute(pathname, vendorSlug) || 'products'
    const next = new URLSearchParams()
    const branch = searchParams.get('branch')
    if (branch) next.set('branch', branch)
    searchParams.forEach((value, key) => {
      if (key !== 'draft_embed' && key !== 'preview_token' && key !== 'branch') next.set(key, value)
    })
    const qs = next.toString()
    const dest = buildDraftCatalogEmbedStorePath(vendorSlug, token, route)
    return `${dest}${qs ? `?${qs}` : ''}`
  })()

  useEffect(() => {
    if (!draftCatalogEmbed || !vendorSlug) return
    const route = storefrontPathToDraftEmbedRoute(pathname, vendorSlug)
    if (route) notifyDraftPreviewParentRoute(route)
  }, [draftCatalogEmbed, pathname, vendorSlug])

  useCustomerMe()
  useJourneyBeacon(vendor?.id, customer?.id)
  const { links: headerNavLinks, cta: headerCta } = useStorefrontHeaderNav()

  const pathOpts = { omitSlug: Boolean(isCustomDomain) }
  const isHrAuthPage =
    !!vendorSlug &&
    (isVendorSubpath(pathname, vendorSlug, '/hr/login', pathOpts) ||
      isVendorSubpath(pathname, vendorSlug, '/hr/change-password', pathOpts))

  // Employee HR / ESS lives under /:slug/hr — resolve vendor via X-Vendor-Slug on the API.
  // Do not block on public catalog so /hr/login still opens when the business front vendor is missing or pending.
  const isEmployeeHrArea =
    !!vendorSlug &&
    (isHrAuthPage || isVendorSubpath(pathname, vendorSlug, '/hr', pathOpts))

  if (legacyDraftCatalogRedirect) {
    return <Navigate to={legacyDraftCatalogRedirect} replace />
  }

  // Sign-in pages must render even while catalog vendor fetch is in flight (or failed).
  if (isLoading && !isHrAuthPage) {
    const infocomxBoot =
      pathname === '/infocomx-technologies' || pathname.startsWith('/infocomx-technologies/')
    if (infocomxBoot) {
      return <div className="min-h-screen bg-white" aria-hidden="true" />
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-blue-600 mx-auto" />
          <p className="mt-3 text-sm text-gray-500">Loading store...</p>
        </div>
      </div>
    )
  }

  if (isLoading && isHrAuthPage) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    )
  }

  if (isEmployeeHrArea && (error || !vendor)) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        {error ? (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950 text-sm px-4 py-2.5 text-center leading-snug">
            Public store preview is unavailable for <span className="font-mono font-semibold">{vendorSlug}</span>.
            Employee sign-in below still uses this slug with the API.
          </div>
        ) : null}
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    )
  }

  const customerStoreClosed =
    !isEmployeeHrArea && !isCustomerStoreOpen(vendor?.settings as Record<string, unknown> | undefined)

  if (customerStoreClosed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md px-4">
          <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Store not available</h1>
          <p className="text-gray-500 mb-6">
            This customer store is turned off. The page cannot be opened until the business publishes it again.
          </p>
          <Link to="/"><Button size="lg">Back to Home</Button></Link>
        </div>
      </div>
    )
  }

  if (error || !vendor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md px-4">
          <AlertTriangle className="w-16 h-16 text-yellow-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {errorKind === 'unavailable' ? 'Store is slow to open' : 'Store Not Found'}
          </h1>
          <p className="text-gray-500 mb-6">
            {error || 'The store you are looking for does not exist or is no longer available.'}
          </p>
          {errorKind === 'unavailable' ? (
            <Button type="button" size="lg" onClick={() => window.location.reload()}>
              Try again
            </Button>
          ) : (
            <Link to="/"><Button size="lg">Back to Home</Button></Link>
          )}
        </div>
      </div>
    )
  }

  const isBuilderPreview =
    !!vendorSlug && isVendorSubpath(pathname, vendorSlug, '/preview', { omitSlug: Boolean(isCustomDomain) })

  const hideStoreChrome = shouldHideStoreLayoutChrome({
    pathname,
    storePath,
    vendorSlug,
    builderSite,
    assignedTemplateId,
    storeSpecificTemplateId,
    isBuilderPreview,
    draftCatalogEmbed,
    knownBuilderShell,
    omitSlug: Boolean(isCustomDomain),
  })

  const headerStyle = theme.header_style || 'classic'
  const stickyHeader = theme.sticky_header !== false
  const showSearch = theme.show_search !== false
  const footerStyle = theme.footer_style || 'standard'
  const count = cartCount

  const kitNavVariant =
    headerStyle === 'transparent' ? 'transparent'
    : headerStyle === 'centered' ? 'centered'
    : 'bordered'

  const kitUser = isLoggedIn && customer
    ? {
        id: customer.id,
        name: customer.full_name ?? customer.email ?? '',
        email: customer.email ?? '',
        avatarUrl: customer.avatar_url ? imgUrl(customer.avatar_url) : undefined,
      }
    : null

  const kitLinks = headerNavLinks

  const logoNode = vendor.logo_url ? (
    <img
      src={imgUrl(vendor.logo_url)}
      alt={vendor.display_name}
      className="h-12 sm:h-14 w-auto max-w-[220px] sm:max-w-[280px] object-contain"
    />
  ) : (
    <span className="font-bold text-lg shrink-0">{vendor.display_name}</span>
  )

  const headerNode = (
    <>
      {theme.custom_announcement && (
        <AnnouncementBar message={theme.custom_announcement} />
      )}
      <UnifiedNav
        logo={logoNode}
        logoHomeTo={storePath('/')}
        storePath={storePath}
        afterLogo={<StoreBranchPicker className="hidden sm:inline-flex" />}
        sheetExtra={<StoreBranchPicker className="w-full max-w-none" compact />}
        links={kitLinks}
        cta={headerCta}
        extraTray={isLoggedIn ? <CustomerNotificationsBell storePath={storePath} /> : undefined}
        showSearch={showSearch}
        showCart
        showAccount
        cartCount={count}
        cartHref={storePath('/cart')}
        user={kitUser}
        variant={kitNavVariant as any}
        sticky={stickyHeader}
        onSearch={(q) => navigate(storePath(`/products?search=${encodeURIComponent(q)}`))}
        onSignOut={logout}
        accountPaths={{
          signIn: storePath('/login'),
          register: storePath('/register'),
          account: storePath('/account'),
          orders: storePath('/account/orders'),
          bookings: storePath('/account/bookings'),
          rentals: storePath('/account/rentals'),
          wishlist: storePath('/account/wishlist'),
          profile: storePath('/account/profile'),
          notifications: storePath('/account/notifications'),
        }}
      />
    </>
  )

  // ── Footer selection ────────────────────────────────────────────────────────
  const footerNode = footerStyle === 'simple'
    ? <FooterSimple vendor={vendor} storePath={storePath} theme={theme} />
    : footerStyle === 'full'
      ? <FooterFull vendor={vendor} storePath={storePath} theme={theme} />
      : <FooterStandard vendor={vendor} storePath={storePath} theme={theme} />

  // HR / ESS portal — render without store nav/footer/cart
  if (isEmployeeHrArea) {
    return (
      <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
        <main className="flex-1 min-h-0 flex flex-col">
          <Outlet />
        </main>
      </div>
    )
  }

  if (hideStoreChrome) {
    const previewToken = searchParams.get('preview_token')?.trim() || recallDraftEmbedPreviewToken()
    const draftEmbedHomePath = vendorSlug && previewToken
      ? `${storefrontPath(vendorSlug, '/', { omitSlug: Boolean(isCustomDomain) })}?preview_token=${encodeURIComponent(previewToken)}`
      : storePath('/')

    const layoutOwnsShell = Boolean(
      vendorSlug
      && siteHasNavShell(builderSite)
      && !isBuilderPreview
      && !draftCatalogEmbed,
    )

    return (
      <LayoutOwnsShellProvider value={layoutOwnsShell}>
        <div className="min-h-screen flex flex-col" style={{ backgroundColor: theme.colors.background, fontFamily: theme.font_body || theme.font }}>
          {analyticsNode}
          {draftCatalogEmbed && (
            <DraftEmbedHomeBar homePath={draftEmbedHomePath} />
          )}
          {layoutOwnsShell && <BuilderSiteShellChrome part="header" />}
          <main className="flex-1">
            <Outlet />
          </main>
          {layoutOwnsShell && <BuilderSiteShellChrome part="footer" />}
          {!isBuilderPreview && !draftCatalogEmbed && vendor?.id && liveChatEnabled && (
            <CrmChatWidget
              vendorId={vendor.id}
              vendorName={vendor.display_name}
              themeColor={theme.colors.primary}
            />
          )}
        </div>
      </LayoutOwnsShellProvider>
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: theme.colors.background, fontFamily: theme.font_body || theme.font }}>
      {analyticsNode}
      {headerNode}

      <main className="flex-1">
        <Outlet />
      </main>

      {footerNode}

      {vendor?.id && liveChatEnabled && (
        <CrmChatWidget
          vendorId={vendor.id}
          vendorName={vendor.display_name}
          themeColor={theme.colors.primary}
        />
      )}
    </div>
  )
}

export default function StoreLayout({ slugOverride }: { slugOverride?: string | null } = {}) {
  return (
    <VendorProvider slugOverride={slugOverride}>
      <BuilderSiteProvider>
        <BranchProvider>
          <StorefrontDisplayFieldsBridge>
            <ThemeProvider>
              <StorefrontBuAuthSync />
              <StoreRouteSeo />
              <StoreContent />
            </ThemeProvider>
          </StorefrontDisplayFieldsBridge>
        </BranchProvider>
      </BuilderSiteProvider>
    </VendorProvider>
  )
}
