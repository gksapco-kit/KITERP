import type { PublicBlock, PublicPage, PublicSite } from '@/blocks/registry'
import { getWbCatalogTemplateId } from '@/storefront/catalogTemplateIds'
import { isStoreHomePath } from '@/lib/siteNavPages'
import {
  isDefaultLayoutTemplateId,
  isStorefrontCatalogTemplateId,
  isWebsiteBuilderBlockTemplateId,
  resolveLiveCatalogTemplateId,
} from '@/lib/storefrontTemplateAssignment'
import { relativePathUnderVendor } from '@/lib/storefrontPaths'

const SHELL_ROUTE_PREFIXES = [
  'login',
  'register',
  'forgot-password',
  'products',
  'services',
  'cart',
  'checkout',
  'account',
  'blog',
  'policies',
  'hr',
  'preview',
  'draft-catalog',
  'table',
  'reserve',
  'rentals',
  'order',
  'employee',
]

export function builderSiteHomePage(site: PublicSite | null | undefined) {
  if (!site?.pages?.length) return null
  return site.pages.find(p => p.is_homepage) || site.pages[0]
}

export function builderSiteHomeHasBlocks(site: PublicSite | null | undefined): boolean {
  const home = builderSiteHomePage(site)
  return Boolean(home?.blocks?.length)
}

const SILK_CATALOG_HEADER_FLAGS = new Set(['silk_atelier', 'heritage', 'ambica'])

/**
 * Silk Atelier uses Prashanti-style scroll: main header scrolls away (not sticky).
 * Used to disable generic sticky nav for this template family only.
 */
export function siteUsesSilkAtelierStickyHeader(site: PublicSite | null | undefined): boolean {
  return siteUsesSilkAtelierCatalog(site)
}

/**
 * Boutique collection UI on /products (maroon banner, REFINE row, silk cards).
 * Enabled by style flag, Silk Atelier template, or any silk_atelier_* block on home.
 */
export function siteUsesSilkAtelierCatalog(site: PublicSite | null | undefined): boolean {
  if (!site) return false
  const sc = (site.style_config || {}) as Record<string, unknown>
  const flag = sc.catalog_header
  if (typeof flag === 'string' && SILK_CATALOG_HEADER_FLAGS.has(flag)) return true
  if (sc.applied_template_id === 'silk_atelier') return true
  const home = builderSiteHomePage(site)
  return Boolean(
    home?.blocks?.some(
      (b) =>
        b.visible !== false
        && typeof b.block_type === 'string'
        && (b.block_type === 'silk_atelier_mega_nav' || b.block_type.startsWith('silk_atelier_')),
    ),
  )
}

export function pageHasNavBlock(
  blocks: Array<{ block_type?: string; visible?: boolean }> | null | undefined,
): boolean {
  return Boolean(
    blocks?.some(b => b.block_type === 'nav' && b.visible !== false),
  )
}

/** Header shell blocks (announcement + nav) from the site homepage — shared across catalog preview. */
export function siteShellBlocks(site: PublicSite | null | undefined) {
  const home = builderSiteHomePage(site)
  if (!home?.blocks?.length) return { homePage: home, blocks: [] as NonNullable<typeof home.blocks> }
  const blocks = home.blocks.filter(
    b => b.visible !== false && (b.block_type === 'nav' || b.block_type === 'announcement_bar' || b.block_type === 'silk_atelier_mega_nav'),
  )
  return { homePage: home, blocks }
}

/** True when the site exposes header shell blocks on the homepage (shared across catalog routes). */
export function siteHasNavShell(site: PublicSite | null | undefined): boolean {
  return siteShellBlocks(site).blocks.some(
    (b) =>
      b.block_type === 'nav'
      || b.block_type === 'silk_atelier_mega_nav'
      || b.block_type === 'heritage_mega_nav'
      || b.block_type === 'ambica_mega_nav',
  )
}

/** Homepage mega-menu block for catalog pages (when layout shell is unavailable). */
export function siteMegaNavShellBlock(site: PublicSite | null | undefined): PublicBlock | null {
  const home = builderSiteHomePage(site)
  if (!home?.blocks?.length) return null
  return (
    home.blocks.find(
      (b) =>
        b.visible !== false
        && (
          b.block_type === 'silk_atelier_mega_nav'
          || b.block_type === 'heritage_mega_nav'
          || b.block_type === 'ambica_mega_nav'
        ),
    ) ?? null
  )
}

/** Homepage footer block shared across catalog/shell routes. */
export function siteFooterShellBlock(site: PublicSite | null | undefined): PublicBlock | null {
  const home = builderSiteHomePage(site)
  if (!home?.blocks?.length) return null
  return home.blocks.find(b => b.block_type === 'footer' && b.visible !== false) ?? null
}

/**
 * Builder catch-all pages and the store home render nav via BlockRenderer /
 * withSharedShellBlocks — shell routes (products, services, …) need injected chrome.
 */
export function storePageOwnsBuilderNav(
  pathname: string,
  vendorSlug: string,
  storePath: (p: string) => string,
): boolean {
  if (isStoreHomePath(pathname, storePath)) return true
  return resolveBuilderPageSlug(pathname, vendorSlug) !== null
}

const SHARED_SHELL_BLOCK_TYPES = new Set(['nav', 'announcement_bar', 'silk_atelier_mega_nav', 'footer'])

/** Strip nav / announcement / footer from page content — homepage shell is canonical. */
export function stripSharedShellBlocksFromPage(blocks: PublicBlock[]): PublicBlock[] {
  return blocks.filter(b => !SHARED_SHELL_BLOCK_TYPES.has(b.block_type))
}

/** Homepage cookie consent block shared across catalog/shell routes. */
export function siteCookieConsentShellBlock(site: PublicSite | null | undefined): PublicBlock | null {
  const home = builderSiteHomePage(site)
  if (!home?.blocks?.length) return null
  return home.blocks.find(b => b.block_type === 'cookie_consent' && b.visible !== false) ?? null
}

/**
 * Returns the blocks to render for a page, guaranteeing a consistent site-wide
 * header/footer from the homepage nav shell. Non-home pages never use their own
 * nav/footer clones (even if seeded by AI or legacy templates). Cookie consent
 * on the homepage is appended site-wide on other pages.
 */
export function withSharedShellBlocks(
  site: PublicSite | null | undefined,
  page: Pick<PublicPage, 'id' | 'is_homepage' | 'blocks'> | null | undefined,
): PublicBlock[] {
  const pageBlocks = page?.blocks ?? []
  if (!site || !page || page.is_homepage) return pageBlocks

  const home = builderSiteHomePage(site)
  if (!home || home.id === page.id) return pageBlocks
  const homeBlocks = home.blocks ?? []

  const contentBlocks = stripSharedShellBlocksFromPage(pageBlocks)

  const leading: PublicBlock[] = []
  for (const b of homeBlocks) {
    if (b.visible !== false && (b.block_type === 'announcement_bar' || b.block_type === 'nav' || b.block_type === 'silk_atelier_mega_nav')) {
      leading.push(b)
    }
  }

  const trailing: PublicBlock[] = []
  const footer = homeBlocks.find(b => b.block_type === 'footer' && b.visible !== false)
  if (footer) trailing.push(footer)
  const homeCookie = homeBlocks.find(b => b.block_type === 'cookie_consent' && b.visible !== false)

  const mergedContent = homeCookie
    ? contentBlocks.filter(b => b.block_type !== 'cookie_consent')
    : contentBlocks
  if (homeCookie) trailing.push(homeCookie)

  if (leading.length === 0 && trailing.length === 0) return mergedContent
  return [...leading, ...mergedContent, ...trailing]
}

function isShellRelativePath(rel: string): boolean {
  if (!rel) return true
  return SHELL_ROUTE_PREFIXES.some(
    prefix => rel === prefix || rel.startsWith(`${prefix}/`),
  )
}

const BUILDER_SHELL_KEY = 'builder-shell:'

export function rememberBuilderShell(vendorSlug: string | null | undefined) {
  if (!vendorSlug) return
  try {
    sessionStorage.setItem(`${BUILDER_SHELL_KEY}${vendorSlug}`, '1')
  } catch {
    /* private mode */
  }
}

export function hasRememberedBuilderShell(vendorSlug: string | null | undefined) {
  if (!vendorSlug) return false
  try {
    return sessionStorage.getItem(`${BUILDER_SHELL_KEY}${vendorSlug}`) === '1'
  } catch {
    return false
  }
}

/** Slug for builder catch-all routes (null on home or shell routes). */
export function resolveBuilderPageSlug(
  pathname: string,
  vendorSlug: string,
  opts?: { omitSlug?: boolean },
): string | null {
  const relative = relativePathUnderVendor(pathname, vendorSlug, opts)
  if (relative == null) return null
  const rel = relative.replace(/^\/+/, '')
  if (!rel || isShellRelativePath(rel)) return null
  return rel.replace(/^\/+|\/+$/g, '')
}

export function findBuilderPageBySlug(site: PublicSite, slug: string) {
  const normalized = slug.replace(/^\/+|\/+$/g, '')
  return site.pages?.find(p => p.slug === normalized) ?? null
}

export type StoreChromeHideInput = {
  pathname: string
  storePath: (path: string) => string
  vendorSlug?: string | null
  builderSite: PublicSite | null
  assignedTemplateId: string | null
  storeSpecificTemplateId: string | null
  isBuilderPreview: boolean
  draftCatalogEmbed: boolean
  knownBuilderShell?: boolean
  /** Custom domain hosts omit /{slug} from paths. */
  omitSlug?: boolean
}

/**
 * When true, StoreLayout should not render UnifiedNav / theme footer — the page
 * content (builder nav block, catalog template shell, etc.) owns the chrome.
 */
export function shouldHideStoreLayoutChrome(input: StoreChromeHideInput): boolean {
  if (input.isBuilderPreview || input.draftCatalogEmbed) return true

  // A full reload refetches the builder site. Until it arrives, keep the catalog
  // header hidden for stores we already know are builder sites.
  if (!input.builderSite && input.knownBuilderShell) return true

  // This store is a full InfocomX site. Hide the catalog header and footer
  // on the first paint, before the builder payload arrives.
  if (!input.builderSite && (input.vendorSlug === 'infocomx-technologies' || input.pathname.startsWith('/infocomx-technologies'))) {
    return true
  }

  const pathOpts = { omitSlug: Boolean(input.omitSlug) }
  const isHome = isStoreHomePath(input.pathname, input.storePath)
  const site = input.builderSite
  const wbCatalogTemplateId = getWbCatalogTemplateId(
    site?.style_config as Record<string, unknown> | undefined,
  )
  const resolvedCatalogId = resolveLiveCatalogTemplateId(
    input.storeSpecificTemplateId ?? input.assignedTemplateId,
    wbCatalogTemplateId,
  )

  const usesAssignedLegacyHome = Boolean(
    input.assignedTemplateId && isDefaultLayoutTemplateId(input.assignedTemplateId),
  )
  const usesAssignedBlockTemplate = Boolean(
    input.assignedTemplateId && isWebsiteBuilderBlockTemplateId(input.assignedTemplateId),
  )

  const catalogHomeLayout = Boolean(
    resolvedCatalogId
    && isHome
    && site
    && !builderSiteHomeHasBlocks(site)
    && !usesAssignedLegacyHome
    && !usesAssignedBlockTemplate
    && isStorefrontCatalogTemplateId(resolvedCatalogId),
  )
  if (catalogHomeLayout) return true

  const assignedTemplateShellHome = Boolean(
    input.assignedTemplateId
    && isHome
    && !isDefaultLayoutTemplateId(input.assignedTemplateId),
  )
  if (assignedTemplateShellHome) return true

  if (!site) return false

  if (isHome && builderSiteHomeHasBlocks(site)) return true

  if (isHome && isWebsiteBuilderBlockTemplateId(resolvedCatalogId)) return true

  if (input.vendorSlug) {
    const slug = resolveBuilderPageSlug(input.pathname, input.vendorSlug, pathOpts)
    if (slug) {
      const page = findBuilderPageBySlug(site, slug)
      // The embedded page already contains its own header, so the catalog nav
      // must stay hidden on every builder page, not only pages with a nav block.
      if (page && ((page.blocks?.length ?? 0) > 0 || pageHasNavBlock(page.blocks) || siteHasNavShell(site))) {
        return true
      }
    }
  }

  // Catalog/shell routes (/products, /services, …) must use the same builder nav
  // as builder pages — not the legacy UnifiedNav header.
  if (siteHasNavShell(site) && input.vendorSlug) {
    if (relativePathUnderVendor(input.pathname, input.vendorSlug, pathOpts) != null) {
      return true
    }
  }

  // Silk Atelier product pages always use builder header (maroon bar + white category row).
  if (siteUsesSilkAtelierCatalog(site) && input.vendorSlug) {
    const rel = relativePathUnderVendor(input.pathname, input.vendorSlug, pathOpts)
    if (rel != null && (rel === 'products' || rel.startsWith('products/'))) {
      return true
    }
  }

  return false
}
