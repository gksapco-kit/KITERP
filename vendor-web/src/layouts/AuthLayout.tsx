import { Outlet, Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useAuthHydrated } from '@/hooks/useAuthHydrated'
import { marketingHomeUrl } from '@/lib/appUrls'
import { PageLoading } from '@/components/common/Loading'
import { KitErpBrandMark } from '@/components/KitErpBrandMark'
import { AuthFlowText3d } from '@/components/auth/AuthFlowText3d'
import { useDocumentSeo, vendorAppPageTitle } from '@/lib/documentSeo'

export default function AuthLayout() {
  const hydrated = useAuthHydrated()
  const { isAuthenticated, accessToken } = useAuthStore()
  const location = useLocation()
  const homeHref = marketingHomeUrl()

  // Admin → vendor SSO always uses /auth/handoff?token=… — must run even when a session
  // already exists (e.g. switching to another business). Never redirect away before redeem.
  const isVendorHandoffRoute = location.pathname.replace(/\/+$/, '') === '/auth/handoff'
  const searchParams = new URLSearchParams(location.search)
  /** Platform admin iframe embed — hide marketing chrome so HR loads full-bleed. */
  const isAdminEmbed = searchParams.get('embed') === '1'
  /** Vendor login card width (19.05rem base + 15% ≈ 21.91rem). */
  const narrowLoginColumn = location.pathname.replace(/\/+$/, '') === '/login'
  const authPath = location.pathname.replace(/\/+$/, '') || '/'

  const authTitle =
    authPath === '/login' ? 'Login'
      : authPath === '/forgot-password' ? 'Forgot Password'
        : authPath === '/auth/handoff' ? 'Sign In'
          : authPath === '/register' || authPath === '/signup' ? 'Register'
            : 'KIT ERP'

  useDocumentSeo({
    title: authTitle === 'KIT ERP' ? 'KIT ERP — Vendor Business Dashboard' : vendorAppPageTitle(authTitle),
    description: 'Sign in to manage your KIT ERP business — products, orders, website builder, and operations.',
    noindex: true,
  })

  // Require a real access token so stale `isAuthenticated` from persisted state alone cannot
  // bounce /login ↔ / with ProtectedRoute (blank thrash after localStorage was cleared elsewhere).
  if (!hydrated) return <PageLoading />
  if (isAuthenticated && accessToken && !isVendorHandoffRoute) return <Navigate to="/" replace />

  // Admin HR iframe: no green "Central Application" panel — just the handoff/login content.
  if (isAdminEmbed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:flex-row lg:overflow-hidden">
      <div className="hidden lg:flex lg:h-screen lg:w-1/2 lg:shrink-0 bg-primary flex-col p-12 xl:p-14">
        <a
          href={homeHref}
          className="inline-flex shrink-0 items-center self-start rounded-xl bg-white px-3 py-2 shadow-sm transition-opacity hover:opacity-90"
        >
          <KitErpBrandMark variant="wordmark" tone="light" className="h-8 w-auto" />
        </a>
        <div className="flex flex-1 items-center justify-center auth-flow-hero-panel">
          <div className="mx-auto max-w-md text-center text-white">
            <div className="mx-auto mt-2 inline-flex items-center justify-center rounded-2xl bg-white px-5 py-3 shadow-sm">
              <KitErpBrandMark variant="wordmark" tone="light" className="h-12 w-auto sm:h-14" />
            </div>
            <h1 className="mt-10 text-4xl font-bold tracking-tight sm:text-5xl">
              <AuthFlowText3d text="Central Application" playOnMount lineDelay={0.35} wordStagger={0.09} />
            </h1>
            <p className="mt-4 text-lg font-light leading-relaxed text-white/70">
              <AuthFlowText3d
                text="Manage your business with ease"
                playOnMount
                lineDelay={0.55}
                wordStagger={0.055}
              />
            </p>
          </div>
        </div>
      </div>
      <div className="flex min-h-screen flex-1 flex-col bg-background lg:h-screen lg:min-h-0 lg:overflow-y-auto">
        <header className="shrink-0 border-b border-slate-100 px-4 py-2 sm:px-5 lg:hidden">
          <a
            href={homeHref}
            className="inline-flex items-center gap-2 transition-opacity hover:opacity-80"
          >
            <KitErpBrandMark variant="wordmark" className="h-7 w-auto" />
          </a>
        </header>
        <div className="flex flex-1 items-center justify-center px-4 py-6 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className={narrowLoginColumn ? 'w-full max-w-[min(100%,21.9075rem)]' : 'w-full max-w-md'}>
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
