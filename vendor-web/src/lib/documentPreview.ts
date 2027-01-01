import {
  parseOfferPageFragments,
  serializeMultiPageCustom,
  isMultiPageOfferHtml,
  countOfferPages,
} from '@/lib/offerPages'

const EDITABLE_STYLES = `
  .page[data-doc-editable="full"]{outline:none;cursor:text;min-height:1122px;box-sizing:border-box}
  .page[data-doc-page-sheet="true"]{min-height:1122px;max-width:100%;width:100%;display:flex;flex-direction:column;box-sizing:border-box}
  .page[data-doc-editable="full"]:focus-within{box-shadow:inset 0 0 0 2px rgba(59,130,246,.45);background:rgba(239,246,255,.15)}
  .page[data-doc-editable="full"] table td,.page[data-doc-editable="full"] table th{min-width:36px}
  .page + .page{margin-top:14px;border-top:2px dashed #e5e7eb;padding-top:14px}
  @media print{.page{page-break-after:always}.page:last-child{page-break-after:auto}}
`

/** A4 sheet width at 96 dpi — matches html2pdf export container in printUtils. */
export const A4_SHEET_WIDTH_PX = 794

/** Keep shaped header logos from being stretched by generic `img { height: auto }` preview/PDF rules. */
/** Sharper text in preview iframes and html2canvas rasterization. */
export const INVOICE_DOCUMENT_TEXT_RENDER_CSS = `
html,body,.page,.page *{
  -webkit-font-smoothing:antialiased;
  -moz-osx-font-smoothing:grayscale;
  text-rendering:geometricPrecision;
}
`

/**
 * Force every A4 template onto the same sheet width — overrides per-template
 * `margin:20px auto`, `overflow:hidden`, and `min-width` that clip left/right in preview/PDF.
 */
export function invoicePageSheetNormalizeCss(paperSize?: string): string {
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return ''
  const w = A4_SHEET_WIDTH_PX
  return `
.page{
  margin:0 auto!important;
  overflow:visible!important;
  min-width:0!important;
  width:${w}px!important;
  max-width:${w}px!important;
  box-sizing:border-box!important;
}
.page table{width:100%!important;max-width:100%!important;table-layout:fixed!important}
.page .inv-header-row{width:100%!important;max-width:100%!important;box-sizing:border-box!important}
.page .sidebar,.page .main{min-width:0!important;box-sizing:border-box!important}
.page .main{flex:1 1 auto!important;max-width:100%!important}
`
}

const INVOICE_SHEET_NORMALIZE_STYLE_ID = 'data-kiterp-sheet-normalize'

/** Idempotent — inject sheet normalization into generated invoice HTML (preview + PDF + print). */
export function injectInvoicePageSheetNormalizeCss(html: string, paperSize?: string): string {
  if (!html) return html
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return html
  const css = invoicePageSheetNormalizeCss(paperSize)
  const tag = `<style ${INVOICE_SHEET_NORMALIZE_STYLE_ID}>${css}</style>`
  if (html.includes(INVOICE_SHEET_NORMALIZE_STYLE_ID)) return html
  if (html.includes('</head>')) return html.replace('</head>', `${tag}</head>`)
  return `${tag}${html}`
}

/** Rules outside @media so html2canvas / off-screen PDF capture paints text (screen-only CSS is skipped). */
export function invoiceDocumentCaptureCss(paperSize?: string): string {
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return INVOICE_DOCUMENT_TEXT_RENDER_CSS
  const w = A4_SHEET_WIDTH_PX
  return `
html,body{margin:0!important;padding:0!important;background:#fff!important;width:${w}px!important;max-width:${w}px!important;box-sizing:border-box!important;text-align:left!important;overflow-x:visible!important}
.page{margin:0 auto!important;width:${w}px!important;max-width:${w}px!important;min-width:0!important;overflow:visible!important;box-sizing:border-box!important;background:#fff!important;transform:none!important;text-align:left!important}
.inv-gst-meta-bar,.inv-gst-meta-bar *{visibility:visible!important;opacity:1!important}
.inv-gst-meta-bar strong{color:#111827!important;font-weight:700!important;-webkit-text-fill-color:#111827!important}
.inv-gst-meta-bar span{color:#4b5563!important}
${invoicePageSheetNormalizeCss(paperSize)}
${INVOICE_DOCUMENT_TEXT_RENDER_CSS}
`
}

/** Signature & payment QR — must not be squashed by generic export `img { height: auto }` rules. */
export const INVOICE_DOC_FOOTER_IMG_CSS = `
.inv-doc-signature-wrap{
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  overflow:visible!important;
  background:#fff!important;
}
img.inv-doc-signature{
  display:block!important;
  margin-left:auto!important;
  margin-right:auto!important;
  max-width:220px!important;
  max-height:88px!important;
  width:auto!important;
  height:auto!important;
  object-fit:contain!important;
  overflow:visible!important;
  background:#fff!important;
}
.inv-doc-qr-wrap{
  flex-shrink:0!important;
  overflow:visible!important;
  margin-right:12px!important;
  padding-right:4px!important;
}
.inv-doc-qr-pad{
  display:inline-block!important;
  padding:8px!important;
  background:#fff!important;
  overflow:visible!important;
  line-height:0!important;
  box-sizing:content-box!important;
}
img.inv-doc-qr{
  display:block!important;
  margin:0 auto!important;
  object-fit:contain!important;
  object-position:center center!important;
  flex-shrink:0!important;
  overflow:visible!important;
  box-sizing:content-box!important;
  border:0!important;
  min-width:0!important;
  min-height:0!important;
  image-rendering:pixelated!important;
  image-rendering:crisp-edges!important;
}
.inv-doc-signature-block,.inv-doc-pdf-footer-tail{
  break-inside:avoid!important;
  page-break-inside:avoid!important;
  -webkit-column-break-inside:avoid!important;
  overflow:visible!important;
}
.inv-doc-signature-block{padding-bottom:12px!important}
.inv-doc-signatory-name{
  display:block!important;
  visibility:visible!important;
  overflow:visible!important;
  line-height:1.35!important;
  min-height:14px!important;
}
.inv-doc-legal-footer{
  break-before:avoid!important;
  page-break-before:avoid!important;
  break-inside:auto!important;
  page-break-inside:auto!important;
}
.inv-doc-pdf-page-spacer{display:block!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important}
`

export const INVOICE_LOGO_IMG_CSS = `
.inv-logo-shape,.inv-logo-slot{display:inline-flex;align-items:center;justify-content:center;line-height:0}
.inv-logo-img,.inv-logo-shape>.inv-logo-img,.inv-logo-slot .inv-logo-img{
  object-fit:contain!important;
  width:auto!important;
  height:auto!important;
  max-width:100%!important;
  max-height:100%!important;
}
`
/** A4 portrait height at 96 dpi (297mm). */
export const A4_SHEET_HEIGHT_PX = 1123

const PREVIEW_FIT_STYLES_THERMAL = `
html,body{margin:0!important;padding:0!important;background:#fff!important;width:100%!important;overflow-x:hidden!important;text-align:left!important}
.page{margin:0!important;max-width:100%!important;width:100%!important;border-radius:0!important;box-shadow:none!important;text-align:left!important}
.inv-header-row{text-align:left!important}
.inv-vendor-identity:not(.inv-vendor-header-meta){text-align:left!important}
.inv-vendor-header-meta{text-align:center!important;align-items:center!important}
`

function previewFitStyles(paperSize?: string): string {
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return PREVIEW_FIT_STYLES_THERMAL
  const w = A4_SHEET_WIDTH_PX
  return `
@media screen{
  html,body{margin:0!important;padding:0!important;background:#fff!important;width:${w}px!important;max-width:${w}px!important;min-width:0!important;overflow-x:visible!important;text-align:left!important}
  .page{margin:0!important;max-width:${w}px!important;width:${w}px!important;min-width:0!important;overflow:visible!important;box-sizing:border-box!important;border-radius:0!important;box-shadow:none!important;text-align:left!important}
}
${invoicePageSheetNormalizeCss(paperSize)}
@media print{
  html,body{width:auto!important;max-width:none!important;min-width:0!important;background:#fff!important}
  .page{width:100%!important;max-width:100%!important;min-height:0!important;height:auto!important;margin:0!important;page-break-after:auto!important}
  .inv-doc-legal-footer{break-before:avoid!important;page-break-before:avoid!important;break-inside:auto!important;page-break-inside:auto!important}
}
.inv-header-row{text-align:left!important}
.inv-vendor-identity:not(.inv-vendor-header-meta){text-align:left!important}
.inv-vendor-header-meta{text-align:center!important;align-items:center!important}
`
}

/** Full-window preview: grey backdrop + centred A4 sheet (PDF-like). */
function previewFitStylesFullWindow(paperSize?: string): string {
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return PREVIEW_FIT_STYLES_THERMAL
  const w = A4_SHEET_WIDTH_PX
  return `
@media screen{
  html,body{margin:0!important;padding:16px 0 32px!important;background:#e5e7eb!important;width:100%!important;max-width:none!important;min-height:100vh!important;display:flex!important;flex-direction:column!important;align-items:center!important;text-align:left!important}
  .page{margin:0 auto!important;width:${w}px!important;max-width:${w}px!important;min-width:0!important;box-sizing:border-box!important;background:#fff!important;box-shadow:0 4px 24px rgba(0,0,0,.12)!important;text-align:left!important}
}
@media print{
  html,body{width:auto!important;max-width:none!important;padding:0!important;background:#fff!important;display:block!important}
  .page{width:100%!important;max-width:100%!important;min-height:0!important;height:auto!important;margin:0!important;box-shadow:none!important;page-break-after:auto!important}
  .inv-doc-legal-footer{break-before:avoid!important;page-break-before:avoid!important;break-inside:auto!important;page-break-inside:auto!important}
}
.inv-header-row{text-align:left!important}
.inv-vendor-identity:not(.inv-vendor-header-meta){text-align:left!important}
.inv-vendor-header-meta{text-align:center!important;align-items:center!important}
`
}

export function injectPreviewFitCss(html: string, paperSize?: string): string {
  return injectPreviewFitCssInner(html, paperSize, false)
}

/** PDF / print capture — fixed A4 width (no preview `min-width:0` shrink). */
export function injectDocumentExportCss(html: string, paperSize?: string): string {
  if (!html) return html
  const thermal = paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
  if (thermal) return injectPreviewFitCss(html, paperSize)
  let out = injectInvoicePageSheetNormalizeCss(html, paperSize)
  const w = A4_SHEET_WIDTH_PX
  const css = `
html,body{
  margin:0!important;padding:0!important;background:#fff!important;
  width:${w}px!important;min-width:${w}px!important;max-width:${w}px!important;
  overflow:visible!important;text-align:left!important;box-sizing:border-box!important;
}
.page{
  margin:0!important;width:${w}px!important;min-width:0!important;max-width:${w}px!important;
  padding:22px 24px 28px 18px!important;
  box-sizing:border-box!important;background:#fff!important;transform:none!important;
  overflow:visible!important;text-align:left!important;border-radius:0!important;box-shadow:none!important;
  border:none!important;
}
${invoicePageSheetNormalizeCss(paperSize)}
.inv-doc-legal-footer{display:block!important;overflow:visible!important}
.inv-header-row{width:100%!important;max-width:100%!important;box-sizing:border-box!important}
.inv-vendor-header-meta{flex:1!important;min-width:0!important;max-width:100%!important}
.page table{width:100%!important;max-width:100%!important;table-layout:fixed!important;border-collapse:collapse}
.page th,.page td{word-break:break-word!important;overflow-wrap:break-word!important;white-space:normal!important}
.page td.num,.page th.num{white-space:normal!important}
.page *:not(.inv-doc-signature-wrap):not(.inv-doc-qr-wrap):not(.inv-doc-qr-pad){max-width:100%;box-sizing:border-box}
.inv-doc-signature-wrap,.inv-doc-qr-wrap,.inv-doc-qr-pad{max-width:none!important;box-sizing:content-box!important}
img:not(.inv-logo-img):not(.inv-doc-signature):not(.inv-doc-qr){max-width:100%;height:auto}
${invoiceDocumentCaptureCss(paperSize)}
${INVOICE_LOGO_IMG_CSS}
${INVOICE_DOC_FOOTER_IMG_CSS}
`
  const tag = `<style data-kiterp-export-fit>${css}</style>`
  if (out.includes('data-kiterp-export-fit')) {
    out = out.replace(/<style data-kiterp-export-fit>[\s\S]*?<\/style>/, tag)
  } else if (out.includes('</head>')) {
    out = out.replace('</head>', `${tag}</head>`)
  } else {
    out = `${tag}${out}`
  }
  return out
}

/** Screen preview in a new tab — A4 sheet centred on grey (matches PDF proportions). */
export function wrapHtmlForScreenPreview(html: string, paperSize?: string): string {
  return injectPreviewFitCssInner(html, paperSize, true)
}

function injectPreviewFitCssInner(html: string, paperSize?: string | undefined, fullWindow: boolean): string {
  if (!html) return html
  let out = injectInvoicePageSheetNormalizeCss(html, paperSize)
  const css = fullWindow ? previewFitStylesFullWindow(paperSize) : previewFitStyles(paperSize)
  const tag = `<style data-kiterp-preview-fit>${css}${invoiceDocumentCaptureCss(paperSize)}${INVOICE_LOGO_IMG_CSS}</style>`
  if (out.includes('data-kiterp-preview-fit')) {
    out = out.replace(/<style data-kiterp-preview-fit>[\s\S]*?<\/style>/, tag)
  } else {
    out = out.includes('</head>') ? out.replace('</head>', `${tag}</head>`) : `${tag}${out}`
  }
  // Addresses, GSTINs, and invoice numbers are not prose — skip the red spell-check underlines.
  if (/<body\b/i.test(out) && !/<body\b[^>]*\bspellcheck=/i.test(out)) {
    out = out.replace(/<body\b/i, '<body spellcheck="false"')
  }
  return out
}

/** Inject editable attributes + styles into generated document HTML. */
export function injectDocumentEditable(html: string): string {
  let out = html
  if (!out.includes('data-doc-editable')) {
    out = out.replace(
      /<div class="page">/g,
      '<div class="page" data-offer-page="1" data-doc-editable="full">',
    )
    if (!out.includes('data-doc-editable')) {
      out = out.replace(
        /<div class="page"([^>]*)>/g,
        '<div class="page"$1 data-offer-page="1" data-doc-editable="full">',
      )
    }
  }
  if (out.includes('</head>') && !out.includes('data-doc-editable-styles')) {
    out = out.replace('</head>', `<style data-doc-editable-styles>${EDITABLE_STYLES}</style></head>`)
  }
  return out
}

/** Wrap stored multi-page/custom HTML for preview or print. */
export function wrapStoredDocumentPages(storedHtml: string, editable = false): string {
  const fragments = parseOfferPageFragments(storedHtml)
  const pages = fragments.map((fragment, i) => {
    let inner = fragment.trim()
    const isPageDiv = inner.startsWith('<div class="page"')
    if (!isPageDiv && inner.startsWith('<div class="page-inner"')) {
      inner = `<div class="page" data-offer-page="${i + 1}">${inner}</div>`
    } else if (!isPageDiv) {
      inner = `<div class="page" data-offer-page="${i + 1}"><div class="page-inner" data-offer-custom="true">${inner}</div></div>`
    } else if (!inner.includes('data-offer-page=')) {
      inner = inner.replace('<div class="page"', `<div class="page" data-offer-page="${i + 1}"`)
    }
    if (editable && !inner.includes('data-doc-editable="full"')) {
      inner = inner.replace('<div class="page"', '<div class="page" data-doc-editable="full"')
    }
    return inner
  })

  const body = pages.join('')
  if (storedHtml.trim().toLowerCase().startsWith('<!doctype') || storedHtml.trim().toLowerCase().startsWith('<html')) {
    let out = storedHtml
    if (editable && !out.includes('data-doc-editable-styles')) {
      out = out.replace('</head>', `<style data-doc-editable-styles>${EDITABLE_STYLES}</style></head>`)
    }
    return out
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
    body{font-family:'Segoe UI',Arial,sans-serif;font-size:13px;color:#1f2937;background:#fff;margin:0;padding:8px}
    ${EDITABLE_STYLES}
  </style></head><body>${body}</body></html>`
}

/** Merge stored page fragments with generated document styles (for print/PDF). */
export function mergeStoredPagesForPrint(generatedHtml: string, storedHtml: string): string {
  const wrapped = wrapStoredDocumentPages(storedHtml, false)
  try {
    const genDoc = new DOMParser().parseFromString(generatedHtml, 'text/html')
    const wrapDoc = new DOMParser().parseFromString(wrapped, 'text/html')
    const styles = Array.from(genDoc.querySelectorAll('style')).map(s => s.outerHTML).join('')
    const title = genDoc.querySelector('title')?.outerHTML ?? '<title>Document</title>'
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/>${title}${styles}</head><body>${wrapDoc.body.innerHTML}</body></html>`
  } catch {
    return wrapped
  }
}

/** Build preview HTML from generated base + optional stored page overrides. */
export function buildDocumentPreviewHtml(generatedHtml: string, storedPagesHtml?: string, editable = true): string {
  const stored = (storedPagesHtml || '').trim()
  if (stored) {
    return wrapStoredDocumentPages(stored, editable)
  }
  return editable ? injectDocumentEditable(generatedHtml) : generatedHtml
}

/** Replace page 1 in stored HTML with freshly generated page while keeping extra pages. */
export function refreshStoredFirstPage(storedPagesHtml: string, generatedHtml: string): string {
  if (!storedPagesHtml?.trim()) return storedPagesHtml
  const fragments = parseOfferPageFragments(storedPagesHtml)

  const doc = new DOMParser().parseFromString(generatedHtml, 'text/html')
  const genPage = doc.querySelector('.page')
  const newFirst = genPage?.outerHTML
    ?? `<div class="page" data-offer-page="1"><div class="page-inner" data-offer-custom="true">${doc.body?.innerHTML ?? ''}</div></div>`

  const firstWrapped = newFirst.startsWith('<div class="page"')
    ? newFirst
    : `<div class="page-inner" data-offer-page="1" data-offer-custom="true">${newFirst}</div>`

  // Single-page snapshot: replace entirely with the live generator output.
  if (fragments.length <= 1) {
    return firstWrapped
  }

  const rest = fragments.slice(1)
  if (isMultiPageOfferHtml(storedPagesHtml) || rest.some(f => f.includes('page-inner'))) {
    return serializeMultiPageCustom([firstWrapped, ...rest])
  }
  return serializeMultiPageCustom([firstWrapped, ...rest])
}

export function hasStoredDocumentPages(html?: string): boolean {
  return !!(html || '').trim()
}

export { countOfferPages, isMultiPageOfferHtml }

/** A4 continuation sheet (~210×297 mm at 96 dpi). */
export const A4_PAGE_SHEET_STYLE = `min-height:1122px;max-width:${A4_SHEET_WIDTH_PX}px;width:100%;margin:0 auto;background:#fff;padding:32px 40px;box-sizing:border-box;display:flex;flex-direction:column;font-family:Arial,sans-serif;font-size:12px;color:#111`

export function createDefaultContinuationPage(pageNumber: number, options?: {
  heading?: string
  subtitle?: string
  accentColor?: string
  footerText?: string
}): string {
  const color = options?.accentColor || '#1a56db'
  const heading = options?.heading || 'Continued'
  const subtitle = options?.subtitle || `Page ${pageNumber}`
  const footer = options?.footerText || 'Continuation page'

  return `<div class="page" data-offer-page="${pageNumber}" data-doc-editable="full" data-doc-page-sheet="true" style="${A4_PAGE_SHEET_STYLE}">
    <div data-section="header" style="flex-shrink:0;padding-bottom:14px;border-bottom:3px solid ${color};margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px">
        <div>
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:.14em;color:#6b7280">Document</div>
          <div style="font-size:20px;font-weight:700;color:#111;margin-top:4px">${heading}</div>
        </div>
        <div style="text-align:right;font-size:10px;color:#9ca3af">${subtitle}</div>
      </div>
    </div>
    <div class="body-content" style="flex:1;min-height:480px;padding:8px 0;line-height:1.65">
      <p><br></p>
    </div>
    <div data-section="footer" style="flex-shrink:0;margin-top:auto;padding-top:14px;border-top:1px solid #e5e7eb;text-align:center;font-size:10px;color:#9ca3af">
      ${footer}
    </div>
  </div>`
}
