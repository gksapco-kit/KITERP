/**
 * BuilderSiteContext — fetches and provides the published wb_* site data
 * for the storefront BlockRenderer.
 *
 * Strategy:
 *  1. After VendorContext resolves the vendor (slug → vendor.id), we derive
 *     the subdomain from the current hostname.
 *  2. We call GET /public/sites/by-subdomain/{subdomain} to get the full
 *     published site + pages + blocks.
 *  3. If the site returns 404 (no published site), `builderSite` is null and
 *     the storefront falls back to the legacy Home.tsx.
 *
 * This is intentionally separate from VendorContext so the vendor data
 * (used everywhere) is never blocked on the builder site fetch.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { publicSitesApi } from '@/api/publicSites'
import { useVendor } from '@/contexts/VendorContext'
import type { PublicPage, PublicSite } from '@/blocks/registry'
import { recallDraftEmbedPreviewToken } from '@/lib/draftEmbedPreview'
import { noteStickyBranch, readStickyBranch } from '@/lib/stickyBranch'
import { rememberBuilderShell } from '@/lib/storefrontLayoutChrome'

interface BuilderSiteContextType {
  builderSite: PublicSite | null
  isLoading: boolean
}

const BuilderSiteContext = createContext<BuilderSiteContextType>({
  builderSite: null,
  isLoading: false,
})

const SITE_CACHE_DB = 'kiterp-builder-site'
const SITE_CACHE_STORE = 'sites'

/** Published InfocomX site. The full by-subdomain payload is several megabytes. */
const INFOCOMX_SLUG = 'infocomx-technologies'
const INFOCOMX_SITE_ID = '7f31d727-f6c4-40fc-93e9-27af39ae0b5f'

function infocomxPageSlug(pathname: string, vendorSlug: string) {
  const parts = pathname.split('/').filter(Boolean)
  const rest = parts[0] === vendorSlug ? parts.slice(1) : parts
  if (!rest.length || rest[0] === 'home') return 'home'
  return rest[0]
}

async function loadInfocomxPage(pathname: string, vendorSlug: string): Promise<PublicSite> {
  const pageSlug = infocomxPageSlug(pathname, vendorSlug)
  const [info, page] = await Promise.all([
    publicSitesApi.getSiteInfo(INFOCOMX_SITE_ID),
    publicSitesApi.getPage(INFOCOMX_SITE_ID, pageSlug),
  ])
  return { ...info, pages: [page as PublicPage] }
}

function siteCacheKey(subdomain: string, branchCode: string | null) {
  return `${subdomain}:${branchCode || ''}`
}

function openSiteCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SITE_CACHE_DB, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(SITE_CACHE_STORE)) {
        request.result.createObjectStore(SITE_CACHE_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function readCachedSite(key: string): Promise<PublicSite | null> {
  try {
    const db = await openSiteCache()
    return await new Promise((resolve, reject) => {
      const request = db.transaction(SITE_CACHE_STORE, 'readonly').objectStore(SITE_CACHE_STORE).get(key)
      request.onsuccess = () => resolve((request.result as PublicSite | undefined) ?? null)
      request.onerror = () => reject(request.error)
    })
  } catch {
    return null
  }
}

async function writeCachedSite(key: string, site: PublicSite) {
  try {
    const db = await openSiteCache()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SITE_CACHE_STORE, 'readwrite')
      tx.objectStore(SITE_CACHE_STORE).put(site, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    /* quota or private mode */
  }
}

export function BuilderSiteProvider({ children }: { children: ReactNode }) {
  const { vendor, vendorSlug } = useVendor()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const urlBranch = searchParams.get('branch')?.trim() || null
  if (urlBranch) noteStickyBranch(urlBranch)
  const branchCode = urlBranch || readStickyBranch()
  const draftEmbed = searchParams.get('draft_embed') === '1'
  const previewToken =
    searchParams.get('preview_token')?.trim() || (draftEmbed ? recallDraftEmbedPreviewToken() : null)
  const [builderSite, setBuilderSite] = useState<PublicSite | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (draftEmbed && previewToken) {
      let cancelled = false
      setIsLoading(true)
      publicSitesApi
        .getPreviewByToken(previewToken)
        .then(site => {
          if (!cancelled) setBuilderSite(site)
        })
        .catch(() => {
          if (!cancelled) setBuilderSite(null)
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false)
        })
      return () => {
        cancelled = true
      }
    }

    if (!vendor && !vendorSlug) {
      setIsLoading(false)
      return
    }

    // Derive subdomain: use the current hostname if it matches *.kiterp.com,
    // otherwise fall back to the vendorSlug (useful for localhost / custom domains).
    const host = window.location.hostname
    const BASE_DOMAIN = import.meta.env.VITE_BASE_DOMAIN || 'kiterp.com'
    let subdomain: string | null = null

    if (host.endsWith(`.${BASE_DOMAIN}`)) {
      subdomain = host.replace(`.${BASE_DOMAIN}`, '').split('.').pop() || null
    }

    // Custom domain or localhost: use vendor catalog slug / subdomain.
    if (!subdomain) {
      subdomain = vendor?.slug || vendorSlug || null
    }

    if (!subdomain) {
      setIsLoading(false)
      return
    }

    let cancelled = false
    const cacheKey = siteCacheKey(subdomain, branchCode)
    const infocomx = subdomain === INFOCOMX_SLUG || vendorSlug === INFOCOMX_SLUG
    setIsLoading(true)
    if (!infocomx) {
      readCachedSite(cacheKey).then(cached => {
        if (cancelled || !cached?.pages?.length) return
        setBuilderSite(cached)
        setIsLoading(false)
        rememberBuilderShell(vendorSlug || subdomain)
      })
    }

    const customHost =
      !host.endsWith(`.${BASE_DOMAIN}`)
      && host !== BASE_DOMAIN
      && host !== `www.${BASE_DOMAIN}`
      && host !== 'localhost'
      && host !== '127.0.0.1'

    const load = infocomx
      ? loadInfocomxPage(pathname, vendorSlug || subdomain).catch(() =>
          publicSitesApi.getBySubdomain(subdomain, branchCode),
        )
      : customHost
        ? publicSitesApi.getByDomain(host, branchCode).then((res) => {
            if (res.site) return res.site
            // Catalog-only vendor: fall back to subdomain published site.
            return publicSitesApi.getBySubdomain(res.subdomain || res.vendor_slug || subdomain!, branchCode)
          })
        : publicSitesApi.getBySubdomain(subdomain, branchCode)

    load
      .then(site => {
        if (!cancelled) {
          setBuilderSite(site)
          if (site?.pages?.length) {
            rememberBuilderShell(vendorSlug || subdomain)
            if (!infocomx) void writeCachedSite(cacheKey, site)
          }
        }
      })
      .catch(async () => {
        if (!branchCode) {
          if (!cancelled) setBuilderSite(null)
          return
        }
        try {
          const fallback = await publicSitesApi.getBySubdomain(subdomain!, null)
          if (!cancelled) setBuilderSite(fallback)
        } catch {
          if (!cancelled) setBuilderSite(null)
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [vendor?.slug, vendorSlug, branchCode, draftEmbed, previewToken, pathname])

  return (
    <BuilderSiteContext.Provider value={{ builderSite, isLoading }}>
      {children}
    </BuilderSiteContext.Provider>
  )
}

export function useBuilderSite() {
  return useContext(BuilderSiteContext)
}

/** Static site payload for the website builder canvas (no network fetch). */
export function BuilderSiteStaticProvider({
  site,
  children,
}: {
  site: PublicSite | null
  children: ReactNode
}) {
  return (
    <BuilderSiteContext.Provider value={{ builderSite: site, isLoading: false }}>
      {children}
    </BuilderSiteContext.Provider>
  )
}

/**
 * Overrides the parent BuilderSiteProvider for `/:slug/preview/:token/...`:
 * loads frozen snapshot JSON instead of the published subdomain payload.
 */
export function BuilderSitePreviewProvider({ children }: { children: ReactNode }) {
  const { previewToken } = useParams<{ previewToken: string }>()
  const [builderSite, setBuilderSite] = useState<PublicSite | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!previewToken) {
      setBuilderSite(null)
      setIsLoading(false)
      return
    }
    let cancelled = false
    setIsLoading(true)
    publicSitesApi
      .getPreviewByToken(previewToken)
      .then(site => {
        if (!cancelled) setBuilderSite(site)
      })
      .catch(() => {
        if (!cancelled) setBuilderSite(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [previewToken])

  return (
    <BuilderSiteContext.Provider value={{ builderSite, isLoading }}>
      {children}
    </BuilderSiteContext.Provider>
  )
}

/** Route shell: inner provider wins over the store-wide BuilderSiteProvider. */
export function BuilderSitePreviewShell() {
  return (
    <BuilderSitePreviewProvider>
      <Outlet />
    </BuilderSitePreviewProvider>
  )
}
