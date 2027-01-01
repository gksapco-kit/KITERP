/**
 * Shared utilities for generating print-ready HTML documents.
 *
 * Core problem this solves:
 * - Images served from the backend require an Authorization header that browser
 *   <img> tags inside a popup window cannot send.
 * - Simply prepending window.location.origin to a relative path is wrong when
 *   the static files live on a different port (backend) and Vite only proxies /api.
 * - Blindly concatenating backendApiBase + path breaks data: URLs and absolute URLs.
 *
 * Solution: fetch each image with the stored auth token, convert to a base64
 * data URL, and embed it directly in the generated HTML so the print window
 * needs zero network requests.
 */
import { resolveApiBaseUrl } from '@/lib/apiBase'
import { getAccessToken } from '@/lib/authTokenStorage'
import { useVendorStore } from '@/stores/vendorStore'
import { stripActiveContent, withNoScriptCsp, writeSafeHtml } from '@/lib/htmlSafety'
import {
  A4_SHEET_HEIGHT_PX,
  A4_SHEET_WIDTH_PX,
  INVOICE_DOC_FOOTER_IMG_CSS,
  invoicePageSheetNormalizeCss,
} from '@/lib/documentPreview'

/** html2pdf raster slice height (A4 @ ~96dpi) — must match export page breaks. */
const PDF_PAGE_SLICE_PX = A4_SHEET_HEIGHT_PX

const PDF_PAGEBREAK_AVOID_SELECTORS = [
  '.inv-doc-pdf-footer-tail',
  '.inv-doc-signature-block',
  '.inv-doc-qr-wrap',
]

const PDF_EXPORT_ROOT_ID = 'kiterp-pdf-export-root'
const PDF_EXPORT_WRAP_ID = 'kiterp-pdf-export-wrap'

/** Default html2canvas scale — balance of speed and readable text on A4. */
export const DEFAULT_PDF_CANVAS_SCALE = 2

type Html2PdfFn = () => unknown

export type PdfExportOpts = {
  margin?: number
  orientation?: 'portrait' | 'landscape'
  imageQuality?: number
  /** html2canvas `scale` (1–4). */
  canvasScale?: number
  imageType?: 'jpeg' | 'png'
  /** Skip lazy import when already preloaded via preloadPdfEngine(). */
  html2pdf?: Html2PdfFn
}

function resolvePdfCanvasScale(explicit?: number): number {
  if (explicit != null && Number.isFinite(explicit)) {
    return Math.min(4, Math.max(1, explicit))
  }
  return DEFAULT_PDF_CANVAS_SCALE
}

export function readPageFontZoom(el: HTMLElement): number {
  const page = el.classList.contains('page') ? el : el.querySelector('.page')
  if (!page) return 1
  const z = parseFloat(getComputedStyle(page as HTMLElement).zoom || '1')
  return Number.isFinite(z) && z > 0 ? z : 1
}

/**
 * PDF export paints inside a hidden iframe. Nodes from that document are not
 * `instanceof HTMLElement` in the parent window, so a parent-window check skips
 * every invoice node and the last signature line is never measured or drawn.
 */
function asHtmlElement(node: Node | EventTarget | null | undefined): HTMLElement | null {
  if (!node || typeof node !== 'object') return null
  const el = node as HTMLElement
  return el.nodeType === 1 ? el : null
}

function removePdfExportNodes(): void {
  document.getElementById(PDF_EXPORT_WRAP_ID)?.remove()
  document.querySelectorAll(`#${PDF_EXPORT_ROOT_ID}`).forEach(el => el.remove())
}

/** Injected into the hidden iframe only — must not land in the main document (global body/.page rules break the app UI). */
const PDF_EXPORT_IFRAME_FIT_CSS = `
html,body{
  width:${A4_SHEET_WIDTH_PX}px!important;min-width:${A4_SHEET_WIDTH_PX}px!important;max-width:${A4_SHEET_WIDTH_PX}px!important;
  margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important;box-sizing:border-box!important;
}
.page{
  width:${A4_SHEET_WIDTH_PX}px!important;min-width:${A4_SHEET_WIDTH_PX}px!important;max-width:${A4_SHEET_WIDTH_PX}px!important;
  margin:0!important;padding:22px 24px 28px 18px!important;transform:none!important;overflow:visible!important;
  box-sizing:border-box!important;border-radius:0!important;box-shadow:none!important;background:#fff!important;border:none!important;
}
.inv-doc-legal-footer{display:block!important;overflow:visible!important;visibility:visible!important}
.inv-doc-signature-block,.inv-doc-pdf-footer-tail,.inv-doc-signatory-name{
  overflow:visible!important;visibility:visible!important;
}
.inv-doc-signature-block{padding-bottom:12px!important}
.inv-doc-signatory-name{display:block!important;line-height:1.35!important;min-height:14px!important}
table{width:100%!important;max-width:100%!important;table-layout:fixed!important}
th,td{white-space:normal!important;overflow-wrap:break-word!important}
.inv-header-row{width:100%!important;max-width:100%!important}
${invoicePageSheetNormalizeCss()}
${INVOICE_DOC_FOOTER_IMG_CSS}
`

async function waitForImagesIn(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>(resolve => {
          img.onload = () => resolve()
          img.onerror = () => resolve()
        })
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode()
        } catch {
          /* a broken image must not block export */
        }
      }
    }),
  )
}

/** One A4 page of content height in CSS px (matches html2pdf slice at scale 1). */
function pdfPageSliceHeightPx(page: HTMLElement): number {
  const z = readPageFontZoom(page)
  return Math.max(320, Math.round(PDF_PAGE_SLICE_PX * z))
}

function footerTailClusterNodes(page: HTMLElement): HTMLElement[] {
  const tails = [...page.querySelectorAll('.inv-doc-pdf-footer-tail')] as HTMLElement[]
  const legal = page.querySelector('.inv-doc-legal-footer') as HTMLElement | null
  const sig = page.querySelector('.inv-doc-signature-block') as HTMLElement | null
  const nodes = [...tails]
  if (sig && !tails.some(t => t.contains(sig))) nodes.push(sig)
  if (legal) nodes.push(legal)
  return nodes
}

function clusterBoxWithinPage(nodes: HTMLElement[], page: HTMLElement): { top: number; height: number } | null {
  if (!nodes.length) return null
  const pageTop = page.getBoundingClientRect().top
  let top = Infinity
  let bottom = 0
  for (const el of nodes) {
    const r = el.getBoundingClientRect()
    const t = r.top - pageTop
    top = Math.min(top, t)
    bottom = Math.max(bottom, t + r.height)
  }
  if (!Number.isFinite(top)) return null
  return { top: Math.max(0, top), height: Math.max(bottom - top, 0) }
}

function insertPdfPageSpacerBefore(anchor: HTMLElement, pad: number): void {
  if (pad <= 0) return
  const prev = anchor.previousElementSibling as HTMLElement | null
  if (prev?.classList.contains('inv-doc-pdf-page-spacer')) {
    const cur = parseFloat(prev.style.height) || 0
    prev.style.setProperty('height', `${cur + pad}px`, 'important')
    return
  }
  const spacer = anchor.ownerDocument.createElement('div')
  spacer.className = 'inv-doc-pdf-page-spacer'
  spacer.setAttribute('aria-hidden', 'true')
  spacer.style.setProperty('height', `${pad}px`, 'important')
  spacer.style.setProperty('width', '100%', 'important')
  spacer.style.setProperty('display', 'block', 'important')
  anchor.parentElement?.insertBefore(spacer, anchor)
}

/**
 * html2pdf slices one tall canvas at fixed A4 heights — insert vertical spacer so
 * signature + legal start on the next page instead of being cut in half.
 */
function guardFooterTailAgainstPdfPageSlice(page: HTMLElement): void {
  const nodes = footerTailClusterNodes(page)
  if (!nodes.length) return

  const slice = pdfPageSliceHeightPx(page)
  const slack = 36
  const anchor =
    (page.querySelector('.inv-doc-pdf-footer-tail') as HTMLElement | null) ||
    (page.querySelector('.inv-doc-signature-block') as HTMLElement | null) ||
    (page.querySelector('.inv-doc-legal-footer') as HTMLElement | null)
  if (!anchor) return

  for (let attempt = 0; attempt < 5; attempt += 1) {
    void page.offsetHeight
    const box = clusterBoxWithinPage(nodes, page)
    if (!box) break

    const pageEnd = (Math.floor(box.top / slice) + 1) * slice
    const spaceLeft = pageEnd - box.top
    if (spaceLeft >= box.height + slack) break

    // A short tail (the legal line) must not open a page by itself.
    const overflow = box.top + box.height - pageEnd
    if (overflow > 0 && overflow <= 100) break

    const pad = Math.max(8, Math.ceil(spaceLeft) + 12)
    insertPdfPageSpacerBefore(anchor, pad)
  }

  for (const el of nodes) {
    if (el.classList.contains('inv-doc-legal-footer')) continue
    el.style.setProperty('break-inside', 'avoid', 'important')
    el.style.setProperty('page-break-inside', 'avoid', 'important')
  }
}

/** Pull a legal-line-only overflow back onto the previous page. */
function keepShortTailOnSamePage(page: HTMLElement): void {
  const slice = pdfPageSliceHeightPx(page)
  const bottom = () => measureContentBottomPx(page)
  const lastSlice = (h: number) => {
    const pages = Math.ceil(h / slice)
    if (pages <= 1) return 0
    return h - (pages - 1) * slice
  }
  if (lastSlice(bottom()) === 0 || lastSlice(bottom()) > 120) return
  page.querySelectorAll('.inv-doc-pdf-page-spacer').forEach(node => node.remove())
  page.style.setProperty('padding-bottom', '4px', 'important')
  const legal = page.querySelector('.inv-doc-legal-footer') as HTMLElement | null
  if (legal) {
    legal.style.setProperty('margin-top', '4px', 'important')
    legal.style.setProperty('padding-top', '4px', 'important')
    legal.style.setProperty('padding-bottom', '0', 'important')
    legal.style.setProperty('break-before', 'avoid', 'important')
    legal.style.setProperty('page-break-before', 'avoid', 'important')
    legal.style.setProperty('break-inside', 'auto', 'important')
    legal.style.setProperty('page-break-inside', 'auto', 'important')
  }
  void page.offsetHeight
  const after = bottom()
  const tail = lastSlice(after)
  if (tail > 0 && tail <= 120) {
    const pages = Math.ceil(after / slice)
    const target = (pages - 1) * slice
    const z = readPageFontZoom(page) * (target / after)
    if (z >= 0.92) page.style.setProperty('zoom', String(z))
  }
}

function nextAnimationFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()))
}

/** Let flex / zoom / footer images settle before the final pdf capture measure. */
async function settlePdfExportLayout(container: HTMLElement): Promise<void> {
  const doc = container.ownerDocument
  if (doc) bakeFooterImagesForCanvas(doc)
  syncPdfExportFrameHeight(container)
  void container.offsetHeight
  await nextAnimationFrame()
  await nextAnimationFrame()
  guardFooterTailAgainstPdfPageSlice(container)
  if (doc) bakeFooterImagesForCanvas(doc)
  guardFooterTailAgainstPdfPageSlice(container)
  syncPdfExportFrameHeight(container)
  void container.offsetHeight
  await nextAnimationFrame()
  guardFooterTailAgainstPdfPageSlice(container)
  keepShortTailOnSamePage(container)
  syncPdfExportFrameHeight(container)
}

function applyPdfSheetLayout(el: HTMLElement): void {
  const w = `${A4_SHEET_WIDTH_PX}px`
  el.style.setProperty('width', w, 'important')
  el.style.setProperty('min-width', w, 'important')
  el.style.setProperty('max-width', w, 'important')
  el.style.setProperty('margin', '0', 'important')
  el.style.setProperty('overflow', 'visible', 'important')
  el.style.setProperty('box-sizing', 'border-box', 'important')
}

function mountPdfExportHtml(html: string): HTMLElement {
  removePdfExportNodes()
  const safeHtml = stripActiveContent(html)
  const exportExtra = `<style id="kiterp-pdf-export-extra">${PDF_EXPORT_IFRAME_FIT_CSS}</style>`
  const docHtml = safeHtml.includes('</head>')
    ? safeHtml.replace('</head>', `${exportExtra}</head>`)
    : `${exportExtra}${safeHtml}`

  const iframe = document.createElement('iframe')
  iframe.id = PDF_EXPORT_WRAP_ID
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.style.cssText = [
    'position:fixed',
    `left:-${A4_SHEET_WIDTH_PX + 320}px`,
    'top:0',
    `width:${A4_SHEET_WIDTH_PX}px`,
    `height:${A4_SHEET_HEIGHT_PX}px`,
    'border:0',
    'opacity:0',
    'pointer-events:none',
    'z-index:-1',
  ].join(';')
  document.body.appendChild(iframe)

  const win = iframe.contentWindow
  if (!win) throw new Error('PDF export frame unavailable')
  writeSafeHtml(win, docHtml)

  const doc = iframe.contentDocument
  if (!doc?.body) throw new Error('PDF export document unavailable')

  const page = doc.querySelector('.page') as HTMLElement | null
  const target = page ?? doc.body
  applyPdfSheetLayout(target)
  doc.documentElement.style.width = `${A4_SHEET_WIDTH_PX}px`
  doc.body.style.width = `${A4_SHEET_WIDTH_PX}px`
  doc.body.style.margin = '0'
  doc.body.style.padding = '0'
  doc.body.style.overflow = 'visible'
  void target.offsetHeight
  syncPdfExportFrameHeight(target)
  return target
}

/** Expand the off-screen export iframe after images load so footer signature/QR are not clipped. */
export function syncPdfExportFrameHeight(target: HTMLElement): void {
  const h = measurePdfCaptureSize(target).height
  const iframe = document.getElementById(PDF_EXPORT_WRAP_ID) as HTMLIFrameElement | null
  if (iframe) iframe.style.height = `${h}px`
  const doc = target.ownerDocument
  if (doc?.documentElement) {
    doc.documentElement.style.minHeight = `${h}px`
    doc.documentElement.style.overflow = 'visible'
  }
  if (doc?.body) {
    doc.body.style.minHeight = `${h}px`
    doc.body.style.overflow = 'visible'
  }
}

/** Deepest painted bottom edge relative to `root` (captures legal line below flex/auto footers). */
function measureContentBottomPx(root: HTMLElement): number {
  const top = root.getBoundingClientRect().top
  let bottom = root.scrollHeight
  const nodes = root.querySelectorAll('*')
  for (let i = 0; i < nodes.length; i += 1) {
    const node = asHtmlElement(nodes[i])
    if (!node) continue
    const rect = node.getBoundingClientRect()
    if (rect.height <= 0 && rect.width <= 0) continue
    bottom = Math.max(bottom, rect.bottom - top)
  }
  // Keep the signatory company name and legal line inside the capture box.
  root.querySelectorAll('.inv-doc-signature-block, .inv-doc-signatory-name, .inv-doc-pdf-footer-tail, .inv-doc-legal-footer').forEach((node) => {
    const el = asHtmlElement(node)
    if (!el) return
    const rect = el.getBoundingClientRect()
    bottom = Math.max(bottom, rect.bottom - top + 16)
  })
  // Do not read body.scrollHeight here. The export iframe body min-height is
  // expanded to the last capture size, and feeding that back grows a blank page.
  return Math.ceil(bottom)
}

function measureContentRightPx(root: HTMLElement): number {
  const left = root.getBoundingClientRect().left
  let right = root.scrollWidth
  const nodes = root.querySelectorAll('*')
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]
    const el = asHtmlElement(node)
    if (!el) continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 && rect.height <= 0) continue
    right = Math.max(right, rect.right - left)
  }
  return Math.ceil(right)
}

function measurePdfCaptureSize(el: HTMLElement, fontZoom = 1): { width: number; height: number } {
  void el.offsetHeight
  const z = fontZoom > 0 ? fontZoom : 1
  const sheetW = A4_SHEET_WIDTH_PX
  const width = Math.ceil(Math.max(
    sheetW * z,
    el.scrollWidth,
    el.offsetWidth,
    measureContentRightPx(el),
    el.getBoundingClientRect().width * z,
  ))
  const contentBottom = measureContentBottomPx(el)
  let height = Math.max(
    320,
    contentBottom,
    el.scrollHeight,
    el.offsetHeight,
    Math.ceil(el.getBoundingClientRect().height),
  ) + 24
  const slice = PDF_PAGE_SLICE_PX * z
  const pages = Math.ceil(height / slice)
  const lastPage = height - (pages - 1) * slice
  // Drop a trailing slice that is only leftover padding, never painted content.
  if (pages > 1 && lastPage > 0 && lastPage < 80 && contentBottom <= (pages - 1) * slice) {
    height = Math.max(contentBottom, (pages - 1) * slice)
  }
  return { width, height }
}

function bakeFooterImagesForCanvas(doc: Document): void {
  doc.querySelectorAll('img.inv-doc-signature, img.inv-doc-qr').forEach((node) => {
    const img = node as HTMLImageElement
    img.style.setProperty('object-fit', 'contain', 'important')
    img.style.setProperty('background', '#ffffff', 'important')
    const nh = img.naturalHeight || 0
    const nw = img.naturalWidth || 0
    if (img.classList.contains('inv-doc-qr')) {
      const inner = parseInt(img.getAttribute('data-qr-inner') || '64', 10) || 64
      const quiet = parseInt(img.getAttribute('data-qr-quiet') || '8', 10) || 8
      if (nh > 0 && nw > 0) {
        const ratio = Math.min(inner / nh, inner / nw, 1)
        const w = Math.max(1, Math.round(nw * ratio))
        const h = Math.max(1, Math.round(nh * ratio))
        img.style.setProperty('width', `${w}px`, 'important')
        img.style.setProperty('height', `${h}px`, 'important')
      }
      img.style.setProperty('max-width', `${inner}px`, 'important')
      img.style.setProperty('max-height', `${inner}px`, 'important')
      img.style.setProperty('min-width', '0', 'important')
      img.style.setProperty('min-height', '0', 'important')
      img.style.setProperty('object-fit', 'contain', 'important')
      img.style.setProperty('object-position', 'center center', 'important')
      const padEl = img.closest('.inv-doc-qr-pad') as HTMLElement | null
      if (padEl) {
        padEl.style.setProperty('padding', `${quiet}px`, 'important')
        padEl.style.setProperty('overflow', 'visible', 'important')
        padEl.style.setProperty('background', '#ffffff', 'important')
        padEl.style.setProperty('box-sizing', 'content-box', 'important')
      }
      const wrap = img.closest('.inv-doc-qr-wrap') as HTMLElement | null
      if (wrap) {
        wrap.style.setProperty('margin-right', '12px', 'important')
        wrap.style.setProperty('padding-right', '4px', 'important')
        wrap.style.setProperty('overflow', 'visible', 'important')
      }
      return
    }
    if (img.classList.contains('inv-doc-signature') && nh > 0 && nw > 0) {
      const maxH = 88
      const maxW = 220
      const ratio = Math.min(maxH / nh, maxW / nw, 1)
      const h = Math.max(1, Math.round(nh * ratio))
      const w = Math.max(1, Math.round(nw * ratio))
      img.style.setProperty('width', `${w}px`, 'important')
      img.style.setProperty('height', `${h}px`, 'important')
    }
  })
}

function pdfCaptureTarget(
  target: HTMLElement,
  canvasScale = DEFAULT_PDF_CANVAS_SCALE,
): {
  target: HTMLElement
  html2canvas: Record<string, unknown>
} {
  const fontZoom = readPageFontZoom(target)
  const { width, height } = measurePdfCaptureSize(target, fontZoom)
  const scale = resolvePdfCanvasScale(canvasScale)
  return {
    target,
    html2canvas: {
      scale,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      letterRendering: true,
      onclone: (clonedDoc: Document) => {
        const page = clonedDoc.querySelector('.page') as HTMLElement | null
        if (page) {
          applyPdfSheetLayout(page)
          page.style.setProperty('padding', '22px 24px 28px 18px', 'important')
          page.style.setProperty('transform', 'none', 'important')
          page.style.setProperty('overflow', 'visible', 'important')
        }
        bakeFooterImagesForCanvas(clonedDoc)
        if (page) {
          guardFooterTailAgainstPdfPageSlice(page)
          keepShortTailOnSamePage(page)
        }
        const captureRoot = page ?? (clonedDoc.body as HTMLElement)
        if (captureRoot) {
          captureRoot.style.setProperty('padding-bottom', '6px', 'important')
          const h = measurePdfCaptureSize(captureRoot).height
          captureRoot.style.setProperty('min-height', `${h}px`, 'important')
        }
      },
    },
  }
}

// ── Backend base URL ──────────────────────────────────────────────────────────

function getBackendBase(): string {
  const apiUrl = (import.meta as unknown as { env: Record<string, string> }).env?.VITE_API_URL
    || 'http://127.0.0.1:8000/api/v1'
  // Strip /api/v1 suffix to get the raw origin
  return apiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '')
}

/**
 * Resolve a logo/signature path to an absolute URL.
 * - data: URLs are returned unchanged
 * - Absolute http(s) URLs are returned unchanged
 * - Paths under `/branding/` are served from the vendor-web app (`public/branding`), not the API host
 * - Other relative paths are prefixed with the backend origin (uploads, etc.)
 */
export function resolveMediaUrl(path: string): string {
  if (!path) return ''
  if (path.startsWith('data:')) return path
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  if (path.startsWith('/') && path.startsWith('/branding/') && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`
  }
  if (path.startsWith('/')) return `${getBackendBase()}${path}`
  return `${getBackendBase()}/${path}`
}

/**
 * Absolute URL an `<img>` can paint in a preview or print frame.
 * Root-relative uploads are pinned to the app origin (Vite / nginx proxy), which is
 * the same address the branding thumbnail already loads successfully.
 */
export function browserDisplayUrl(path: string): string {
  if (!path) return ''
  if (path.startsWith('data:') || path.startsWith('blob:')) return path
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  if (typeof window !== 'undefined') {
    const rel = path.startsWith('/') ? path : `/${path}`
    return `${window.location.origin}${rel}`
  }
  return resolveMediaUrl(path)
}

function mediaFetchCandidates(url: string): string[] {
  const out: string[] = []
  const add = (candidate: string) => {
    if (candidate && !out.includes(candidate)) out.push(candidate)
  }
  // Same-origin first. A direct backend or CDN fetch often fails CORS, while
  // `/uploads` on the app origin is proxied and is what the logo thumbnail uses.
  if (typeof window !== 'undefined' && url.startsWith('/') && !url.startsWith('//')) {
    add(`${window.location.origin}${url}`)
  }
  add(resolveMediaUrl(url))
  return out
}

function responseLooksLikeImage(res: Response): boolean {
  const type = (res.headers.get('content-type') || '').toLowerCase()
  if (!type) return true
  return type.startsWith('image/')
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve((reader.result as string) || '')
    reader.onerror = () => resolve('')
    reader.readAsDataURL(blob)
  })
}

async function fetchResolvedAsDataUrl(resolved: string, headers: HeadersInit): Promise<string> {
  try {
    const res = await fetch(resolved, { headers, redirect: 'follow' })
    if (!res.ok || !responseLooksLikeImage(res)) return ''
    const blob = await res.blob()
    if (!blob.size) return ''
    const dataUrl = await blobToDataUrl(blob)
    return dataUrl.startsWith('data:image/') ? dataUrl : ''
  } catch {
    return ''
  }
}

/** First successful data URL; runs producers in parallel (faster PDF prep in production). */
function firstResolvedDataUrl(producers: Array<() => Promise<string>>): Promise<string> {
  if (!producers.length) return Promise.resolve('')
  return new Promise((resolve) => {
    let pending = producers.length
    let settled = false
    const finish = (value: string) => {
      if (settled) return
      if (value.startsWith('data:image/')) {
        settled = true
        resolve(value)
      }
    }
    for (const run of producers) {
      run()
        .then(finish)
        .catch(() => {})
        .finally(() => {
          pending -= 1
          if (!settled && pending === 0) resolve('')
        })
    }
  })
}

/** ``/uploads/…`` path for the embed API (production settings often store absolute URLs). */
export function normalizeStorageImageUrl(url: string): string {
  const t = url.trim()
  if (!t || t.startsWith('data:') || t.startsWith('blob:')) return t
  try {
    if (t.startsWith('http://') || t.startsWith('https://')) {
      const path = new URL(t).pathname
      if (path.startsWith('/uploads/')) return path
    }
  } catch {
    /* ignore */
  }
  return t.startsWith('/') ? t : `/${t.replace(/^\/+/, '')}`
}

/** Server-side read from S3/disk when CDN redirect breaks canvas embedding (production PDFs). */
async function fetchEmbedDataUrlViaApi(sourceUrl: string, headers: HeadersInit): Promise<string> {
  const trimmed = sourceUrl.trim()
  if (!trimmed || trimmed.startsWith('data:')) return ''
  const apiBase = resolveApiBaseUrl()
  const params = new URLSearchParams({ url: trimmed })
  const reqHeaders = new Headers(headers)
  const vendorId = useVendorStore.getState().vendor?.id
  if (vendorId) reqHeaders.set('X-Vendor-Id', vendorId)
  try {
    const res = await fetch(`${apiBase}/uploads/embed-data-url?${params}`, { headers: reqHeaders })
    if (!res.ok) return ''
    const json = (await res.json()) as { data_url?: string }
    const dataUrl = json?.data_url || ''
    return dataUrl.startsWith('data:image/') ? dataUrl : ''
  } catch {
    return ''
  }
}

/**
 * Fetch an image (with the stored Bearer token) and return it as a base64
 * data URL so it can be embedded directly in print HTML.
 *
 * Returns '' on any failure so the caller can fall back to a normal image URL.
 */
export async function fetchAsDataUrl(url: string): Promise<string> {
  if (!url) return ''
  if (url.startsWith('data:')) return url  // already embedded

  let token = ''
  try {
    token = getAccessToken() || ''
  } catch {
    token = ''
  }
  const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}

  const apiUrls = new Set<string>()
  const addApiUrl = (candidate: string) => {
    const t = candidate.trim()
    if (t && !t.startsWith('data:')) apiUrls.add(t)
  }
  addApiUrl(normalizeStorageImageUrl(url))
  addApiUrl(url)
  addApiUrl(browserDisplayUrl(url))
  addApiUrl(resolveMediaUrl(url))
  addApiUrl(normalizeStorageImageUrl(browserDisplayUrl(url)))

  const apiProducers = Array.from(apiUrls).map((apiUrl) => () => fetchEmbedDataUrlViaApi(apiUrl, headers))
  const browserProducers = mediaFetchCandidates(url).map(
    (resolved) => () => fetchResolvedAsDataUrl(resolved, headers),
  )
  return firstResolvedDataUrl([...apiProducers, ...browserProducers])
}

/**
 * Print an HTML document via a hidden <iframe> — no popup window ever appears.
 * The browser's native print dialog opens directly, exactly like Ctrl+P.
 */
export function openPrintWindow(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:0;height:0;border:none'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document
  if (!doc) {
    // iframes not available — fall back to popup
    const w = window.open('', '_blank', 'width=900,height=700')
    if (w) { writeSafeHtml(w, html); setTimeout(() => { w.focus(); w.print() }, 800) }
    return
  }

  // This frame shares our origin, so it must never be able to run script (see htmlSafety.ts).
  doc.open()
  doc.write(withNoScriptCsp(html))
  doc.close()

  // Wait for images / fonts inside the iframe to finish loading
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      // Clean up after the user closes the print dialog
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe)
      }, 3000)
    }
  }, 700)
}

// ── html2pdf.js loader ────────────────────────────────────────────────────────
// html2pdf.js (html2canvas + jsPDF with page-break handling) is a regular npm dependency and is
// imported lazily, so it is only downloaded the first time someone exports a PDF. It used to be
// fetched from cdnjs at runtime, which broke PDF download / WhatsApp PDF sharing whenever the CDN
// was blocked (strict CSP, corporate firewall, offline POS terminal).

let html2PdfLoadPromise: Promise<Html2PdfFn> | null = null

export async function loadHtml2Pdf(): Promise<Html2PdfFn> {
  if (!html2PdfLoadPromise) {
    html2PdfLoadPromise = import('html2pdf.js/dist/html2pdf.bundle.min.js').then((mod) =>
      ((mod as { default?: Html2PdfFn }).default ?? (mod as unknown as Html2PdfFn)),
    )
  }
  return html2PdfLoadPromise
}

/** Warm the PDF library while the user is viewing the invoice preview. */
export function preloadPdfEngine(): void {
  void loadHtml2Pdf()
}

const PX_TO_PT = 72 / 96

type Rgb = { r: number; g: number; b: number }

function parseCssColor(value: string): Rgb | null {
  const raw = value.trim()
  if (!raw || raw === 'transparent') return null
  const rgb = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i)
  if (rgb) {
    const alpha = rgb[4] == null ? 1 : Number(rgb[4])
    if (alpha < 0.05) return null
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) }
  }
  const hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!hex) return null
  let h = hex[1]
  if (h.length === 3) h = h.split('').map(ch => ch + ch).join('')
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  }
}

function textLineRuns(
  node: Text,
  fontPx: number,
): Array<{ text: string; left: number; right: number; bottom: number }> {
  const value = node.textContent || ''
  const runs: Array<{ text: string; left: number; right: number; bottom: number }> = []
  let current: { text: string; left: number; right: number; bottom: number } | null = null
  const sameLine = Math.max(4, fontPx * 0.55)
  for (let i = 0; i < value.length; i += 1) {
    const range = node.ownerDocument.createRange()
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const rect = range.getBoundingClientRect()
    if (rect.width <= 0 && rect.height <= 0) continue
    if (!current || Math.abs(rect.bottom - current.bottom) > sameLine) {
      current = { text: value[i], left: rect.left, right: rect.right, bottom: rect.bottom }
      runs.push(current)
    } else {
      current.text += value[i]
      current.right = Math.max(current.right, rect.right)
      current.bottom = Math.max(current.bottom, rect.bottom)
    }
  }
  return runs
}

/**
 * Draw the bitmap onto white. Signature PNGs are mostly transparent ink, and the
 * PDF writer turns that alpha into a broken scribble. A flat image keeps the strokes.
 */
function rasterizeImage(img: HTMLImageElement, kind: 'signature' | 'qr' | 'other'): string | null {
  const src = img.currentSrc || img.src
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  if (!nw || !nh) return src.startsWith('data:image/') ? src : null
  try {
    const canvas = img.ownerDocument.createElement('canvas')
    const maxEdge = kind === 'qr' ? 512 : 1400
    const scale = Math.min(1, maxEdge / Math.max(nw, nh))
    canvas.width = Math.max(1, Math.round(nw * scale))
    canvas.height = Math.max(1, Math.round(nh * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    if (kind === 'signature') return canvas.toDataURL('image/jpeg', 0.92)
    return canvas.toDataURL('image/png')
  } catch {
    return src.startsWith('data:image/') ? src : null
  }
}

/** Keep invoice glyphs the embedded DejaVu font can draw, including ₹. */
function toEditablePdfText(value: string): string {
  return value
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\u0020-\u007E\u00A0-\u00FF\u20B9]/g, '')
}

/**
 * Embed a normal TrueType font. Acrobat shows Edit text for embedded fonts and
 * only Highlight for the built-in Helvetica that is not stored in the file.
 */
async function embedEditablePdfFont(pdf: {
  addFileToVFS: (name: string, data: string) => void
  addFont: (
    file: string,
    id: string,
    style: string,
    fontWeight?: string,
    encoding?: 'Identity-H' | 'WinAnsiEncoding' | 'StandardEncoding' | 'MacRomanEncoding',
  ) => string
}): Promise<string> {
  try {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
    const readFont = async (file: string) => {
      const res = await fetch(`${base}fonts/${file}`)
      if (!res.ok) throw new Error(file)
      const bytes = new Uint8Array(await res.arrayBuffer())
      let binary = ''
      const chunk = 0x2000
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
      }
      return binary
    }
    pdf.addFileToVFS('DejaVuSans.ttf', await readFont('DejaVuSans.ttf'))
    pdf.addFont('DejaVuSans.ttf', 'DejaVu', 'normal', undefined, 'Identity-H')
    pdf.addFileToVFS('DejaVuSans-Bold.ttf', await readFont('DejaVuSans-Bold.ttf'))
    pdf.addFont('DejaVuSans-Bold.ttf', 'DejaVu', 'bold', undefined, 'Identity-H')
    return 'DejaVu'
  } catch {
    return 'helvetica'
  }
}

/**
 * Real PDF text and separate images, so a viewer can offer Edit text or Edit image
 * from whatever is selected. A flattened page picture only offers Edit image.
 * Each visual line is one text block in an embedded font, which is what the
 * Edit text command requires.
 */
async function buildPlainTextPdf(
  root: HTMLElement,
  orientation: 'portrait' | 'landscape',
): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation, compress: false })
  const font = await embedEditablePdfFont(pdf)
  const origin = root.getBoundingClientRect()
  const contentHeight = Math.max(root.scrollHeight, root.offsetHeight, measureContentBottomPx(root), A4_SHEET_HEIGHT_PX)
  const pageCount = Math.max(1, Math.ceil(contentHeight / A4_SHEET_HEIGHT_PX))
  for (let i = 1; i < pageCount; i += 1) pdf.addPage()
  let painted = 0
  root.querySelectorAll('*').forEach(node => {
    const el = asHtmlElement(node)
    if (!el) return
    const tag = el.tagName
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IMG' || tag === 'SVG') return
    let raw = ''
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) raw += child.textContent || ''
    }
    const text = toEditablePdfText(raw).replace(/\s+/g, ' ').trim()
    if (!text) return
    const style = el.ownerDocument.defaultView?.getComputedStyle(el)
    if (!style || style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return
    const rect = el.getBoundingClientRect()
    let left = rect.left - origin.left
    let bottom = rect.bottom - origin.top
    let height = rect.height
    if (rect.width < 0.5 || rect.height < 0.5) {
      let x = 0
      let y = 0
      let walk: HTMLElement | null = el
      while (walk && walk !== root) {
        x += walk.offsetLeft || 0
        y += walk.offsetTop || 0
        walk = asHtmlElement(walk.offsetParent)
      }
      height = el.offsetHeight
      left = x
      bottom = y + height
    }
    if (height < 0.5 || !Number.isFinite(left) || !Number.isFinite(bottom)) return
    const fontPx = parseFloat(style.fontSize) || 12
    const pageIndex = Math.min(pageCount - 1, Math.max(0, Math.floor(Math.max(0, bottom) / A4_SHEET_HEIGHT_PX)))
    const y = (bottom - pageIndex * A4_SHEET_HEIGHT_PX - fontPx * 0.2) * PX_TO_PT
    const x = left * PX_TO_PT
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const bold = style.fontWeight === 'bold' || Number(style.fontWeight) >= 600
    const color = parseCssColor(style.color) || { r: 17, g: 17, b: 17 }
    const draw = (name: string) => {
      pdf.setPage(pageIndex + 1)
      pdf.setFont(name, bold ? 'bold' : 'normal')
      pdf.setFontSize(Math.max(6, fontPx * PX_TO_PT))
      pdf.setTextColor(color.r, color.g, color.b)
      pdf.text(text, x, y)
    }
    try {
      draw(font)
      painted += 1
    } catch {
      try {
        draw('helvetica')
        painted += 1
      } catch {
        /* skip one line */
      }
    }
  })
  if (painted < 1) throw new Error('PDF text layer was empty')
  return pdf.output('blob')
}

async function buildSelectablePdfBlob(
  root: HTMLElement,
  orientation: 'portrait' | 'landscape',
): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation, compress: false })
  const frame = root.ownerDocument.defaultView?.frameElement as HTMLElement | null
  if (frame) {
    frame.style.width = `${A4_SHEET_WIDTH_PX}px`
    frame.style.height = `${Math.max(root.scrollHeight, root.offsetHeight, A4_SHEET_HEIGHT_PX)}px`
  }
  void root.offsetHeight
  const editableFont = await embedEditablePdfFont(pdf)

  const pageHeightPx = A4_SHEET_HEIGHT_PX
  const contentHeight = Math.max(root.scrollHeight, measureContentBottomPx(root))
  const pageCount = Math.max(1, Math.ceil(contentHeight / pageHeightPx))
  for (let i = 1; i < pageCount; i += 1) pdf.addPage()

  const origin = root.getBoundingClientRect()
  let paintedText = 0
  const usePage = (topPx: number) => {
    const index = Math.min(pageCount - 1, Math.max(0, Math.floor(topPx / pageHeightPx)))
    pdf.setPage(index + 1)
    return topPx - index * pageHeightPx
  }

  const paintBox = (el: HTMLElement) => {
    const style = el.ownerDocument.defaultView?.getComputedStyle(el)
    if (!style || style.display === 'none' || style.visibility === 'hidden') return
    const rect = el.getBoundingClientRect()
    if (rect.width < 0.5 || rect.height < 0.5) return
    const topPx = usePage(rect.top - origin.top)
    const x = (rect.left - origin.left) * PX_TO_PT
    const y = topPx * PX_TO_PT
    const w = rect.width * PX_TO_PT
    const h = rect.height * PX_TO_PT
    const fill = parseCssColor(style.backgroundColor)
    // Pure white shapes sit on top of text in some PDF-to-Word tools and hide it.
    try {
      if (fill && (fill.r < 250 || fill.g < 250 || fill.b < 250)) {
        pdf.setFillColor(fill.r, fill.g, fill.b)
        pdf.rect(x, y, w, h, 'F')
      }
    } catch {
      /* a bad rectangle must not discard the text layer */
    }
    const sides = [
      ['Top', x, y, w, 0],
      ['Bottom', x, y + h, w, 0],
      ['Left', x, y, 0, h],
      ['Right', x + w, y, 0, h],
    ] as const
    for (const [side, sx, sy, sw, sh] of sides) {
      const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) || 0
      const borderStyle = style.getPropertyValue(`border-${side.toLowerCase()}-style`)
      const color = parseCssColor(style.getPropertyValue(`border-${side.toLowerCase()}-color`))
      if (width < 0.4 || borderStyle === 'none' || !color) continue
      try {
        pdf.setDrawColor(color.r, color.g, color.b)
        pdf.setLineWidth(Math.max(0.4, width * PX_TO_PT))
        if (sw > 0) pdf.line(sx, sy, sx + sw, sy)
        else pdf.line(sx, sy, sx, sy + sh)
      } catch {
        /* a bad border must not discard the text layer */
      }
    }
  }

  const paintImage = (img: HTMLImageElement) => {
    const kind = img.classList.contains('inv-doc-signature')
      ? 'signature'
      : img.classList.contains('inv-doc-qr')
        ? 'qr'
        : 'other'
    const data = rasterizeImage(img, kind)
    const rect = img.getBoundingClientRect()
    const wrap = kind === 'signature'
      ? img.closest('.inv-doc-signature-wrap') as HTMLElement | null
      : null
    const box = rect.width >= 1 && rect.height >= 1 ? rect : wrap?.getBoundingClientRect()
    if (!data || !box || box.width < 1) return
    const topPx = usePage(box.top - origin.top)
    let x = (box.left - origin.left) * PX_TO_PT
    let y = topPx * PX_TO_PT
    let w = Math.max(box.width, 1) * PX_TO_PT
    let h = Math.max(box.height, 1) * PX_TO_PT
    const nw = img.naturalWidth
    const nh = img.naturalHeight
    if (nw > 0 && nh > 0) {
      const aspect = nw / nh
      let fittedW = w
      let fittedH = h
      if (h > 0 && w / h > aspect) fittedW = h * aspect
      else if (w > 0) fittedH = w / aspect
      if (kind === 'signature' && (fittedH < 18 || fittedW < 36)) {
        const maxW = 220 * PX_TO_PT
        const maxH = 88 * PX_TO_PT
        fittedH = Math.min(maxH, maxW / aspect)
        fittedW = fittedH * aspect
      }
      x += Math.max(0, (w - fittedW) / 2)
      y += Math.max(0, (h - fittedH) / 2)
      w = fittedW
      h = fittedH
    }
    const format = data.includes('image/jpeg') || data.includes('image/jpg') ? 'JPEG' : 'PNG'
    try {
      pdf.addImage(data, format, x, y, w, h)
    } catch {
      /* skip an image the PDF engine cannot embed */
    }
  }

  type PdfTextPiece = {
    text: string
    x: number
    y: number
    page: number
    size: number
    bold: boolean
    color: Rgb
  }
  const textPieces: PdfTextPiece[] = []

  const paintText = (node: Text) => {
    const parent = node.parentElement
    if (!parent) return
    const style = parent.ownerDocument.defaultView?.getComputedStyle(parent)
    if (!style || style.display === 'none' || style.visibility === 'hidden') return
    if (parseFloat(style.opacity) === 0) return
    const color = parseCssColor(style.color) || { r: 17, g: 17, b: 17 }
    const fontPx = parseFloat(style.fontSize) || 12
    const weight = style.fontWeight
    const bold = weight === 'bold' || Number(weight) >= 600
    let transform = style.textTransform
    let runs = textLineRuns(node, fontPx)
    if (!runs.length) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim()
      const rect = parent.getBoundingClientRect()
      const width = rect.width || parent.offsetWidth
      const height = rect.height || parent.offsetHeight
      if (text && width >= 0.5 && height >= 0.5) {
        let left = rect.left
        let bottom = rect.bottom
        if (rect.width < 0.5 || rect.height < 0.5) {
          let x = 0
          let y = 0
          let walk: HTMLElement | null = parent
          while (walk && walk !== root) {
            x += walk.offsetLeft || 0
            y += walk.offsetTop || 0
            walk = asHtmlElement(walk.offsetParent)
          }
          left = origin.left + x
          bottom = origin.top + y + height
        }
        runs = [{ text, left, right: left + width, bottom }]
      }
    }
    for (const run of runs) {
      let text = run.text.replace(/\s+/g, ' ').trim()
      if (!text) continue
      if (transform === 'uppercase') text = text.toUpperCase()
      else if (transform === 'lowercase') text = text.toLowerCase()
      const topPx = run.bottom - origin.top - fontPx * 0.2
      const pageIndex = Math.min(pageCount - 1, Math.max(0, Math.floor(topPx / pageHeightPx)))
      const y = (topPx - pageIndex * pageHeightPx) * PX_TO_PT
      if (y < -4 || y > pdf.internal.pageSize.getHeight() + 4) continue
      textPieces.push({
        text,
        x: (run.left - origin.left) * PX_TO_PT,
        y,
        page: pageIndex + 1,
        size: fontPx * PX_TO_PT,
        bold,
        color,
      })
    }
  }

  type PdfLine = PdfTextPiece & { w: number }

  const useFont = (bold: boolean) => {
    try {
      pdf.setFont(editableFont, bold ? 'bold' : 'normal')
    } catch {
      pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    }
  }

  const textWidth = (text: string, size: number, bold: boolean) => {
    useFont(bold)
    pdf.setFontSize(size)
    try {
      return pdf.getTextWidth(toEditablePdfText(text))
    } catch {
      return size * Math.max(1, text.length) * 0.45
    }
  }

  /** Same anchor so several lines become one text box, the way a sample PDF is built. */
  const lineAnchor = (line: PdfLine, pageWidth: number) => {
    const center = line.x + line.w / 2
    const right = line.x + line.w
    if (Math.abs(center - pageWidth / 2) <= 24) return { mode: 'center' as const, pos: center }
    if (right >= pageWidth - 56 && line.x > pageWidth * 0.42) return { mode: 'right' as const, pos: right }
    return { mode: 'left' as const, pos: line.x }
  }

  const drawTextForConversion = () => {
    const pageWidth = pdf.internal.pageSize.getWidth()
    const byPage = new Map<number, PdfTextPiece[]>()
    for (const piece of textPieces) {
      const list = byPage.get(piece.page) ?? []
      list.push(piece)
      byPage.set(piece.page, list)
    }
    const drawn: PdfLine[] = []
    for (const [, list] of byPage) {
      list.sort((a, b) => a.y - b.y || a.x - b.x)
      const lines: PdfTextPiece[][] = []
      for (const piece of list) {
        const line = lines[lines.length - 1]
        const head = line?.[0]
        if (head && Math.abs(piece.y - head.y) <= 2) {
          piece.y = head.y
          line.push(piece)
        } else {
          lines.push([piece])
        }
      }
      for (const line of lines) {
        line.sort((a, b) => a.x - b.x)
        let phrase = ''
        let phraseX = 0
        let phraseStyle: PdfTextPiece | null = null
        const flush = () => {
          if (!phraseStyle || !phrase.trim()) return
          const editable = toEditablePdfText(phrase).replace(/[ ]{2,}/g, ' ')
          phrase = ''
          const style = phraseStyle
          phraseStyle = null
          if (!editable.trim()) return
          drawn.push({ ...style, text: editable, x: phraseX, w: textWidth(editable, style.size, style.bold) })
        }
        for (const piece of line) {
          const sameStyle = phraseStyle
            && phraseStyle.bold === piece.bold
            && Math.abs(phraseStyle.size - piece.size) < 0.4
            && phraseStyle.color.r === piece.color.r
            && phraseStyle.color.g === piece.color.g
            && phraseStyle.color.b === piece.color.b
          const gap = phraseStyle ? piece.x - (phraseX + textWidth(phrase, phraseStyle.size, phraseStyle.bold)) : 0
          if (sameStyle && gap >= -1 && gap < piece.size * 1.4) {
            phrase += (gap > piece.size * 0.18 ? ' ' : '') + piece.text
          } else {
            flush()
            phrase = piece.text
            phraseX = piece.x
            phraseStyle = piece
          }
        }
        flush()
      }
    }

    drawn.sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x)
    const blocks: PdfLine[][] = []
    for (const line of drawn) {
      const block = blocks[blocks.length - 1]
      const prev = block?.[block.length - 1]
      const first = block?.[0]
      const step = prev ? line.y - prev.y : 0
      const expected = block && block.length >= 2 ? block[1].y - block[0].y : step
      const prevAnchor = prev ? lineAnchor(prev, pageWidth) : null
      const nextAnchor = lineAnchor(line, pageWidth)
      const sameBlock = Boolean(
        prev
        && first
        && prevAnchor
        && line.page === prev.page
        && line.bold === prev.bold
        && Math.abs(line.size - prev.size) < 0.4
        && line.color.r === prev.color.r
        && line.color.g === prev.color.g
        && line.color.b === prev.color.b
        && step >= line.size * 0.85
        && step <= line.size * 2.05
        && Math.abs(step - expected) <= 0.8
        && prevAnchor.mode === nextAnchor.mode
        && Math.abs(prevAnchor.pos - nextAnchor.pos) <= (nextAnchor.mode === 'left' ? 3 : 6),
      )
      if (sameBlock && block) block.push(line)
      else blocks.push([line])
    }

    for (const block of blocks) {
      const head = block[0]
      pdf.setPage(head.page)
      useFont(head.bold)
      pdf.setFontSize(head.size)
      pdf.setTextColor(head.color.r, head.color.g, head.color.b)
      try {
        if (block.length === 1) {
          pdf.text(head.text, head.x, head.y)
        } else {
          const step = block[1].y - head.y
          pdf.setLineHeightFactor(step / head.size)
          const anchor = lineAnchor(head, pageWidth)
          const text = block.map(line => line.text)
          if (anchor.mode === 'center') pdf.text(text, head.x + head.w / 2, head.y, { align: 'center' })
          else if (anchor.mode === 'right') pdf.text(text, head.x + head.w, head.y, { align: 'right' })
          else pdf.text(text, head.x, head.y)
          pdf.setLineHeightFactor(1.15)
        }
        paintedText += 1
      } catch {
        pdf.setLineHeightFactor(1.15)
      }
    }
  }

  const walkBoxes = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) return
    const el = asHtmlElement(node)
    if (!el) return
    const tag = el.tagName
    if (tag === 'SCRIPT' || tag === 'STYLE') return
    if (tag === 'IMG') {
      paintImage(el as HTMLImageElement)
      return
    }
    paintBox(el)
    for (const child of Array.from(el.childNodes)) walkBoxes(child)
  }

  const walkText = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      paintText(node as Text)
      return
    }
    const el = asHtmlElement(node)
    if (!el) return
    const tag = el.tagName
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IMG') return
    for (const child of Array.from(el.childNodes)) walkText(child)
  }

  try {
    walkBoxes(root)
    walkText(root)
    drawTextForConversion()
    if (paintedText < 1) throw new Error('PDF text layer was empty')
    return pdf.output('blob')
  } catch (err) {
    console.error('Invoice text PDF failed, using plain text lines', err)
    return buildPlainTextPdf(root, orientation)
  }
}

/**
 * Download a document as a PDF directly to the local machine's Downloads folder.
 *
 * Writes real text and separate images (logo, signature, QR) so a PDF viewer can
 * offer Edit text or Edit image from the selection. If that render fails, the
 * page is saved as a picture instead.
 *
 * The PDF is generated entirely in-page (a hidden off-screen div), so no popup
 * window appears.
 *
 * @param margin       Extra whitespace (mm) on all sides. Default 5 mm.
 * @param orientation  PDF page orientation. Default 'portrait'.
 */
export async function downloadAsPdf(
  html: string,
  filename: string,
  opts: PdfExportOpts = {},
): Promise<void> {
  const safeName     = filename.replace(/[^a-zA-Z0-9_\-. ]/g, '_')
  const margin       = Math.max(0, opts.margin ?? 0)
  const orientation  = opts.orientation ?? 'portrait'
  const imageQuality = Math.min(1, Math.max(0.5, opts.imageQuality ?? 0.98))

  const container = mountPdfExportHtml(html)

  try {
    await waitForImagesIn(container)
    await settlePdfExportLayout(container)
    try {
      const blob = await buildSelectablePdfBlob(container, orientation)
      triggerBlobDownload(blob, safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`)
      return
    } catch {
      /* fall through to the picture PDF */
    }
    const { target, html2canvas: canvasOpts } = pdfCaptureTarget(container, opts.canvasScale)
    const h2p = opts.html2pdf ?? await loadHtml2Pdf()
    const pageImageType = opts.imageType ?? 'jpeg'
    const pageImage =
      pageImageType === 'png'
        ? { type: 'png' as const }
        : { type: 'jpeg' as const, quality: imageQuality }

    type Chain = {
      set: (o: Record<string, unknown>) => Chain
      from: (el: HTMLElement) => Chain
      save: () => Promise<void>
    }
    const chain = h2p() as Chain
    await chain
      .set({
        margin,
        filename:    safeName,
        image:       pageImage,
        html2canvas: {
          ...canvasOpts,
          useCORS:  true,
          logging:  false,
          letterRendering: true,
        },
        jsPDF: { unit: 'pt', format: 'a4', orientation, hotfixes: ['px_scaling'] },
        pagebreak: { mode: ['css', 'legacy'], avoid: PDF_PAGEBREAK_AVOID_SELECTORS },
      })
      .from(target)
      .save()
  } catch {
    // PDF engine failed to load or render (e.g. the lazy chunk could not be fetched offline).
    // Open the browser's native print dialog instead — "Save as PDF" is available there and it
    // needs no network. The old fallback re-loaded the same script from a CDN, so it failed too.
    openPrintWindow(html)
  } finally {
    removePdfExportNodes()
  }
}

// ── WhatsApp & SMS sharing ────────────────────────────────────────────────────

/**
 * Build a clean share message for invoices/POs.
 */
export function buildShareMessage(opts: {
  type: 'invoice' | 'po' | 'receipt' | 'quotation'
  number: string
  vendorName: string
  customerOrSupplier: string
  total: number | string
  items?: Array<{ name: string; qty: number; amount: number }>
  date?: string
  status?: string
}): string {
  const fmt = (n: number) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const label =
    opts.type === 'po' ? 'Purchase Order'
    : opts.type === 'receipt' ? 'Receipt'
    : opts.type === 'quotation' ? 'Quotation'
    : 'Invoice'
  const lines: string[] = [
    `*${opts.vendorName}*`,
    `${label}: *${opts.number}*`,
    opts.date ? `Date: ${opts.date}` : '',
    opts.customerOrSupplier ? `To: ${opts.customerOrSupplier}` : '',
    '',
  ]
  if (opts.items?.length) {
    opts.items.slice(0, 5).forEach(it =>
      lines.push(`• ${it.name} × ${it.qty}  –  ${fmt(it.amount)}`)
    )
    if (opts.items.length > 5) lines.push(`  …and ${opts.items.length - 5} more item(s)`)
    lines.push('')
  }
  lines.push(`*Total: ${typeof opts.total === 'number' ? fmt(opts.total) : opts.total}*`)
  if (opts.status) lines.push(`Status: ${opts.status}`)
  return lines.filter(l => l !== undefined).join('\n')
}

/**
 * Word file whose body is normal document text, so every line can be clicked and changed.
 * A PDF converted online often becomes a picture, which cannot be edited.
 */
export function downloadAsEditableWord(html: string, filename: string): void {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  parsed.querySelectorAll('script, iframe, link, meta').forEach(node => node.remove())
  parsed.querySelectorAll<HTMLElement>('*').forEach(el => {
    const style = el.getAttribute('style')
    if (!style) return
    el.setAttribute(
      'style',
      style
        .replace(/position\s*:\s*(absolute|fixed|sticky)\s*;?/gi, '')
        .replace(/transform\s*:[^;]+;?/gi, '')
        .replace(/zoom\s*:[^;]+;?/gi, ''),
    )
  })
  const word = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<meta name="ProgId" content="Word.Document">
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
  body, p, div, span, td, th, li { font-family: Calibri, Arial, sans-serif; }
  table { border-collapse: collapse; }
</style>
</head>
<body>${parsed.body?.innerHTML || ''}</body>
</html>`
  const blob = new Blob(['\ufeff', word], { type: 'application/msword' })
  const base = filename.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_\-. ]/g, '_')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = base.endsWith('.doc') ? base : `${base}.doc`
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Save a PDF blob to the browser Downloads folder (no html2pdf round-trip). */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (!blob?.size) return
  const safeName = filename.replace(/[^a-zA-Z0-9_\-. ]/g, '_')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/**
 * Generate a PDF Blob from invoice HTML without downloading it.
 * Used by the WhatsApp PDF sharing flow.
 */
export async function generatePdfBlob(
  html: string,
  opts: PdfExportOpts = {},
): Promise<Blob | null> {
  const margin       = Math.max(0, opts.margin ?? 0)
  const orientation  = opts.orientation ?? 'portrait'
  const imageQuality = Math.min(1, Math.max(0.5, opts.imageQuality ?? 0.98))
  const imageType    = opts.imageType ?? 'jpeg'

  const container = mountPdfExportHtml(html)

  try {
    await waitForImagesIn(container)
    await settlePdfExportLayout(container)
    try {
      return await buildSelectablePdfBlob(container, orientation)
    } catch {
      /* fall through to the picture PDF */
    }
    const { target, html2canvas: canvasOpts } = pdfCaptureTarget(container, opts.canvasScale)
    const h2p = opts.html2pdf ?? await loadHtml2Pdf()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chain = (h2p as any)()
    const blob: Blob = await chain
      .set({
        margin,
        image:       imageType === 'png' ? { type: 'png' } : { type: 'jpeg', quality: imageQuality },
        html2canvas: { ...canvasOpts, useCORS: true, logging: false, letterRendering: true },
        jsPDF:       { unit: 'pt', format: 'a4', orientation, hotfixes: ['px_scaling'] },
        pagebreak: { mode: ['css', 'legacy'], avoid: PDF_PAGEBREAK_AVOID_SELECTORS },
      })
      .from(target)
      .output('blob')
    return blob instanceof Blob ? blob : null
  } catch {
    return null
  } finally {
    removePdfExportNodes()
  }
}

/**
 * Share an invoice/receipt via WhatsApp as a PDF attachment.
 *
 * Strategy (in order):
 * 1. Generate the PDF blob from the invoice HTML.
 * 2a. Mobile / Web-Share-capable browsers: use navigator.share({ files }) →
 *     the OS native share-sheet opens and the user picks WhatsApp.
 * 2b. Desktop / unsupported: download the PDF silently and open WhatsApp Web
 *     with a text pre-fill so the user can attach the saved file themselves.
 */
export async function shareInvoiceViaWhatsApp(opts: {
  html: string
  filename: string
  phone?: string | null
  textMessage: string
  pdfOpts?: PdfExportOpts
}): Promise<void> {
  const { html, filename, phone, textMessage, pdfOpts } = opts
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`

  let blob: Blob | null = null
  try {
    blob = await generatePdfBlob(html, pdfOpts)
  } catch { /* ignore — fall back to text */ }

  // ── Path A: Web Share API with file (mobile / Chromium 86+ on HTTPS) ────
  if (blob && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    try {
      const file = new File([blob], safeName, { type: 'application/pdf' })
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: safeName.replace(/\.pdf$/i, '') })
        return
      }
    } catch (err) {
      // User cancelled (AbortError) or share failed — fall through
      if ((err as DOMException)?.name === 'AbortError') return
    }
  }

  // ── Path B: Desktop fallback — download PDF + open WhatsApp text ─────────
  if (blob) {
    // Silently download the PDF so the user has it ready to attach
    const url = URL.createObjectURL(blob)
    const a   = document.createElement('a')
    a.href     = url
    a.download = safeName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  // Open WhatsApp with the text (with a note about the downloaded PDF)
  const note = blob ? '\n\n_(PDF receipt downloaded — please attach it to this chat)_' : ''
  const clean = (phone || '').replace(/[^0-9+]/g, '').replace(/^\+/, '')
  const waUrl = clean
    ? `https://wa.me/${clean}?text=${encodeURIComponent(textMessage + note)}`
    : `https://wa.me/?text=${encodeURIComponent(textMessage + note)}`
  window.open(waUrl, '_blank')
}

/**
 * Open WhatsApp with a pre-filled text message only (no PDF).
 * Use shareInvoiceViaWhatsApp for invoice/receipt sharing with PDF.
 */
export function shareViaWhatsApp(message: string, phone?: string | null): void {
  const clean = (phone || '').replace(/[^0-9+]/g, '').replace(/^\+/, '')
  const url = clean
    ? `https://wa.me/${clean}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`
  window.open(url, '_blank')
}

/**
 * Send an SMS with a pre-filled body.
 * Uses the sms: URI scheme — works natively on mobile; desktop may open the
 * default messaging app if configured.
 */
export function shareViaSms(message: string, phone?: string | null): void {
  const clean = (phone || '').replace(/[^0-9+]/g, '')
  // sms: URI — semicolon separator works on both iOS and Android
  const url = clean
    ? `sms:${clean}?body=${encodeURIComponent(message)}`
    : `sms:?body=${encodeURIComponent(message)}`
  window.location.href = url
}
