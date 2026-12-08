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
import { A4_SHEET_WIDTH_PX } from '@/lib/documentPreview'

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

function readPageFontZoom(el: HTMLElement): number {
  const page = el.classList.contains('page') ? el : el.querySelector('.page')
  if (!page) return 1
  const z = parseFloat(getComputedStyle(page as HTMLElement).zoom || '1')
  return Number.isFinite(z) && z > 0 ? z : 1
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
  margin:0!important;padding:22px 18px!important;transform:none!important;overflow:visible!important;
  box-sizing:border-box!important;border-radius:0!important;box-shadow:none!important;background:#fff!important;border:none!important;
}
table{width:100%!important;max-width:100%!important;table-layout:fixed!important}
th,td{white-space:normal!important;overflow-wrap:break-word!important}
.inv-header-row{width:100%!important;max-width:100%!important}
`

async function waitForImagesIn(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    imgs.map(img => {
      if (img.complete) return Promise.resolve()
      return new Promise<void>(resolve => {
        img.onload = () => resolve()
        img.onerror = () => resolve()
      })
    }),
  )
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
    'height:1px',
    'border:0',
    'visibility:hidden',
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
  iframe.style.height = `${measurePdfCaptureSize(target).height}px`
  return target
}

function measurePdfCaptureSize(el: HTMLElement, fontZoom = 1): { width: number; height: number } {
  void el.offsetHeight
  const z = fontZoom > 0 ? fontZoom : 1
  const width = Math.ceil(A4_SHEET_WIDTH_PX * z)
  const height = Math.max(
    320,
    el.scrollHeight,
    el.offsetHeight,
    Math.ceil(el.getBoundingClientRect().height),
  ) + 20
  return { width, height }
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
          page.style.setProperty('padding', '22px 18px', 'important')
          page.style.setProperty('transform', 'none', 'important')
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
  addApiUrl(url)
  addApiUrl(browserDisplayUrl(url))
  addApiUrl(resolveMediaUrl(url))

  const producers: Array<() => Promise<string>> = []
  for (const candidate of mediaFetchCandidates(url)) {
    const u = candidate
    producers.push(() => fetchResolvedAsDataUrl(u, headers))
  }
  for (const apiUrl of apiUrls) {
    producers.push(() => fetchEmbedDataUrlViaApi(apiUrl, headers))
  }

  return firstResolvedDataUrl(producers)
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

/**
 * Download a document as a PDF directly to the local machine's Downloads folder.
 *
 * Uses html2pdf.js (bundled with the app and loaded on first use) to render CSS borders,
 * flex layouts and fonts and to handle page breaks.
 *
 * The PDF is generated entirely in-page (a hidden off-screen div), so no popup
 * window appears.  jsPDF.save() triggers a silent browser download.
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
  const imageType    = opts.imageType ?? 'jpeg'

  const container = mountPdfExportHtml(html)

  try {
    await waitForImagesIn(container)
    const { target, html2canvas: canvasOpts } = pdfCaptureTarget(container, opts.canvasScale)
    const h2p = opts.html2pdf ?? await loadHtml2Pdf()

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
        image:       imageType === 'png' ? { type: 'png' } : { type: 'jpeg', quality: imageQuality },
        html2canvas: {
          ...canvasOpts,
          useCORS:  true,
          logging:  false,
          letterRendering: true,
        },
        jsPDF: { unit: 'pt', format: 'a4', orientation, hotfixes: ['px_scaling'] },
        pagebreak: { mode: ['css', 'legacy'] },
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
        pagebreak:   { mode: ['css', 'legacy'] },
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
