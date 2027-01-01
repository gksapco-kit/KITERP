import {
  buildDocumentPreviewHtml,
  wrapStoredDocumentPages,
  mergeStoredPagesForPrint,
  refreshStoredFirstPage,
  countOfferPages,
  injectDocumentExportCss,
  injectInvoicePageSheetNormalizeCss,
  injectPreviewFitCss,
} from '@/lib/documentPreview'
import { escapeDocData } from '@/lib/htmlSafety'

export type PaperSize = 'A4' | '2inch' | '3inch' | '4inch'

/** One draggable / togglable section in the invoice layout editor. */
export interface LayoutSection {
  id: string
  label: string
  visible: boolean
}

/** Default section order and visibility for every invoice template. */
export const DEFAULT_LAYOUT_SECTIONS: LayoutSection[] = [
  { id: 'header',    label: 'Business Header',        visible: true },
  { id: 'meta',      label: 'Invoice Info & Bill To',  visible: true },
  { id: 'items',     label: 'Line Items',              visible: true },
  { id: 'totals',    label: 'Totals & Tax Summary',    visible: true },
  { id: 'gst',       label: 'GST / Supply Info',       visible: true },
  { id: 'footer',    label: 'Bank + Notes + Signature', visible: true },
  { id: 'legal',     label: 'Legal Footer Line',       visible: true },
]

export const INVOICE_TEMPLATE_IDS = [
  'classic', 'modern', 'minimal', 'luxury', 'corporate', 'colorblock', 'compact', 'bold', 'visual',
  'centered', 'letterhead', 'banner', 'executive', 'stripe',
  'gstpro', 'taxcompliance', 'retail', 'sideright', 'framed', 'slimleft', 'premiumright',
  'leftlogo', 'rightlogo',
  'toprightlogobottomleft',
  'topleftlogobottomright',
] as const

export type InvoiceTemplateId = (typeof INVOICE_TEMPLATE_IDS)[number]

/** Retired / legacy ids still accepted from saved settings; not shown in pickers. */
const INVOICE_TEMPLATE_ALIASES: Record<string, InvoiceTemplateId> = {
  footerleft: 'classic',
  footerright: 'classic',
  toprightbottomleft: 'toprightlogobottomleft',
  topleftbottomright: 'topleftlogobottomright',
  topbottom: 'toprightlogobottomleft',
  dual: 'leftlogo',
}

export function normalizeInvoiceTemplateId(id: string | undefined | null): InvoiceTemplateId {
  const key = (id || 'classic').trim().toLowerCase()
  const aliased = INVOICE_TEMPLATE_ALIASES[key] ?? key
  return (INVOICE_TEMPLATE_IDS as readonly string[]).includes(aliased)
    ? (aliased as InvoiceTemplateId)
    : 'classic'
}

export type UrlPosition =
  | 'auto'
  | 'below-address'
  | 'header'
  | 'header-left'
  | 'header-right'
  | 'meta'
  | 'footer'
  | 'footer-left'
  | 'footer-right'

export const URL_POSITION_OPTIONS: { id: UrlPosition; label: string; hint: string }[] = [
  { id: 'auto', label: 'Auto (per theme)', hint: 'Uses the best position for the active template' },
  { id: 'below-address', label: 'Below address', hint: 'Under vendor address in the header' },
  { id: 'header', label: 'Header', hint: 'End of the header section' },
  { id: 'header-left', label: 'Header left', hint: 'Left side of the header' },
  { id: 'header-right', label: 'Header right', hint: 'Right side of the header' },
  { id: 'meta', label: 'Invoice meta', hint: 'Near invoice number / bill to' },
  { id: 'footer', label: 'Footer', hint: 'Above signature & bank details' },
  { id: 'footer-left', label: 'Footer left', hint: 'Bottom-left of the document' },
  { id: 'footer-right', label: 'Footer right', hint: 'Bottom-right of the document' },
]

export const INVOICE_TEMPLATE_LABELS: Record<InvoiceTemplateId, string> = {
  classic: 'Classic',
  modern: 'Modern',
  minimal: 'Minimal',
  luxury: 'Luxury',
  corporate: 'Corporate',
  colorblock: 'Colorblock',
  compact: 'Compact',
  bold: 'Bold',
  visual: 'Visual',
  rightlogo: 'Right Logo',
  leftlogo: 'Left Logo',
  centered: 'Centered',
  letterhead: 'Letterhead',
  banner: 'Banner',
  executive: 'Executive',
  stripe: 'Stripe',
  gstpro: 'GST Pro',
  taxcompliance: 'Professional GST Invoice',
  retail: 'Retail',
  sideright: 'Side Right',
  framed: 'Framed',
  slimleft: 'Slim Left',
  premiumright: 'Premium Right',
  toprightlogobottomleft: 'Top Right Logo · Bottom Left Logo',
  topleftlogobottomright: 'Top Left Logo · Bottom Right Logo',
}

export type LogoShape =
  | 'square' | 'rounded' | 'circle' | 'pill' | 'sharp'
  | 'squircle' | 'oval' | 'diamond' | 'hexagon' | 'arch' | 'shield'

export const LOGO_SHAPES: { id: LogoShape; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'circle', label: 'Circle' },
  { id: 'oval', label: 'Oval' },
  { id: 'pill', label: 'Pill' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'arch', label: 'Arch' },
  { id: 'shield', label: 'Shield' },
]

export function logoShapeBorderRadius(shape: LogoShape = 'rounded'): string {
  switch (shape) {
    case 'circle':
    case 'oval': return '50%'
    case 'pill': return '9999px'
    case 'squircle': return '28%'
    case 'rounded': return '8px'
    case 'square': return '4px'
    case 'arch': return '50% 50% 6px 6px'
    case 'sharp':
    case 'diamond':
    case 'hexagon':
    case 'shield':
      return '0'
    default: return '8px'
  }
}

export interface InvoiceSettings {
  template: InvoiceTemplateId
  color: string
  paper_size: PaperSize
  logo_url?: string
  /** Clip shape for the company logo on printed documents. Default rounded. */
  logo_shape?: LogoShape
  signature_url?: string
  signatory_name?: string
  show_logo: boolean
  show_phone: boolean
  show_description: boolean
  show_hsn: boolean
  show_bank_details: boolean
  show_signature: boolean
  show_tax_breakdown: boolean
  show_notes: boolean
  show_terms: boolean
  show_gstin: boolean
  /** Show vendor + customer PAN on the document (from snapshot or embedded in GSTIN). Default true. */
  show_pan?: boolean
  /** Show vendor mobile in the header (snapshot `vendor_phone`). Default false. */
  show_vendor_phone?: boolean
  /** Show vendor email in the header (`vendor_email`). Default false. */
  show_vendor_email?: boolean
  /** Line-items table first column heading (e.g. SERVICES). Default ITEM. */
  items_section_label?: string
  /** Show tax % beside line tax amount (e.g. 49500 (18%)). Default false. */
  show_line_tax_rate?: boolean
  /** Label for the amount-paid row in totals (default Amount Paid). */
  amount_paid_label?: string
  /** Line AMOUNT column shows tax-inclusive total (reference GST invoices). */
  line_amount_includes_tax?: boolean
  /** Totals panel label for the grand total row (default Total). */
  total_amount_label?: string
  /** Show the Subtotal row above tax lines in the totals panel. Default true. */
  show_totals_subtotal?: boolean
  /** Line-items qty column heading (default QTY). */
  qty_column_label?: string
  /** Use dd/mm/yyyy in the reference GST meta bar. */
  invoice_date_format_slash?: boolean
  /** Uppercase “AUTHORISED SIGNATORY FOR” (reference GST). */
  signatory_heading_uppercase?: boolean
  /** Where to print amount in words — reference GST uses a block below bank/totals. */
  amount_in_words_position?: 'totals' | 'footer'
  /** Heading above the words line (default Total Amount (in words)). */
  amount_in_words_label?: string
  /** Append “Only” after whole-rupee totals (off for reference GST PDFs). */
  amount_in_words_trailing_only?: boolean
  show_shipping_address: boolean
  show_place_of_supply: boolean
  bank_name?: string
  account_number?: string
  ifsc_code?: string
  account_holder_name?: string
  upi_id?: string
  default_notes?: string
  default_terms?: string
  default_payment_terms?: string
  /** Prefix for auto-generated document numbers (e.g. INV, CAR/HO). Empty uses the system default. */
  number_prefix?: string
  /** Optional suffix appended after the sequence segment (e.g. BR01). */
  number_suffix?: string
  /** Show a sequential item number (#) column in the line-items table. */
  show_item_numbers?: boolean
  /** Show the Discount column in the line-items table. */
  show_discount?: boolean
  /** Where to display discounts: per-item column, summary row in totals, or both. Default 'both'. */
  discount_display?: 'column' | 'summary' | 'both'
  /** Custom label for the discount row in totals (default "Discount"). */
  discount_label?: string

  // ── Tax display settings ──────────────────────────────────────────
  /** Show the taxable amount row (subtotal after discount) in the totals block. */
  show_taxable_amount?: boolean
  /** Show the round-off row in the totals block. */
  show_round_off?: boolean
  /** Show total amount in words below the totals block. */
  show_amount_in_words?: boolean
  /** Show a note that prices are inclusive of all taxes. */
  show_tax_inclusive_note?: boolean
  /** Custom label for the combined tax row when breakdown is hidden (default "Tax"). */
  tax_label?: string
  /** Custom label for CGST rows (default "CGST"). */
  cgst_label?: string
  /** Custom label for SGST rows (default "SGST"). */
  sgst_label?: string
  /** Custom label for IGST rows (default "IGST"). */
  igst_label?: string

  /** Optional stamp/label text on the document (e.g. "ORIGINAL", "DUPLICATE", "DRAFT"). */
  watermark?: string
  /** Where to place the watermark stamp. Default 'diagonal'. */
  watermark_position?: 'top' | 'bottom' | 'diagonal'
  /** Font size of the watermark stamp. Default 'md'. */
  watermark_size?: 'sm' | 'md' | 'lg'
  /** Opacity of the watermark stamp (0–1). Default 0.15 for top/bottom, 0.07 for diagonal. */
  watermark_opacity?: number
  /** Extra whitespace margin (mm) added on all sides when downloading as PDF. Default 5. */
  pdf_margin?: number
  /** PDF page orientation. Default portrait. */
  pdf_orientation?: 'portrait' | 'landscape'
  /** JPEG quality for PDF image rendering (0–1). Default 0.98 = high. */
  pdf_image_quality?: number
  /** Show a product thumbnail image alongside each line item. Default false. */
  show_product_images?: boolean
  /** Show the vendor/business address in the invoice header. Default true. */
  show_vendor_address?: boolean
  /** Show the Bill To / customer section on the invoice. Default true. */
  show_customer_address?: boolean
  /** Global font size scale applied to the entire document. Default 'md'. */
  font_size_scale?: 'sm' | 'md' | 'lg'
  /** Ordered list of layout sections; controls position and visibility. */
  layout_sections?: LayoutSection[]

  // ── QR Code ──────────────────────────────────────────────────────────
  /** Data URL or URL of a QR code image to print on the document. */
  qr_code_url?: string
  /** Whether to print the QR code on the document. Default false. */
  show_qr_code?: boolean
  /** Optional label shown below the QR code (e.g. "Scan to Pay", "Verify"). */
  qr_code_label?: string
  /** Where to place the QR code. Default 'footer'. */
  qr_code_position?: 'footer' | 'header'

  // ── Website URL ────────────────────────────────────────────────────────
  /** Custom website / store URL printed on the document. Empty string = hidden. */
  website_url?: string
  /** Show website URL on the document. Default false. */
  show_url?: boolean
  /** Where to place the URL. 'auto' picks the best spot per template theme. */
  url_position?: UrlPosition

  // ── Additional visibility toggles ────────────────────────────────────
  /** Show customer email in the Bill To section. Default true. */
  show_customer_email?: boolean
  /** Show financial year (F.Y.) in the invoice meta box. Default true. */
  show_financial_year?: boolean
  /** Show due date in the invoice meta box. Default true. */
  show_due_date?: boolean
  /** Show booking/reference number in the header. Default true. */
  show_booking_number?: boolean
  /** Show PO / sales order number in the invoice meta panel. Default true. */
  show_order_number?: boolean
  /** Label for PO / order ref in the meta panel (default "PO No."). */
  order_number_label?: string
  /** Show the copy label ("ORIGINAL FOR RECIPIENT") in the header. Default true. */
  show_copy_label?: boolean
  /** Show the Amount Paid row in totals. Default true. */
  show_amount_paid?: boolean
  /** Show the Balance Due row in totals. Default true. */
  show_balance_due?: boolean
  /** Show the legal footer line ("Computer generated invoice..."). Default true. */
  show_legal_note?: boolean
  /** Show Payment Terms in the GST Info / footer area. Default true. */
  show_payment_terms?: boolean

  // ── Thermal receipt (2"/3"/4" paper) text + sizing overrides ──────────────
  // Blank / unset = use the built-in default for the paper size.
  /** Heading printed under the shop details (default "TAX INVOICE"). */
  receipt_title?: string
  /** Footer line printed at the bottom (default "Computer generated. Valid tax invoice."). */
  receipt_footer_text?: string
  /** Caption under the signature line (default "Authorised Signatory"). */
  receipt_signature_label?: string
  /** Body text size in px. */
  receipt_font_size?: number
  /** Shop name / TOTAL text size in px. */
  receipt_header_font_size?: number
  /** Website URL text size in px. Unset = built-in size for the paper width. */
  receipt_url_font_size?: number
  /** Document title size in px (e.g. "Sales Bill"). Unset = same as the heading size. */
  receipt_title_font_size?: number
  /** Logo height in px. */
  receipt_logo_height?: number
  /** Row line-height multiplier (e.g. 1.6). */
  receipt_line_spacing?: number

  /** Custom multi-page HTML from template editor (inline edits + extra pages). */
  template_pages_html?: string
}

/** Built-in thermal receipt sizes per paper width (used when no override is set). */
export function thermalDefaults(paperSize: PaperSize): {
  fontSize: number
  headerFontSize: number
  urlFontSize: number
  logoHeight: number
  lineSpacing: number
} {
  return {
    fontSize: paperSize === '2inch' ? 8 : paperSize === '3inch' ? 9 : 10,
    headerFontSize: paperSize === '2inch' ? 11 : 13,
    urlFontSize: paperSize === '2inch' ? 7 : 8,
    logoHeight: paperSize === '2inch' ? 28 : paperSize === '3inch' ? 34 : 36,
    lineSpacing: 1.6,
  }
}

/** Slider limits for the thermal receipt size overrides. */
export const THERMAL_SIZE_LIMITS = {
  fontSize: { min: 6, max: 16 },
  headerFontSize: { min: 8, max: 24 },
  urlFontSize: { min: 6, max: 22 },
  titleFontSize: { min: 8, max: 32 },
  logoHeight: { min: 16, max: 90 },
  lineSpacing: { min: 1, max: 2.4 },
} as const

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/** Layout id for the Infocomx / CAREATOR-style reference GST PDF. */
export const REFERENCE_GST_TEMPLATE_ID: InvoiceTemplateId = 'taxcompliance'

export const PAPER_SIZES: { id: PaperSize; label: string; sub: string; cssSize: string; maxWidth: string }[] = [
  { id: 'A4',     label: 'A4',     sub: '210 × 297 mm',  cssSize: 'A4',         maxWidth: '800px' },
  { id: '4inch',  label: '4"',     sub: '104 mm wide',   cssSize: '104mm auto', maxWidth: '98mm'  },
  { id: '3inch',  label: '3"',     sub: '80 mm wide',    cssSize: '80mm auto',  maxWidth: '74mm'  },
  { id: '2inch',  label: '2"',     sub: '58 mm wide',    cssSize: '58mm auto',  maxWidth: '52mm'  },
]

const _INVOICE_SETTINGS_BASE: InvoiceSettings = {
  template: 'classic',
  color: '#1a56db',
  paper_size: 'A4',
  logo_shape: 'rounded',
  show_logo: true,
  show_phone: true,
  show_description: true,
  show_hsn: true,
  show_bank_details: true,
  show_signature: true,
  show_tax_breakdown: true,
  show_notes: true,
  show_terms: false,
  show_gstin: true,
  show_pan: true,
  show_vendor_phone: false,
  show_shipping_address: false,
  show_place_of_supply: true,
  show_item_numbers: false,
  show_discount: false,
  discount_display: 'both',
  discount_label: 'Discount',
  show_taxable_amount: false,
  show_round_off: true,
  show_amount_in_words: true,
  show_tax_inclusive_note: false,
  tax_label: 'Tax',
  cgst_label: 'CGST',
  sgst_label: 'SGST',
  igst_label: 'IGST',
  show_product_images: false,
  show_vendor_address: true,
  show_customer_address: true,
  watermark: '',
  pdf_margin: 5,
  pdf_orientation: 'portrait',
  pdf_image_quality: 0.98,
  font_size_scale: 'md',
  layout_sections: DEFAULT_LAYOUT_SECTIONS,
  show_qr_code: false,
  qr_code_label: 'Scan to Pay',
  qr_code_position: 'footer',
  show_url: false,
  url_position: 'auto',
  show_customer_email: true,
  show_financial_year: true,
  show_due_date: true,
  show_booking_number: true,
  show_order_number: true,
  order_number_label: 'PO No.',
  show_copy_label: true,
  show_amount_paid: true,
  show_balance_due: true,
  show_legal_note: true,
  show_payment_terms: true,
}

/** Preview-only sample document aligned with the reference GST PDF. */
export const REFERENCE_GST_PREVIEW_SAMPLE: Record<string, unknown> = {
  invoice_number: 'CAR260805',
  created_at: '2026-08-11T00:00:00.000Z',
  due_date: '2026-08-26',
  financial_year: '2026-27',
  customer_name: 'CAREATOR TECHNOLOGIES PRIVATE LIMITED',
  customer_phone: '8050033111',
  customer_gstin: '36AADCV9163H1ZZ',
  customer_pan: 'AADCV9163H',
  place_of_supply: 'Telangana',
  billing_address: {
    street: 'RAM SVR Plot No-4/2, Sector 1 HUDA Techno Enclave, Madhapur',
    city: 'Hyderabad',
    state: 'Telangana',
    postal_code: '500081',
  },
  items: [
    {
      name: 'AMAR',
      description: 'Jul 5 to 4 Aug 2026',
      qty: 1,
      unit: 'MON',
      rate: 275000,
      discount: 0,
      cgst_rate: 9,
      sgst_rate: 9,
      cgst_amt: 24750,
      sgst_amt: 24750,
      igst_amt: 0,
      total: 324500,
    },
  ],
  subtotal: 275000,
  discount_amount: 0,
  taxable_amount: 275000,
  cgst_amount: 24750,
  sgst_amount: 24750,
  igst_amount: 0,
  total_tax: 49500,
  round_off: 0,
  total: 324500,
  amount_paid: 0,
  balance_due: 324500,
  order_number: 'PO-2408-001',
  booking_number: 'BK-77821',
  payment_terms: '50% advance; balance within 15 days of invoice date.',
  notes: 'Please quote invoice number on all remittances.',
  shipping_address: {
    label: 'CAREATOR — Dispatch',
    street: 'Plot 12, Industrial Estate, Uppal',
    city: 'Hyderabad',
    state: 'Telangana',
    postal_code: '500039',
  },
}

/**
 * Turn on every optional invoice block (line columns, totals, GST/shipping, footer extras).
 * Use when you want the same *components* as a full tax invoice PDF (logo, meta, table,
 * tax split, amount in words, bank, notes, signature, etc.) without matching pixel-perfect layout.
 * Layout sections are reset to default order with all visible.
 */
/** One-click preset: professional Indian GST invoice (layout, fields, typography). */
export function applyProfessionalInvoicePreset(base: InvoiceSettings): InvoiceSettings {
  return applyReferenceInvoicePreset(base)
}

/**
 * Reference / professional Indian GST invoice: logo, meta, SERVICES table,
 * bank + totals, amount in words, signature.
 */
export function applyReferenceInvoicePreset(base: InvoiceSettings): InvoiceSettings {
  return {
    ...applyAllInvoiceComponentsPreset(base),
    template: REFERENCE_GST_TEMPLATE_ID,
    color: base.color || '#1e3a5f',
    show_item_numbers: false,
    show_hsn: false,
    show_booking_number: false,
    show_financial_year: false,
    show_order_number: false,
    show_vendor_phone: true,
    show_vendor_email: true,
    show_url: true,
    url_position: 'below-address',
    show_pan: true,
    show_taxable_amount: true,
    show_tax_breakdown: true,
    show_amount_in_words: true,
    show_amount_paid: true,
    amount_paid_label: 'Received Amount',
    show_place_of_supply: true,
    show_notes: false,
    show_terms: false,
    show_qr_code: false,
    items_section_label: 'SERVICES',
    show_line_tax_rate: true,
    show_discount: false,
    show_product_images: false,
    show_legal_note: false,
    show_round_off: false,
    show_balance_due: true,
    line_amount_includes_tax: true,
    total_amount_label: 'Total Amount',
    show_totals_subtotal: false,
    qty_column_label: 'QTY.',
    invoice_date_format_slash: true,
    signatory_heading_uppercase: true,
    amount_in_words_position: 'footer',
    amount_in_words_label: 'Total Amount (in words)',
    amount_in_words_trailing_only: false,
    show_bank_details: base.show_bank_details !== false,
  }
}

/** Default for new invoice templates — reference Indian GST (CAREATOR / Infocomx-style). */
export const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = applyReferenceInvoicePreset({
  ..._INVOICE_SETTINGS_BASE,
  template: REFERENCE_GST_TEMPLATE_ID,
})

export function applyAllInvoiceComponentsPreset(base: InvoiceSettings): InvoiceSettings {
  return {
    ...base,
    layout_sections: DEFAULT_LAYOUT_SECTIONS.map(s => ({ ...s, visible: true })),
    show_logo: true,
    show_phone: true,
    show_description: true,
    show_hsn: true,
    show_bank_details: true,
    show_signature: true,
    show_tax_breakdown: true,
    show_notes: true,
    show_terms: true,
    show_gstin: true,
    show_pan: true,
    show_vendor_phone: true,
    show_shipping_address: true,
    show_place_of_supply: true,
    show_item_numbers: true,
    show_discount: true,
    discount_display: 'both',
    show_taxable_amount: true,
    show_round_off: true,
    show_amount_in_words: true,
    show_tax_inclusive_note: true,
    show_product_images: true,
    show_vendor_address: true,
    show_customer_address: true,
    show_url: true,
    url_position: base.url_position ?? 'auto',
    show_qr_code: true,
    qr_code_position: base.qr_code_position ?? 'footer',
    show_customer_email: true,
    show_financial_year: true,
    show_due_date: true,
    show_booking_number: true,
    show_order_number: true,
    order_number_label: 'PO No.',
    show_copy_label: true,
    show_amount_paid: true,
    show_balance_due: true,
    show_legal_note: true,
    show_payment_terms: true,
    show_vendor_email: true,
  }
}

/**
 * When a display toggle is on, ensure the matching layout section is visible so
 * `applyLayout` does not strip blocks the user asked to show.
 * Never hides sections — only turns visibility on.
 */
export function alignLayoutSectionsWithDisplayOptions(settings: InvoiceSettings): InvoiceSettings {
  const sections: LayoutSection[] = (settings.layout_sections?.length
    ? settings.layout_sections
    : DEFAULT_LAYOUT_SECTIONS
  ).map(s => ({ ...s }))

  const reveal = (id: string) => {
    const sec = sections.find(s => s.id === id)
    if (sec) sec.visible = true
  }

  const headerOn =
    settings.show_logo
    || settings.show_vendor_address !== false
    || settings.show_gstin
    || (settings.show_pan ?? true)
    || (settings.show_vendor_phone ?? false)
    || (settings.show_vendor_email ?? false)
    || (settings.show_url ?? false)
    || (settings.show_copy_label ?? true)
  if (headerOn) reveal('header')

  const metaOn =
    (settings.show_due_date ?? true)
    || (settings.show_financial_year ?? true)
    || (settings.show_order_number ?? true)
    || (settings.show_booking_number ?? true)
    || settings.show_customer_address !== false
    || settings.show_phone
    || (settings.show_customer_email ?? true)
    || settings.show_gstin
    || (settings.show_pan ?? true)
    || settings.show_place_of_supply
    || settings.show_shipping_address
    || (settings.show_payment_terms ?? true)
  if (metaOn) reveal('meta')

  reveal('items')

  const totalsOn =
    settings.show_tax_breakdown
    || (settings.show_amount_paid ?? true)
    || (settings.show_balance_due ?? true)
    || showAmountInWordsEnabled(settings)
    || settings.show_bank_details
    || settings.show_notes
    || settings.show_terms
    || settings.show_signature
    || (settings.show_qr_code ?? false)
    || settings.show_discount
    || (settings.show_taxable_amount ?? false)
    || (settings.show_round_off ?? false)
  if (totalsOn) {
    reveal('totals')
    reveal('footer')
  }

  if (settings.show_gstin || settings.show_place_of_supply || (settings.show_pan ?? true)) {
    reveal('gst')
  }
  if (settings.show_legal_note ?? true) reveal('legal')

  return { ...settings, layout_sections: sections }
}

/** Defaults when quotation template settings have never been saved. */
export const DEFAULT_QUOTATION_SETTINGS: InvoiceSettings = {
  ...DEFAULT_INVOICE_SETTINGS,
  show_amount_paid: false,
  show_balance_due: false,
  show_terms: true,
  show_payment_terms: false,
  default_terms: 'This quotation is valid until the date shown above. Prices are subject to change after expiry.',
}

export type InvoiceColorPaletteId = 'professional' | 'fresh' | 'vivid' | 'warm'

export const INVOICE_COLOR_PALETTE_GROUPS: { id: InvoiceColorPaletteId | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'professional', label: 'Professional' },
  { id: 'fresh', label: 'Fresh' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'warm', label: 'Warm' },
]

export const TEMPLATE_COLORS: {
  label: string
  value: string
  palette: InvoiceColorPaletteId
}[] = [
  { label: 'Blue',    value: '#1a56db', palette: 'professional' },
  { label: 'Teal',    value: '#0694a2', palette: 'fresh' },
  { label: 'Green',   value: '#057a55', palette: 'fresh' },
  { label: 'Purple',  value: '#6c2bd9', palette: 'vivid' },
  { label: 'Red',     value: '#c81e1e', palette: 'warm' },
  { label: 'Orange',  value: '#b45309', palette: 'warm' },
  { label: 'Slate',   value: '#334155', palette: 'professional' },
  { label: 'Rose',    value: '#9d174d', palette: 'vivid' },
  { label: 'Indigo',  value: '#4f46e5', palette: 'professional' },
  { label: 'Sky',     value: '#0284c7', palette: 'fresh' },
  { label: 'Emerald', value: '#10b981', palette: 'fresh' },
  { label: 'Amber',   value: '#f59e0b', palette: 'warm' },
  { label: 'Pink',    value: '#ec4899', palette: 'vivid' },
  { label: 'Violet',  value: '#7c3aed', palette: 'vivid' },
  { label: 'Navy',    value: '#1e40af', palette: 'professional' },
  { label: 'Gold',    value: '#ca8a04', palette: 'warm' },
]

export function getTemplateColorLabel(hex: string): string {
  const match = TEMPLATE_COLORS.find(c => c.value.toLowerCase() === hex.toLowerCase())
  return match?.label ?? 'Custom'
}

import { resolveInfocomxLogoUrl } from '@/lib/infocomxBranding'
import { mayUseInfocomxHrAssetsForSlug } from '@/lib/infocomxVendorScope'
import { vendorApi, type StoreRecord } from '@/api/vendor'
import { useAuthStore } from '@/stores/authStore'
import { useVendorStore } from '@/stores/vendorStore'
import { buildCustomerStoreLink } from '@/lib/liveStorefrontUrl'
import {
  resolveMediaUrl,
  browserDisplayUrl,
  fetchAsDataUrl,
  normalizeStorageImageUrl,
  openPrintWindow,
  downloadAsPdf,
  downloadAsEditableWord,
  generatePdfBlob,
  loadHtml2Pdf,
  preloadPdfEngine,
  triggerBlobDownload,
} from './printUtils'

// ── POS-specific invoice settings ────────────────────────────────────────────
// POS receipt overrides live on the server (vendor.settings.pos_receipt_settings); read them
// with `usePosReceiptSettings()` from '@/hooks/useVendor'. The old per-browser localStorage
// copy is only handled by '@/lib/posReceiptLegacyStorage' (one-time migration).

export type InvData = Record<string, unknown>

function isQuotationDoc(inv: InvData): boolean {
  return inv.invoice_type === 'estimate'
}

/** Rewrite invoice-centric labels in generated HTML for quotation documents. */
function applyQuotationLabels(html: string, inv: InvData): string {
  if (!isQuotationDoc(inv)) return html
  let out = html
  out = out.replace(/<title>Invoice /g, '<title>Quotation ')
  out = out.replace(/TAX INVOICE/g, 'QUOTATION')
  out = out.replace(/(?<=>)INVOICE(?=<)/g, 'QUOTATION')
  out = out.replace(/Invoice No\.?/g, 'Quotation No.')
  out = out.replace(/Invoice Date/g, 'Quotation Date')
  out = out.replace(/Due Date/g, 'Valid Until')
  out = out.replace(/>Due:</g, '>Valid:')
  out = out.replace(/>Due </g, '>Valid ')
  out = out.replace(/Computer generated invoice[^<]*/gi, 'Computer generated quotation.')
  out = out.replace(/valid tax invoice/gi, 'valid quotation')
  out = out.replace(/<tr[^>]*>[\s\S]*?Amount Paid[\s\S]*?<\/tr>/gi, '')
  out = out.replace(/<tr[^>]*>[\s\S]*?Balance Due[\s\S]*?<\/tr>/gi, '')
  out = out.replace(/Balance Due:/g, '')
  out = out.replace(/Paid in Full/g, '')
  return out
}

function fmt(n: unknown): string {
  return `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
}

function fmtDate(d?: string | null): string {
  if (!d) return ''
  try { return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) } catch { return d }
}

function fmtDateSlash(d?: string | null): string {
  if (!d) return ''
  try {
    const dt = new Date(d)
    const dd = String(dt.getDate()).padStart(2, '0')
    const mm = String(dt.getMonth() + 1).padStart(2, '0')
    return `${dd}/${mm}/${dt.getFullYear()}`
  } catch {
    return d
  }
}

function formatInvoiceDate(inv: InvData, settings: InvoiceSettings): string {
  const raw = (inv.invoice_date as string) || (inv.created_at as string)
  return settings.invoice_date_format_slash ? fmtDateSlash(raw) : invoiceDisplayDate(inv)
}

function lineItemTaxable(it: InvData): number {
  const qty = Number(it.qty || it.quantity || 0)
  const rate = Number(it.rate || it.price || 0)
  const disc = Number(it.discount || 0)
  return qty * rate - disc
}

function lineItemAmount(it: InvData, settings: InvoiceSettings): number {
  const tax = Number(it.cgst_amt || 0) + Number(it.sgst_amt || 0) + Number(it.igst_amt || 0)
  if (settings.line_amount_includes_tax) {
    const stored = Number(it.total || 0)
    if (stored > 0) return stored
    return lineItemTaxable(it) + tax
  }
  return lineItemTaxable(it)
}

/** Horizontal invoice no / date / due row (reference GST PDF). */
function referenceGstMetaBarHtml(inv: InvData, settings: InvoiceSettings): string {
  const parts: string[] = [
    `<span><span style="color:#4b5563">Invoice No.:</span> <strong style="font-family:monospace;color:#111">${inv.invoice_number}</strong></span>`,
    `<span><span style="color:#4b5563">Invoice Date:</span> <strong>${formatInvoiceDate(inv, settings)}</strong></span>`,
  ]
  if (settings.show_due_date ?? true) {
    parts.push(
      `<span><span style="color:#4b5563">Due Date:</span> <strong>${inv.due_date ? fmtDateSlash(inv.due_date as string) : '—'}</strong></span>`,
    )
  }
  if ((settings.show_financial_year ?? true) && inv.financial_year) {
    parts.push(
      `<span><span style="color:#4b5563">F.Y.:</span> <strong>${inv.financial_year}</strong></span>`,
    )
  }
  const bookingRef = String(inv.booking_number || '').trim()
  const poRef = invoicePoOrOrderRef(inv)
  if ((settings.show_order_number ?? true) && poRef && !hideOrderRefForBooking(settings, bookingRef)) {
    parts.push(
      `<span><span style="color:#4b5563">${orderRefMetaLabel(settings)}:</span> <strong style="font-family:monospace;color:#111">${poRef}</strong></span>`,
    )
  }
  if ((settings.show_booking_number ?? true) && bookingRef) {
    parts.push(
      `<span><span style="color:#4b5563">Booking No.:</span> <strong style="font-family:monospace;color:#111">${bookingRef}</strong></span>`,
    )
  }
  return `<div class="inv-gst-meta-bar" style="display:flex;flex-wrap:wrap;gap:8px 22px;align-items:center;font-size:9px;margin-bottom:14px;padding:8px 12px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px">${parts.join('')}</div>`
}

function referenceGstBillToCard(
  inv: InvData,
  settings: InvoiceSettings,
  accent: string,
  billAddr: string,
): string {
  if (settings.show_customer_address === false) return ''
  const placeOfSupply = inv.place_of_supply as string | null
  const isInterState = Boolean(inv.is_inter_state)
  return `<div class="inv-gst-bill-to" style="padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;background:#fafbfc;border-left:3px solid ${accent};height:100%">
      <div style="font-size:10px;font-weight:700;letter-spacing:.12em;color:#6b7280;margin-bottom:8px">BILL TO</div>
      <div style="font-size:14px;font-weight:700;color:#111">${inv.customer_name || ''}</div>
      ${billAddr ? `<div style="font-size:10px;color:#4b5563;margin-top:6px;line-height:1.55">${billAddr}</div>` : ''}
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:10px;color:#4b5563;margin-top:4px">Mobile: ${inv.customer_phone}</div>` : ''}
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:10px;color:#4b5563;margin-top:2px">Email: ${inv.customer_email}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:10px;color:#4b5563;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
      ${(settings.show_pan ?? true) && resolveCustomerPan(inv) ? `<div class="inv-customer-pan" style="font-size:10px;color:#4b5563;margin-top:2px">PAN Number: ${resolveCustomerPan(inv)}</div>` : ''}
      ${settings.show_place_of_supply && placeOfSupply ? `<div style="font-size:10px;color:#4b5563;margin-top:2px">Place of Supply: ${placeOfSupply}</div>` : ''}
      ${settings.show_place_of_supply && placeOfSupply ? `<div style="font-size:10px;color:#4b5563;margin-top:2px">Supply Type: ${isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</div>` : ''}
    </div>`
}

function referenceGstShipToCard(inv: InvData, settings: InvoiceSettings, accent: string): string {
  const shipAddr = resolveInvoiceShippingAddress(inv)
  if (!settings.show_shipping_address || !shipAddr) return ''
  const shipBody = vendorAddr(shipAddr)
  return `<div class="inv-gst-ship-to" style="padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;background:#fff;border-left:3px solid ${accent};height:100%">
      <div style="font-size:10px;font-weight:700;letter-spacing:.12em;color:#6b7280;margin-bottom:8px">SHIP TO</div>
      ${shipAddr?.label ? `<div style="font-size:13px;font-weight:700;color:#111">${shipAddr.label}</div>` : ''}
      ${shipBody ? `<div style="font-size:10px;color:#4b5563;margin-top:6px;line-height:1.55">${shipBody}</div>` : ''}
    </div>`
}

function referenceGstPaymentTermsBlock(inv: InvData, settings: InvoiceSettings): string {
  const rawPayTerms = String((inv.payment_terms as string) || settings.default_payment_terms || '').trim()
  const payTerms = (settings.show_payment_terms ?? true) ? rawPayTerms : ''
  if (!payTerms) return ''
  return `<div class="inv-gst-payment-terms" style="margin-bottom:14px;padding:10px 14px;border:1px solid #e5e7eb;border-radius:8px;background:#f8fafc;font-size:11px;color:#374151">
      <span style="font-weight:700;color:#6b7280;font-size:10px;letter-spacing:.08em;text-transform:uppercase">Payment Terms</span>
      <div style="margin-top:6px;line-height:1.5">${payTerms}</div>
    </div>`
}

/** Bill To / Ship To grid + payment terms (Professional GST display options). */
function referenceGstCustomerAreaHtml(
  inv: InvData,
  settings: InvoiceSettings,
  accent: string,
  billAddr: string,
): string {
  const bill = referenceGstBillToCard(inv, settings, accent, billAddr)
  const ship = referenceGstShipToCard(inv, settings, accent)
  const pay = referenceGstPaymentTermsBlock(inv, settings)
  let pair = ''
  if (bill && ship) {
    pair = `<div class="inv-gst-bill-ship-row" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;align-items:stretch">${bill}${ship}</div>`
  } else if (bill) {
    pair = `<div style="margin-bottom:14px">${bill}</div>`
  } else if (ship) {
    pair = `<div style="margin-bottom:14px">${ship}</div>`
  }
  return `${pair}${pay}`
}

function invoiceDisplayDate(inv: InvData): string {
  return fmtDate((inv.invoice_date as string) || (inv.created_at as string))
}

function invoicePoOrOrderRef(inv: InvData): string {
  return String(inv.order_number || inv.po_number || '').trim()
}

function orderRefMetaLabel(settings: InvoiceSettings): string {
  const custom = String(settings.order_number_label || '').trim()
  return custom || 'PO No.'
}

/** A booking invoice should show Booking No., not the product-order "PO No." row. */
function hideOrderRefForBooking(settings: InvoiceSettings, bookingRef: string): boolean {
  if (!bookingRef) return false
  const custom = String(settings.order_number_label || '').trim()
  return !custom || custom === 'PO No.'
}

/** Left meta panel rows: invoice no, date, due date, F.Y., PO / order ref (classic-style box). */
function classicMetaDetailBoxHtml(inv: InvData, settings: InvoiceSettings): string {
  const rows: string[] = []
  const label = 'color:#6b7280;font-size:9px'
  const value = 'font-size:10px'
  rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">
        <span style="${label}">Invoice No.</span>
        <span style="font-weight:700;font-family:monospace;${value}">${inv.invoice_number}</span>
      </div>`)
  rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">
        <span style="${label}">Date</span>
        <span style="${value}">${invoiceDisplayDate(inv)}</span>
      </div>`)
  if (settings.show_due_date ?? true) {
    rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">
        <span style="${label}">Due Date</span>
        <span style="${value}">${inv.due_date ? fmtDate(inv.due_date as string) : '—'}</span>
      </div>`)
  }
  if ((settings.show_financial_year ?? true) && inv.financial_year) {
    rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">
        <span style="${label}">F.Y.</span>
        <span style="${value}">${inv.financial_year}</span>
      </div>`)
  }
  const bookingRef = String(inv.booking_number || '').trim()
  const poRef = invoicePoOrOrderRef(inv)
  if ((settings.show_order_number ?? true) && poRef && !hideOrderRefForBooking(settings, bookingRef)) {
    rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline">
        <span style="${label}">${orderRefMetaLabel(settings)}</span>
        <span style="font-family:monospace;font-weight:600;${value}">${poRef}</span>
      </div>`)
  }
  if ((settings.show_booking_number ?? true) && bookingRef) {
    rows.push(`<div style="display:flex;justify-content:space-between;align-items:baseline">
        <span style="${label}">Booking No.</span>
        <span style="font-family:monospace;font-weight:600;${value}">${bookingRef}</span>
      </div>`)
  }
  return rows.join('')
}

const TH_DESC_VARIANT = '[Variant note]'
const TH_DESC_HSN = '[HSN note]'
const TH_DESC_QTY = '[Qty note]'
const TH_DESC_RATE = '[Rate note]'
const TH_DESC_TAX = '[Tax note]'
const TH_DESC_TAGS: Array<{ key: keyof ThermalLineDescParts; tag: string }> = [
  { key: 'variant', tag: TH_DESC_VARIANT },
  { key: 'hsn', tag: TH_DESC_HSN },
  { key: 'qty', tag: TH_DESC_QTY },
  { key: 'rate', tag: TH_DESC_RATE },
  { key: 'tax', tag: TH_DESC_TAX },
]

type ThermalLineDescParts = { variant: string; hsn: string; qty: string; rate: string; tax: string }

/** Escape minimal HTML for monospace thermal output */
function thermalEsc(s: string): string {
  // Data reaching the thermal template has already been HTML-escaped once by
  // generateInvoiceHtml (escapeDocData). Escaping again would turn "&#39;" into "&amp;#39;"
  // and show literal "&#39;" on the receipt, so this is intentionally a pass-through.
  return String(s)
}

/**
 * Split merged line description (Create Invoice modal) into main text + note parts.
 */
function parseThermalLineDescription(raw: unknown): { main: string; parts: ThermalLineDescParts } {
  const s = String(raw || '')
  const empty: ThermalLineDescParts = { variant: '', hsn: '', qty: '', rate: '', tax: '' }
  const hits = TH_DESC_TAGS.map(({ tag, key }) => ({ key, tag, idx: s.indexOf(tag) }))
    .filter(h => h.idx >= 0)
  if (hits.length === 0) {
    return { main: s.trim(), parts: empty }
  }
  hits.sort((a, b) => a.idx - b.idx)
  const stripLead = (t: string) => t.replace(/^\s*\n?/, '').trim()
  const main = s.slice(0, hits[0].idx).trimEnd()
  const parts = { ...empty }
  for (let i = 0; i < hits.length; i++) {
    const { key, tag, idx } = hits[i]
    const start = idx + tag.length
    const end = i + 1 < hits.length ? hits[i + 1].idx : s.length
    parts[key] = stripLead(s.slice(start, end))
  }
  return { main, parts }
}

function thermalItemDetailsCell(it: InvData, settings: InvoiceSettings, rowFs: string): string {
  const name = thermalEsc(String(it.name || '').trim())
  const descRaw = parseThermalLineDescription(it.description)
  const mainDesc = descRaw.main.trim()
  const lineName = String(it.name || '').trim()
  const showMainDesc = mainDesc && mainDesc !== lineName
  const hsnCode = thermalEsc(String((it as Record<string, unknown>).hsn_sac || (it as Record<string, unknown>).hsn_code || '').trim())
  const taxPct = Number((it as Record<string, unknown>).tax_rate ?? (it as Record<string, unknown>).gst_rate ?? 0)
  const showTax = settings.show_tax_breakdown !== false && taxPct > 0

  const sub: string[] = []
  if (showMainDesc) sub.push(`<div style="font-size:${rowFs};opacity:.88;line-height:1.35">${thermalEsc(mainDesc)}</div>`)
  if (descRaw.parts.variant) {
    sub.push(`<div style="font-size:${rowFs};opacity:.85;line-height:1.35">Var: ${thermalEsc(descRaw.parts.variant)}</div>`)
  }
  if (descRaw.parts.hsn) {
    sub.push(`<div style="font-size:${rowFs};opacity:.85;line-height:1.35">HSN: ${thermalEsc(descRaw.parts.hsn)}</div>`)
  } else if (hsnCode) {
    sub.push(`<div style="font-size:${rowFs};opacity:.85;line-height:1.35">HSN ${hsnCode}</div>`)
  }
  if (descRaw.parts.qty) {
    sub.push(`<div style="font-size:${rowFs};opacity:.82;line-height:1.35">Q: ${thermalEsc(descRaw.parts.qty)}</div>`)
  }
  if (descRaw.parts.rate) {
    sub.push(`<div style="font-size:${rowFs};opacity:.82;line-height:1.35">R: ${thermalEsc(descRaw.parts.rate)}</div>`)
  }
  if (descRaw.parts.tax) {
    sub.push(`<div style="font-size:${rowFs};opacity:.82;line-height:1.35">Tax: ${thermalEsc(descRaw.parts.tax)}</div>`)
  } else if (showTax) {
    sub.push(`<div style="font-size:${rowFs};opacity:.82;line-height:1.35">Tax ${taxPct}%</div>`)
  }

  if (!sub.length) {
    return `<div style="overflow-wrap:anywhere">${name}</div>`
  }
  return `<div style="overflow-wrap:anywhere">
    <div class="b">${name}</div>
    ${sub.join('')}
  </div>`
}

function vendorAddr(addr?: Record<string, string> | null): string {
  if (!addr) return ''
  const street = addr.street_address || addr.street || addr.address_line1 || addr.line1
  const line2 = addr.line2 || addr.address_line2
  const state = addr.state || addr.region
  const postal = addr.postal_code || addr.pincode || addr.zip
  return [street, line2, addr.city, state, postal, addr.country].filter(Boolean).join(', ')
}

export function addressHasContent(addr?: Record<string, string> | null): boolean {
  if (!addr || typeof addr !== 'object') return false
  return !!vendorAddr(addr) || !!(addr.label || addr.phone || '').trim()
}

/** Canonical billing shape for templates (pincode → postal_code, default country). */
export function normalizeInvoiceBillingAddress(
  raw?: Record<string, string | undefined> | null,
): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const street = raw.street || raw.street_address || raw.address_line1 || raw.line1
  const city = raw.city
  const state = raw.state || raw.region
  const postal = raw.pincode || raw.postal_code || raw.zip
  if (![street, city, state, postal].some(v => String(v || '').trim())) return undefined
  const countryRaw = String(raw.country || raw.country_name || raw.country_code || '').trim()
  let country = countryRaw
  if (countryRaw.length === 2) {
    country = countryRaw.toUpperCase() === 'IN' ? 'India' : countryRaw
  }
  if (!country) country = 'India'
  const out: Record<string, string> = { country }
  if (street) out.street = street
  if (city) out.city = city
  if (state) out.state = state
  if (postal) out.postal_code = postal
  return out
}

/** Ship-to for documents: use billing when the invoice has no separate shipping snapshot. */
export function resolveInvoiceShippingAddress(inv: InvData): Record<string, string> | null {
  const ship = inv.shipping_address as Record<string, string> | undefined | null
  if (addressHasContent(ship)) return ship as Record<string, string>
  const bill = normalizeInvoiceBillingAddress(inv.billing_address as Record<string, string> | undefined)
  return bill ?? null
}

/** Set `shipping_address` from billing when missing (preview, print, PDF pipeline). */
export function applyInvoiceShippingAddressFallback(inv: InvData): InvData {
  if (addressHasContent(inv.shipping_address as Record<string, string>)) return inv
  const resolved = resolveInvoiceShippingAddress(inv)
  if (!resolved) return inv
  return { ...inv, shipping_address: { ...resolved } }
}

/** Turn on display flags when invoice snapshot already has the data (matches template editor). */
export function applyInvoiceDisplayFlagsFromData(
  settings: Partial<InvoiceSettings>,
  inv: InvData,
): InvoiceSettings {
  const next: InvoiceSettings = { ...DEFAULT_INVOICE_SETTINGS, ...settings }
  const bill = inv.billing_address as Record<string, string> | undefined
  const vendor = inv.vendor_address as Record<string, string> | undefined
  if (addressHasContent(bill) || String(inv.customer_name || '').trim()) {
    next.show_customer_address = true
  }
  if (addressHasContent(vendor)) {
    next.show_vendor_address = true
  }
  if (String(inv.vendor_gstin || '').trim() || String(inv.customer_gstin || '').trim()) {
    next.show_gstin = true
  }
  if (resolveVendorPan(inv) || resolveCustomerPan(inv)) {
    next.show_pan = true
  }
  if (String(inv.vendor_phone || '').trim()) {
    next.show_vendor_phone = true
  }
  if (String(inv.vendor_email || '').trim()) {
    next.show_vendor_email = true
  }
  if (addressHasContent(inv.vendor_address as Record<string, string>)) {
    next.show_vendor_address = true
  }
  const web = String(inv.vendor_website_url || settings.website_url || '').trim()
  if (web && settings.show_url !== false) {
    next.show_url = true
  }
  if ((settings.show_place_of_supply !== false) && String(inv.place_of_supply || '').trim()) {
    next.show_place_of_supply = true
  }
  if (resolveInvoiceShippingAddress(inv) && settings.show_shipping_address) {
    next.show_shipping_address = true
  }
  return alignLayoutSectionsWithDisplayOptions(next)
}

/** Apply template default text + derived GST fields so live invoices match template preview. */
function enrichInvoiceDocumentFields(inv: InvData, settings: InvoiceSettings): InvData {
  const out: InvData = { ...inv }
  if (!String(out.notes || '').trim() && String(settings.default_notes || '').trim()) {
    out.notes = settings.default_notes
  }
  if (!String(out.payment_terms || '').trim() && String(settings.default_payment_terms || '').trim()) {
    out.payment_terms = settings.default_payment_terms
  }
  if (!String(out.terms_and_conditions || '').trim() && String(settings.default_terms || '').trim()) {
    out.terms_and_conditions = settings.default_terms
  }
  if (!String(out.place_of_supply || '').trim()) {
    const bill = normalizeInvoiceBillingAddress(out.billing_address as Record<string, string> | undefined)
    const vendor = out.vendor_address as Record<string, string> | undefined
    const state = bill?.state || vendor?.state
    if (state) out.place_of_supply = state
  }
  if (out.is_inter_state == null) {
    const vendorState = String((out.vendor_address as Record<string, string> | undefined)?.state || '')
      .trim()
      .toLowerCase()
    const customerState = String(
      normalizeInvoiceBillingAddress(out.billing_address as Record<string, string> | undefined)?.state || '',
    )
      .trim()
      .toLowerCase()
    if (vendorState && customerState) out.is_inter_state = vendorState !== customerState
  }
  const website = resolveVendorWebsiteForDocument(out, settings)
  if (website) out.vendor_website_url = website
  return out
}

/** Store / custom domain / template website — same resolution as the template editor preview. */
function resolveVendorWebsiteForDocument(inv: InvData, settings: InvoiceSettings): string {
  const fromSettings = String(settings.website_url || '').trim()
  if (fromSettings) return fromSettings
  const onInv = String(inv.vendor_website_url || '').trim()
  if (onInv) return onInv
  try {
    const v = useVendorStore.getState().vendor
    if (!v) return ''
    if (
      v.external_domain_enabled
      && v.external_domain_access_status === 'active'
      && v.external_domain_name
    ) {
      return v.external_domain_name.trim().replace(/^https?:\/\//i, '')
    }
    const store = buildCustomerStoreLink(v.slug)
    if (store) return store.replace(/^https?:\/\//i, '')
  } catch {
    /* outside vendor shell */
  }
  return ''
}

function firstContactValue(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const text = String(value || '').trim()
    if (text && text !== '-' && text !== '—') return text
  }
  return ''
}

function contactList(primary: string | null | undefined, extras: unknown): string[] {
  const out: string[] = []
  const push = (value: string) => {
    if (!value || out.some(item => item.toLowerCase() === value.toLowerCase())) return
    out.push(value)
  }
  push(firstContactValue(primary))
  if (Array.isArray(extras)) {
    for (const item of extras) {
      if (typeof item === 'string') push(firstContactValue(item))
    }
  }
  return out
}

const storeContactInflight = new Map<string, Promise<StoreRecord | null>>()

function loadInvoiceStore(storeId: string): Promise<StoreRecord | null> {
  const existing = storeContactInflight.get(storeId)
  if (existing) return existing
  const pending = vendorApi.getStore(storeId)
    .then(result => result.store ?? null)
    .catch(() => null)
    .finally(() => { storeContactInflight.delete(storeId) })
  storeContactInflight.set(storeId, pending)
  return pending
}

/** Business-unit address, phone, and email from the profile. Login contact fills any gap. */
function mergeStoreContact(inv: InvData, store: StoreRecord): InvData {
  const out: InvData = { ...inv }
  const name = firstContactValue(store.name)
  if (name) out.vendor_name = name
  const address = store.address
  if (address) {
    const street = firstContactValue(address.street)
    const city = firstContactValue(address.city)
    const state = firstContactValue(address.state)
    const postal = firstContactValue(address.pincode)
    const country = firstContactValue(address.country)
    if (street || city || state || postal || country) {
      out.vendor_address = {
        ...(street ? { street } : {}),
        ...(city ? { city } : {}),
        ...(state ? { state } : {}),
        ...(postal ? { postal_code: postal } : {}),
        ...(country ? { country } : {}),
      }
    }
  }
  const settings = (store.settings || {}) as Record<string, unknown>
  const phones = contactList(store.phone, settings.support_phones)
  const email = firstContactValue(store.email)
  if (phones.length) out.vendor_phone = phones.join(' · ')
  if (email) out.vendor_email = email
  return out
}

/**
 * Live vendor profile for header blocks (address, GSTIN, PAN, phone, email).
 * Template preview uses the store; created invoices must not rely on stale/incomplete snapshots.
 */
function overlayVendorProfileOnInvoice(inv: InvData): InvData {
  const out: InvData = { ...inv }
  try {
    const v = useVendorStore.getState().vendor
    if (!v) return out
    const name = String(v.business_name || '').trim()
    if (name) out.vendor_name = name
    const gstin = String(v.gstin || '').trim()
    if (gstin) out.vendor_gstin = gstin
    const pan =
      String(v.pan_number || '').trim().toUpperCase()
      || panFromGstin(gstin || String(out.vendor_gstin || ''))
    if (pan) out.vendor_pan = pan
    const phone = String(v.primary_phone || '').trim()
    if (phone && phone !== '-' && phone !== '—') out.vendor_phone = phone
    const email = String(v.primary_email || '').trim()
    if (email) out.vendor_email = email
    const slug = String(v.slug || '').trim()
    if (slug) out.vendor_slug = slug
    if (String(v.street_address || '').trim()) {
      out.vendor_address = {
        street: v.street_address!,
        city: v.city || '',
        state: v.state || '',
        postal_code: v.postal_code || '',
        country: v.country || 'India',
      }
    }
  } catch {
    /* store unavailable */
  }
  if (!String(out.vendor_pan || '').trim()) {
    const fromGst = panFromGstin(String(out.vendor_gstin || ''))
    if (fromGst) out.vendor_pan = fromGst
  }
  return out
}

type CustomerMasterSlice = {
  gstin?: string | null
  full_name?: string | null
  phone?: string | null
  email?: string | null
  pan_number?: string | null
  billing_address?: Record<string, string> | null
  shipping_addresses?: Array<Record<string, string>> | null
  default_address_index?: number | null
}

export type CatalogThumbnailSource = {
  name?: string
  image_url?: string | null
  images?: Array<{ url?: string; is_primary?: boolean; media_type?: string }>
  variants?: Array<{
    id?: string
    media?: Array<{ url?: string; is_primary?: boolean; media_type?: string }>
  }>
}

function lineItemCatalogNameKey(name: string): string {
  return String(name || '').split('—')[0].split(' - ')[0].trim().toLowerCase()
}

/** Primary product/service thumbnail (variant media first when ``variantId`` set). */
export function resolveCatalogThumbnailUrl(
  source: CatalogThumbnailSource | null | undefined,
  variantId?: string | null,
): string {
  if (!source) return ''
  if (variantId && Array.isArray(source.variants)) {
    const variant = source.variants.find(v => v.id === variantId)
    const media = variant?.media || []
    const vImgs = media.filter(m => m.url && (m.media_type || 'image') === 'image')
    const vPick = vImgs.find(m => m.is_primary) || vImgs[0]
    if (vPick?.url) return vPick.url
  }
  const images = source.images || []
  const rows = images.filter(img => img.url && (img.media_type || 'image') === 'image')
  const primary = rows.find(i => i.is_primary) || rows[0]
  if (primary?.url) return primary.url
  return String(source.image_url || '').trim()
}

type ProductCatalogSlice = CatalogThumbnailSource
type CatalogThumbRow = CatalogThumbnailSource & { id?: string }

async function enrichInvoiceLineItemImages(
  items: InvData[],
  loadProduct?: (productId: string) => Promise<ProductCatalogSlice>,
  catalog?: CatalogThumbRow[],
): Promise<InvData[]> {
  if (!items.length) return items
  const cache = new Map<string, string>()
  const byName = new Map<string, CatalogThumbRow>()
  for (const c of catalog || []) {
    const key = lineItemCatalogNameKey(String(c.name || ''))
    if (key && !byName.has(key)) byName.set(key, c)
  }
  const out: InvData[] = []
  for (const it of items) {
    const existing = String(it.image_url || it.image || '').trim()
    if (existing) {
      out.push(it)
      continue
    }
    const variantId = it.variant_id as string | undefined
    let pid = String(it.product_id || '').trim()
    let catalogHit: CatalogThumbRow | undefined
    if (!pid) {
      const key = lineItemCatalogNameKey(String(it.name || ''))
      catalogHit = key ? byName.get(key) : undefined
      if (catalogHit?.id) pid = String(catalogHit.id)
    }
    if (!pid && catalogHit) {
      const url = resolveCatalogThumbnailUrl(catalogHit, variantId)
      if (url) {
        out.push({ ...it, image_url: url })
        continue
      }
    }
    if (!pid) {
      out.push(it)
      continue
    }
    let url = cache.get(pid)
    if (url === undefined) {
      if (catalogHit) {
        url = resolveCatalogThumbnailUrl(catalogHit, variantId)
      }
      if (!url && loadProduct) {
        try {
          const product = await loadProduct(pid)
          url = resolveCatalogThumbnailUrl(product, variantId)
        } catch {
          url = ''
        }
      }
      cache.set(pid, url || '')
    }
    out.push(url ? { ...it, image_url: url, product_id: pid } : it)
  }
  return out
}

function pickCustomerBillingFromMaster(c: CustomerMasterSlice): Record<string, string> | undefined {
  const fromBill = normalizeInvoiceBillingAddress(c.billing_address || undefined)
  if (fromBill) return fromBill
  const ships = c.shipping_addresses
  if (!Array.isArray(ships) || ships.length === 0) return undefined
  const idx = c.default_address_index ?? 0
  const pick = ships[idx] ?? ships[0]
  return normalizeInvoiceBillingAddress(pick)
}

/** Fill vendor + customer fields from live profile / template before rendering. */
function enrichInvoiceForDocumentRender(inv: InvData): InvData {
  let out: InvData = { ...inv }
  const normBill = normalizeInvoiceBillingAddress(out.billing_address as Record<string, string> | undefined)
  if (normBill) out.billing_address = normBill
  if (!String(out.customer_pan || '').trim()) {
    const fromGst = panFromGstin(String(out.customer_gstin || ''))
    if (fromGst) out.customer_pan = fromGst
  }
  out = overlayVendorProfileOnInvoice(out)
  return applyInvoiceShippingAddressFallback(out)
}

function contactDigits(value: unknown): string {
  return String(value || '').replace(/\D/g, '')
}

function sameContactPhone(customerValue: unknown, businessValues: unknown[]): boolean {
  const digits = contactDigits(customerValue)
  if (digits.length < 8) return false
  return businessValues.some(value => {
    const raw = String(value || '')
    if (!raw.trim()) return false
    return raw.split('·').some(part => contactDigits(part) === digits)
  })
}

function sameContactEmail(customerValue: unknown, businessValues: unknown[]): boolean {
  const email = String(customerValue || '').trim().toLowerCase()
  if (!email) return false
  return businessValues.some(value => {
    const raw = String(value || '').trim().toLowerCase()
    if (!raw) return false
    return raw.split(',').some(part => part.trim() === email)
  })
}

function addressMatchKey(value: unknown): { line: string; streetPostal: string } {
  const addr = (value && typeof value === 'object' ? value : {}) as Record<string, string>
  const line = vendorAddr(addr).replace(/\s+/g, ' ').trim().toLowerCase()
  const street = String(addr.street || addr.street_address || addr.address_line1 || addr.line1 || '')
    .replace(/\s+/g, ' ').trim().toLowerCase()
  const postal = String(addr.postal_code || addr.pincode || addr.zip || '').replace(/\s+/g, '').trim().toLowerCase()
  const streetPostal = street && postal ? `${street}|${postal}` : ''
  return { line, streetPostal }
}

function sameContactAddress(customerValue: unknown, businessValues: unknown[]): boolean {
  const customerKey = addressMatchKey(customerValue)
  if (!customerKey.line) return false
  return businessValues.some(value => {
    const businessKey = addressMatchKey(value)
    if (customerKey.line && businessKey.line && customerKey.line === businessKey.line) return true
    return Boolean(customerKey.streetPostal) && customerKey.streetPostal === businessKey.streetPostal
  })
}

/** Bill To / Ship To stay the customer's. Business profile is the center header only. */
function applyCustomerBillShip(inv: InvData, customer: CustomerMasterSlice): InvData {
  const out: InvData = { ...inv }
  const name = String(customer.full_name || '').trim()
  if (name) out.customer_name = name
  out.customer_phone = firstContactValue(customer.phone)
  out.customer_email = firstContactValue(customer.email)
  out.customer_gstin = String(customer.gstin || '').trim()
  out.customer_pan = String(customer.pan_number || '').trim().toUpperCase()
    || panFromGstin(String(customer.gstin || ''))
  const bill = pickCustomerBillingFromMaster(customer)
  out.billing_address = bill ?? {}
  const ships = customer.shipping_addresses
  let ship: Record<string, string> | undefined
  if (Array.isArray(ships) && ships.length > 0) {
    const idx = customer.default_address_index ?? 0
    ship = normalizeInvoiceBillingAddress(ships[idx] ?? ships[0])
  }
  out.shipping_address = ship ?? (bill ? { ...bill } : {})
  return out
}

function stripAdminContactFromCustomerBlocks(inv: InvData): InvData {
  const out: InvData = { ...inv }
  let vendorPhone = ''
  let vendorEmail = ''
  let vendorStreet = ''
  let vendorCity = ''
  let vendorState = ''
  let vendorPostal = ''
  let vendorCountry = ''
  let loginPhone = ''
  let loginEmail = ''
  try {
    const vendor = useVendorStore.getState().vendor
    vendorPhone = String(vendor?.support_phone || vendor?.primary_phone || '')
    vendorEmail = String(vendor?.support_email || vendor?.primary_email || '')
    vendorStreet = String(vendor?.street_address || '')
    vendorCity = String(vendor?.city || '')
    vendorState = String(vendor?.state || '')
    vendorPostal = String(vendor?.postal_code || '')
    vendorCountry = String(vendor?.country || '')
    const user = useAuthStore.getState().user
    loginPhone = String(user?.phone || '')
    loginEmail = String(user?.email || '')
  } catch {
    /* profile store optional */
  }
  const phones = [out.vendor_phone, vendorPhone, loginPhone]
  const emails = [out.vendor_email, vendorEmail, loginEmail]
  const addresses = [
    out.vendor_address,
    {
      street: vendorStreet,
      city: vendorCity,
      state: vendorState,
      postal_code: vendorPostal,
      country: vendorCountry,
    },
  ]
  if (sameContactPhone(out.customer_phone, phones)) out.customer_phone = ''
  if (sameContactEmail(out.customer_email, emails)) out.customer_email = ''
  if (sameContactAddress(out.billing_address, addresses)) out.billing_address = {}
  if (sameContactAddress(out.shipping_address, addresses)) out.shipping_address = {}
  if (!addressHasContent(out.shipping_address as Record<string, string>)
    && addressHasContent(out.billing_address as Record<string, string>)) {
    out.shipping_address = { ...(out.billing_address as Record<string, string>) }
  }
  return out
}

export async function enrichInvoiceFromCustomerMaster(
  inv: InvData,
  loadCustomer?: (customerId: string) => Promise<CustomerMasterSlice>,
): Promise<InvData> {
  let out = enrichInvoiceForDocumentRender({ ...inv })
  const customerId = String(out.customer_id || '').trim()
  if (!customerId || !loadCustomer) return out
  try {
    const customer = await loadCustomer(customerId)
    out = applyCustomerBillShip(out, customer)
  } catch {
    /* customer master optional */
  }
  return out
}

function resolveVendorSlugForBranding(invOrSlug?: InvData | string | null): string | null {
  if (typeof invOrSlug === 'string') return invOrSlug.trim() || null
  if (invOrSlug && typeof invOrSlug === 'object') {
    const o = invOrSlug as Record<string, unknown>
    const s = o.vendor_slug ?? o.vendorSlug
    if (typeof s === 'string' && s.trim()) return s.trim()
  }
  try {
    return useVendorStore.getState().vendor?.slug?.trim() || null
  } catch {
    return null
  }
}

function isNarrowReceiptPaper(settings: Partial<InvoiceSettings>): boolean {
  const p = settings.paper_size
  return p === '2inch' || p === '3inch' || p === '4inch'
}

/**
 * Resolve invoice template logo path.
 * Empty string usually means the user explicitly removed the logo (no fallback on A4).
 * Exception: on narrow (thermal) receipts, allow-listed InfocomX vendors still get the bundled
 * mark so POS/58mm output matches “receipt layout + InfocomX logo” without a full A4 template.
 * Undefined/null falls back to the vendor logo on the document.
 * For InfocomX allow-listed vendors only: when there is no template logo and no company logo,
 * use the bundled InfocomX mark (`/branding/infocomx-logo.png`); see INFOCOMX_VENDOR_SLUGS.
 */
export function resolveInvoiceTemplateLogoPath(
  settings: Partial<InvoiceSettings>,
  vendorLogoUrl?: string | null,
  invOrVendorSlug?: InvData | string | null,
): string {
  if (settings.show_logo === false) return ''
  if (settings.logo_url) return settings.logo_url

  const slug = resolveVendorSlugForBranding(invOrVendorSlug)
  const ixVendor = Boolean(slug && mayUseInfocomxHrAssetsForSlug(slug))
  const narrow = isNarrowReceiptPaper(settings)

  if (settings.logo_url === '') {
    if (!(narrow && ixVendor)) return ''
  }

  const trimmed = (vendorLogoUrl || '').trim()
  if (trimmed) return trimmed
  if (ixVendor) {
    return resolveInfocomxLogoUrl('')
  }
  return ''
}

/** Resolve website URL for invoice print — settings override, then document vendor field. */
export function resolveWebsiteUrl(
  settings: Partial<InvoiceSettings>,
  inv?: InvData,
): string {
  if (settings.website_url === '') return ''
  const custom = settings.website_url?.trim()
  if (custom) return custom
  return String(inv?.vendor_website_url || inv?.vendor_website || '').trim()
}

const TEMPLATE_DEFAULT_URL_POSITION: Partial<Record<InvoiceTemplateId, Exclude<UrlPosition, 'auto'>>> = {
  leftlogo: 'header-left',
  slimleft: 'header-left',
  toprightlogobottomleft: 'footer-left',
  rightlogo: 'header-right',
  premiumright: 'header-right',
  sideright: 'header-right',
  topleftlogobottomright: 'footer-right',
  centered: 'below-address',
  letterhead: 'below-address',
  corporate: 'below-address',
  banner: 'header-right',
  executive: 'below-address',
  minimal: 'below-address',
  modern: 'below-address',
  luxury: 'header-right',
  colorblock: 'header-left',
  compact: 'meta',
  retail: 'footer',
  gstpro: 'meta',
}

function resolvedUrlPosition(settings: InvoiceSettings): Exclude<UrlPosition, 'auto'> {
  const pos = settings.url_position ?? 'auto'
  if (pos !== 'auto') return pos
  return TEMPLATE_DEFAULT_URL_POSITION[settings.template] ?? 'below-address'
}

function vendorUrlLine(settings: InvoiceSettings, inv: InvData, extraStyle = ''): string {
  if (!(settings.show_url ?? false)) return ''
  const url = resolveWebsiteUrl(settings, inv)
  if (!url) return ''
  const href = /^https?:\/\//i.test(url) ? url : `https://${url}`
  const display = url.replace(/^https?:\/\//i, '')
  const safeHref = href.replace(/"/g, '&quot;')
  // Inherit parent colour so the link stays visible on dark headers / coloured sidebars.
  return `<div class="inv-vendor-url" style="font-size:10px;margin-top:4px;line-height:1.4;word-break:break-all;opacity:.9;${extraStyle}"><span style="opacity:.75">Website:</span> <a href="${safeHref}" style="color:inherit;text-decoration:underline">${display}</a></div>`
}

/** Transform a marked section; returns null when that section marker is missing. */
function tryInjectInMarkedSection(
  html: string,
  sectionId: string,
  transform: (content: string) => string,
): string | null {
  const re = new RegExp(`(<!--INV:${sectionId}:S-->)([\\s\\S]*?)(<!--INV:${sectionId}:E-->)`)
  if (!re.test(html)) return null
  return html.replace(re, (_, open, content, close) => open + transform(content) + close)
}

function injectAfterVendorContact(content: string, line: string): string {
  if (content.includes('inv-vendor-url')) return content
  const slot = /<div class="inv-url-slot"[^>]*><\/div>/
  if (slot.test(content)) return content.replace(slot, line)
  // Address lines vary by theme (grey 10px, muted 9px, sidebar white, etc.).
  const addrRe = /(<div style="font-size:(?:8|9|10|11)px;[^"]*(?:line-height:1\.[0-9]|margin-top:\d+px)[^"]*">[\s\S]*?<\/div>)/
  if (addrRe.test(content)) return content.replace(addrRe, `$1\n${line}`)
  const gstinRe = /(<div style="font-size:(?:8|9|10|11)px;[^"]*">GSTIN:[^<]*<\/div>)/
  if (gstinRe.test(content)) return content.replace(gstinRe, `$1\n${line}`)
  const nameRe = /(<div style="font-size:(?:12|14|15|18|20|22)px;font-weight:[^"]*">[^<]*<\/div>)/
  if (nameRe.test(content)) return content.replace(nameRe, `$1\n${line}`)
  return `${content}\n${line}`
}

function stripUrlSlots(html: string): string {
  return html.replace(/<div class="inv-url-slot"[^>]*><\/div>/g, '')
}

/** PAN is characters 3–12 of a 15-character Indian GSTIN. */
export function panFromGstin(gstin?: string): string {
  const g = String(gstin || '').trim().toUpperCase()
  if (g.length !== 15) return ''
  const pan = g.slice(2, 12)
  return /^[A-Z]{5}\d{4}[A-Z]$/.test(pan) ? pan : ''
}

/** Indian financial year as used in invoice numbers (e.g. 202526 for FY 2025–26). */
export function currentIndianFinancialYearShort(date = new Date()): string {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  if (m >= 4) return `${y}${String(y + 1).slice(-2)}`
  return `${y - 1}${String(y).slice(-2)}`
}

/** Preview next number format from prefix/suffix settings (sample sequence 1). */
export function previewDocumentNumber(
  prefix: string | undefined,
  suffix: string | undefined,
  defaultPrefix: string,
  sequence = 1,
): string {
  const cleaned = (prefix || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9/]/g, '')
    .replace(/\/+/g, '/')
    .replace(/^\/|\/$/g, '')
  const p = (cleaned || defaultPrefix).slice(0, 24)
  const seq = Math.max(1, Math.min(999999, Math.floor(Number(sequence) || 1)))
  const base = `${p}/${seq}`
  const s = (suffix || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16)
  return s ? `${base}-${s}` : base
}

function resolveVendorPan(inv: InvData): string {
  const pan = String(inv.vendor_pan || '').trim().toUpperCase()
  if (pan) return pan
  return panFromGstin(String(inv.vendor_gstin || ''))
}

function resolveCustomerPan(inv: InvData): string {
  const pan = String(inv.customer_pan || '').trim().toUpperCase()
  if (pan) return pan
  return panFromGstin(String(inv.customer_gstin || ''))
}

function panNumberLine(pan: string, extraClass = '', textAlign?: 'left' | 'center'): string {
  const cls = extraClass ? `inv-pan-line ${extraClass}` : 'inv-pan-line'
  const align = textAlign ? `text-align:${textAlign};` : ''
  return `<div class="${cls}" style="font-size:10px;color:#6b7280;margin-top:2px;${align}">PAN Number: ${pan}</div>`
}

function vendorPhoneHtml(phone: string): string {
  return `<span class="inv-vendor-phone" style="white-space:nowrap">Mobile: ${phone}</span>`
}

function vendorEmailHtml(email: string): string {
  const safe = email.replace(/"/g, '&quot;')
  return `<span class="inv-vendor-email" style="white-space:nowrap">Email: <a href="mailto:${safe}" style="color:inherit">${email}</a></span>`
}

function vendorPhoneEmailRow(
  phone: string,
  email: string,
  metaColor = '#6b7280',
  center = false,
): string {
  const items: string[] = []
  if (phone) items.push(vendorPhoneHtml(phone))
  if (email) items.push(vendorEmailHtml(email))
  if (!items.length) return ''
  const align = center
    ? 'justify-content:center;text-align:center;'
    : 'justify-content:flex-start;text-align:left;'
  return `<div class="inv-vendor-contact-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;font-size:10px;color:${metaColor};margin-top:2px;${align}">${items.join('')}</div>`
}

/** Vendor name, address, GSTIN/PAN — centered in the header bar (logo and title stay left/right). */
function vendorHeaderMetaCentered(inv: InvData, settings: InvoiceSettings, addr: string, metaColor = '#6b7280'): string {
  const parts: string[] = []
  const name = String(inv.vendor_name || '').trim()
  if (name) {
    parts.push(
      `<div class="inv-vendor-name" style="font-size:20px;font-weight:700;color:#111;line-height:1.25;text-align:center">${name}</div>`,
    )
  }
  if (settings.show_vendor_address !== false && addr) {
    parts.push(
      `<div class="inv-vendor-address" style="font-size:10px;color:${metaColor};margin-top:4px;line-height:1.5;text-align:center">${addr}</div>`,
    )
  }
  const vendorPhone = (settings.show_vendor_phone ?? false) ? String(inv.vendor_phone || '').trim() : ''
  const vendorEmail = (settings.show_vendor_email ?? false) ? String(inv.vendor_email || '').trim() : ''
  const contactRow = vendorPhoneEmailRow(vendorPhone, vendorEmail, metaColor, true)
  if (contactRow) parts.push(contactRow)
  const taxRow: string[] = []
  if (settings.show_gstin && inv.vendor_gstin) {
    taxRow.push(`<span class="inv-vendor-gstin" style="white-space:nowrap">GSTIN: ${inv.vendor_gstin}</span>`)
  }
  if ((settings.show_pan ?? true) && resolveVendorPan(inv)) {
    taxRow.push(
      `<span class="inv-vendor-pan inv-pan-line" style="white-space:nowrap">PAN Number: ${resolveVendorPan(inv)}</span>`,
    )
  }
  if (taxRow.length) {
    parts.push(
      `<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 16px;font-size:10px;color:${metaColor};margin-top:4px;text-align:center">${taxRow.join('')}</div>`,
    )
  }
  if (!parts.length) return ''
  return `<div class="inv-vendor-identity inv-vendor-header-meta" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;padding:0 10px;min-width:0">${parts.join('\n')}<div class="inv-url-slot" style="text-align:center;width:100%"></div></div>`
}

/** Insert PAN + optional vendor mobile after GSTIN lines (all themes). */
function injectIndianTaxIdentityExtras(html: string, settings: InvoiceSettings, inv: InvData): string {
  let out = html
  const showPan = settings.show_pan ?? true
  const vPan = showPan ? resolveVendorPan(inv) : ''
  const cPan = showPan ? resolveCustomerPan(inv) : ''

  if (vPan && !out.includes('inv-vendor-pan')) {
    let n = 0
    out = out.replace(/(<div[^>]*>GSTIN:\s*[^<]*<\/div>)/g, (m) => {
      n += 1
      return n === 1 ? `${m}\n${panNumberLine(vPan, 'inv-vendor-pan')}` : m
    })
  }
  if (cPan && !out.includes('inv-customer-pan')) {
    let n = 0
    out = out.replace(/(<div[^>]*>GSTIN:\s*[^<]*<\/div>)/g, (m) => {
      n += 1
      return n === 2 ? `${m}\n${panNumberLine(cPan, 'inv-customer-pan')}` : m
    })
  }

  const vendorEmail = String(inv.vendor_email || '').trim()
  const vendorPhone = String(inv.vendor_phone || '').trim()
  const wantEmail = (settings.show_vendor_email ?? false) && vendorEmail && !out.includes('inv-vendor-email')
  const wantPhone = (settings.show_vendor_phone ?? false) && vendorPhone && !out.includes('inv-vendor-phone')
  if (wantEmail || wantPhone) {
    const contactRow = vendorPhoneEmailRow(
      wantPhone ? vendorPhone : '',
      wantEmail ? vendorEmail : '',
    )
    if (out.includes('inv-vendor-contact-row') && (wantEmail || wantPhone)) {
      out = out.replace(
        /(<div class="inv-vendor-contact-row"[^>]*>)([\s\S]*?)(<\/div>)/,
        (_, open, inner, close) => `${open}${inner}${wantPhone ? vendorPhoneHtml(vendorPhone) : ''}${wantEmail ? vendorEmailHtml(vendorEmail) : ''}${close}`,
      )
    } else if (out.includes('inv-vendor-phone') && wantEmail && !wantPhone) {
      out = out.replace(
        /(<div class="inv-vendor-phone"[^>]*>[\s\S]*?<\/div>)/,
        `<div class="inv-vendor-contact-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;font-size:10px;color:#6b7280;margin-top:2px">$1${vendorEmailHtml(vendorEmail)}</div>`,
      )
    } else if (out.includes('inv-vendor-email') && wantPhone && !wantEmail) {
      out = out.replace(
        /(<div class="inv-vendor-email"[^>]*>[\s\S]*?<\/div>)/,
        `<div class="inv-vendor-contact-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;font-size:10px;color:#6b7280;margin-top:2px">${vendorPhoneHtml(vendorPhone)}$1</div>`,
      )
    } else if (out.includes('inv-vendor-pan')) {
      out = out.replace(/(<div class="inv-pan-line inv-vendor-pan"[^>]*>[\s\S]*?<\/div>)/, `$1\n${contactRow}`)
    } else {
      let n = 0
      out = out.replace(/(<div[^>]*>GSTIN:\s*[^<]*<\/div>)/g, (m) => {
        n += 1
        return n === 1 ? `${m}\n${contactRow}` : m
      })
      if (wantPhone && !out.includes('inv-vendor-phone')) {
        const header = tryInjectInMarkedSection(out, 'header', c => injectAfterVendorContact(c, contactRow))
        if (header) out = header
      }
    }
  }
  return out
}

function injectWebsiteUrl(html: string, settings: InvoiceSettings, inv: InvData): string {
  const line = vendorUrlLine(settings, inv)
  // Drop unused placement slots when the URL is off / empty.
  if (!line) return stripUrlSlots(html)
  if (html.includes('inv-vendor-url')) return stripUrlSlots(html)

  const pos = resolvedUrlPosition(settings)
  const leftLine = vendorUrlLine(settings, inv, 'text-align:left;margin-top:6px;')
  const rightLine = vendorUrlLine(settings, inv, 'text-align:right;')
  const footerLeft = vendorUrlLine(settings, inv, 'text-align:left;margin-bottom:8px;')
  const footerRight = vendorUrlLine(settings, inv, 'text-align:right;margin-top:8px;')
  const headerish = pos === 'below-address' || pos === 'header' || pos === 'header-left' || pos === 'header-right'

  // Sidebar / column themes place an explicit slot under the vendor block.
  if (headerish && html.includes('inv-url-slot')) {
    const slotLine = pos === 'header-right' ? rightLine : (leftLine || line)
    return stripUrlSlots(html.replace(/<div class="inv-url-slot"[^>]*><\/div>/, slotLine))
  }

  const intoHeader = (c: string) => {
    if (c.includes('inv-vendor-url')) return c
    if (pos === 'below-address' || pos === 'header-left') return injectAfterVendorContact(c, leftLine || line)
    if (pos === 'header-right') return `${c}\n${rightLine}`
    return `${c}\n${line}`
  }
  const intoMeta = (c: string) => (c.includes('inv-vendor-url') ? c : `${c}\n${line}`)
  const intoFooter = (c: string) => {
    if (c.includes('inv-vendor-url')) return c
    if (pos === 'footer-right') return `${c}\n${footerRight}`
    if (pos === 'footer-left') return `${footerLeft}\n${c}`
    return `${line}\n${c}`
  }

  // Prefer the requested section; fall back so themes without that marker still show the link.
  const order =
    pos === 'meta' ? (['meta', 'header', 'footer'] as const)
    : pos === 'footer' || pos === 'footer-left' || pos === 'footer-right'
      ? (['footer', 'header', 'meta'] as const)
      : (['header', 'meta', 'footer'] as const)

  const transform = { header: intoHeader, meta: intoMeta, footer: intoFooter }
  for (const id of order) {
    const next = tryInjectInMarkedSection(html, id, transform[id])
    if (next) return stripUrlSlots(next)
  }
  return stripUrlSlots(html).replace(/<\/body>/i, `${line}\n</body>`)
}

function thermalVendorUrlLine(settings: InvoiceSettings, inv: InvData, fontSize: string): string {
  if (!(settings.show_url ?? false)) return ''
  const url = resolveWebsiteUrl(settings, inv)
  if (!url) return ''
  const display = url.replace(/^https?:\/\//i, '')
  return `<div class="c inv-vendor-url" style="font-size:${fontSize};margin-top:2px;line-height:1.3;word-break:break-word">${display}</div>`
}

/**
 * Resolve the logo URL safely — handles data:, absolute, and relative paths.
 * backendApiBase is kept for backward-compat but resolveMediaUrl does the real work.
 */
function resolveLogoUrl(settings: InvoiceSettings, inv: InvData, _backendApiBase: string): string {
  const path = resolveInvoiceTemplateLogoPath(settings, inv.vendor_logo_url as string, inv)
  if (!path) return ''
  // Prefer the app-origin URL so the preview iframe paints the same file the branding thumbnail uses.
  if (path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  return browserDisplayUrl(path) || resolveMediaUrl(path)
}

/** Inline the file when we can; otherwise keep a URL the invoice `<img>` can load. */
function documentImageSrc(raw: string, dataUrl: string): string {
  if (dataUrl) return dataUrl
  return browserDisplayUrl(raw) || resolveMediaUrl(raw)
}

function parseLogoHeightPx(style: string, fallback = 64): number {
  const match = style.match(/height:\s*(\d+)px/i)
  return match ? parseInt(match[1], 10) : fallback
}

function parseLogoMaxWidthPx(style: string, size: number): number {
  const match = style.match(/max-width:\s*(\d+)px/i)
  return match ? parseInt(match[1], 10) : size * 2
}

const LOGO_FRAME_SHELL =
  'background:#f8fafc;box-shadow:0 0 0 1px #e2e8f0;'

function logoImgInner(url: string, base: string, innerPct = '90%'): string {
  return `<img class="inv-logo-img" src="${url}" alt="" style="${base}max-width:${innerPct};max-height:${innerPct};width:auto;height:auto;object-fit:contain;display:block;"/>`
}

/** Fixed frame + centred contain so preview/PDF img rules never squash the artwork. */
function logoShapeFrame(
  url: string,
  base: string,
  w: number,
  h: number,
  frameStyle: string,
): string {
  return `<span class="inv-logo-shape" style="display:inline-flex;align-items:center;justify-content:center;width:${w}px;height:${h}px;min-width:${w}px;max-width:${w}px;overflow:hidden;flex-shrink:0;line-height:0;vertical-align:middle;${frameStyle}">${logoImgInner(url, base)}</span>`
}

function logoClipWrap(url: string, base: string, w: number, h: number, clipPath: string): string {
  return logoShapeFrame(
    url,
    base,
    w,
    h,
    `clip-path:${clipPath};-webkit-clip-path:${clipPath};${LOGO_FRAME_SHELL}`,
  )
}

function logoTag(url: string, style: string, shape: LogoShape = 'rounded'): string {
  if (!url) return ''
  const size = parseLogoHeightPx(style)
  const maxW = parseLogoMaxWidthPx(style, size)
  const cleanStyle = style
    .replace(/border-radius:[^;]+;?/gi, '')
    .replace(/object-fit:[^;]+;?/gi, '')
    .replace(/aspect-ratio:[^;]+;?/gi, '')
    .replace(/clip-path:[^;]+;?/gi, '')
    .replace(/max-width:\s*[^;]+;?/gi, '')
    .replace(/(?<![\w-])width:\s*[^;]+;?/gi, '')
    .replace(/height:\s*[^;]+;?/gi, '')
    .replace(/display:\s*block;?/gi, '')
    .trim()
    .replace(/;\s*;/g, ';')

  const base = cleanStyle ? `${cleanStyle};` : ''

  switch (shape) {
    case 'circle':
      return logoShapeFrame(url, base, size, size, `border-radius:50%;${LOGO_FRAME_SHELL}`)
    case 'oval': {
      const w = Math.round(size * 1.45)
      return logoShapeFrame(url, base, w, size, `border-radius:50%;${LOGO_FRAME_SHELL}`)
    }
    case 'pill': {
      const w = Math.round(size * 2.1)
      return logoShapeFrame(url, base, w, size, `border-radius:9999px;${LOGO_FRAME_SHELL}`)
    }
    case 'squircle':
      return logoShapeFrame(url, base, size, size, `border-radius:28%;${LOGO_FRAME_SHELL}`)
    case 'arch':
      return logoShapeFrame(url, base, size, size, `border-radius:50% 50% 8px 8px;${LOGO_FRAME_SHELL}`)
    case 'sharp':
      return logoShapeFrame(url, base, maxW, size, 'border-radius:0;')
    case 'square':
      return logoShapeFrame(url, base, size, size, `border-radius:4px;${LOGO_FRAME_SHELL}`)
    case 'diamond':
      return logoClipWrap(url, base, size, size, 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)')
    case 'hexagon':
      return logoClipWrap(url, base, size, size, 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)')
    case 'shield':
      return logoClipWrap(url, base, size, Math.round(size * 1.12), 'polygon(50% 0%, 92% 12%, 92% 58%, 50% 100%, 8% 58%, 8% 12%)')
    case 'rounded':
    default:
      return logoShapeFrame(url, base, maxW, size, `border-radius:8px;${LOGO_FRAME_SHELL}`)
  }
}

/** Fixed header slot so logo shape/size does not push invoice layout when the image loads. */
function logoHeaderSlot(logoUrl: string, style: string, settings: InvoiceSettings, slotW = 120, slotH = 64): string {
  if (settings.show_logo === false || !logoUrl) return ''
  const inner = logoImg(logoUrl, style, settings)
  if (!inner) return ''
  return `<div class="inv-logo-slot" style="width:${slotW}px;height:${slotH}px;min-width:${slotW}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;overflow:hidden;line-height:0">${inner}</div>`
}

function logoImg(logoUrl: string, style: string, settings: InvoiceSettings): string {
  return logoTag(logoUrl, style, settings.logo_shape ?? 'rounded')
}

const INV_TABLE_CELL_PAD = '8px 10px'
const INV_PAGE_PAD_X = '32px'

/** Discount column in the line-items table (not summary-only). */
function showDiscountColumn(settings: InvoiceSettings): boolean {
  return !!settings.show_discount && (settings.discount_display ?? 'both') !== 'summary'
}

/** Shared header cells so every template keeps the same column set as itemRows. */
function invoiceTableHeadCells(
  settings: InvoiceSettings,
  th: string,
  opts?: { itemLabel?: string; discLabel?: string; numAlign?: 'left' | 'center' },
): string {
  const showDisc = showDiscountColumn(settings)
  const itemLabel = opts?.itemLabel ?? (settings.items_section_label || 'ITEM')
  const discLabel = opts?.discLabel ?? 'DISC'
  const numAlign = opts?.numAlign ?? 'center'
  const numCol = (settings.show_item_numbers ?? false)
    ? `<th style="${th};text-align:${numAlign};width:36px">#</th>`
    : ''
  return `
    ${numCol}
    <th style="${th};text-align:left">${itemLabel}</th>
    ${settings.show_hsn ? `<th style="${th};text-align:center;width:72px">HSN</th>` : ''}
    <th style="${th};text-align:center;width:48px">${settings.qty_column_label || 'QTY'}</th>
    <th style="${th};text-align:right;width:90px">RATE</th>
    ${showDisc ? `<th style="${th};text-align:right;width:80px">${discLabel}</th>` : ''}
    <th style="${th};text-align:right;width:80px">TAX</th>
    <th style="${th};text-align:right;width:100px">AMOUNT</th>`
}

function invoiceTableHead(
  settings: InvoiceSettings,
  color: string,
  filled = true,
  cellPad = INV_TABLE_CELL_PAD,
  headOpts?: { itemLabel?: string; discLabel?: string; numAlign?: 'left' | 'center' },
): string {
  const tr = filled
    ? `<tr style="background:${color};color:#fff">`
    : `<tr style="border-bottom:2px solid ${color}">`
  const th = filled
    ? `padding:${cellPad};font-size:9px;font-weight:600;white-space:nowrap;text-transform:uppercase;letter-spacing:.04em`
    : `padding:${cellPad};font-size:9px;font-weight:600;white-space:nowrap;color:${color}`
  return `${tr}${invoiceTableHeadCells(settings, th, headOpts)}
  </tr>`
}

function invoiceItemsSection(
  items: InvData[],
  settings: InvoiceSettings,
  color: string,
  filled = true,
  opts?: { marginBottom?: string; cellPad?: string; itemLabel?: string; subtotalFooter?: boolean },
): string {
  const cellPad = opts?.cellPad ?? INV_TABLE_CELL_PAD
  const mb = opts?.marginBottom ?? '16px'
  const headOpts = opts?.itemLabel ? { itemLabel: opts.itemLabel } : undefined
  let footer = ''
  if (opts?.subtotalFooter && items.length > 0) {
    const colCount = 1
      + (settings.show_item_numbers ?? false ? 1 : 0)
      + (settings.show_hsn ? 1 : 0)
      + 4
      + (showDiscountColumn(settings) ? 1 : 0)
    const trailCols = showDiscountColumn(settings) ? 5 : 4
    const colsBeforeQty = colCount - trailCols
    const qtySum = items.reduce((s, it) => s + Number(it.qty || it.quantity || 0), 0)
    const taxSum = items.reduce((s, it) => s + Number(it.cgst_amt || 0) + Number(it.sgst_amt || 0) + Number(it.igst_amt || 0), 0)
    const amtSum = items.reduce((s, it) => s + lineItemAmount(it, settings), 0)
    const td = `padding:${cellPad};font-size:9px;font-weight:600;background:#f3f4f6;border-top:2px solid #111`
    const discCell = showDiscountColumn(settings) ? `<td style="${td};text-align:right">—</td>` : ''
    footer = `<tr>
      <td colspan="${colsBeforeQty}" style="${td};text-align:left;text-transform:uppercase;letter-spacing:.04em">Subtotal</td>
      <td style="${td};text-align:center">${qtySum}</td>
      <td style="${td};text-align:right">—</td>
      ${discCell}
      <td style="${td};text-align:right">${fmt(taxSum)}</td>
      <td style="${td};text-align:right">${fmt(amtSum)}</td>
    </tr>`
  }
  return `<table style="margin-bottom:${mb};width:100%;border-collapse:collapse;table-layout:auto">
    <thead>${invoiceTableHead(settings, color, filled, cellPad, headOpts)}</thead>
    <tbody>${itemRows(items, settings, color, cellPad)}${footer}</tbody>
  </table>`
}

function lineItemImageSrc(it: InvData): string {
  const url = String(it.image_url || it.image || '').trim()
  if (!url) return ''
  if (url.startsWith('data:') || url.startsWith('blob:')) return url
  return browserDisplayUrl(url) || resolveMediaUrl(url)
}

function itemThumb(it: InvData): string {
  const src = lineItemImageSrc(it)
  if (!src) return `<div style="width:40px;height:40px;border-radius:6px;background:#f3f4f6;border:1px solid #e5e7eb;flex-shrink:0"></div>`
  return `<img src="${src}" style="width:40px;height:40px;border-radius:6px;object-fit:cover;border:1px solid #e5e7eb;flex-shrink:0;display:block" crossorigin="anonymous"/>`
}

function itemRows(items: InvData[], settings: InvoiceSettings, color: string, cellPad = INV_TABLE_CELL_PAD): string {
  const showImg = settings.show_product_images
  const showDiscCol = showDiscountColumn(settings)
  const td = `padding:${cellPad};border-bottom:1px solid #e5e7eb;vertical-align:top;font-size:10px`
  return items.map((it, i) => {
    const qty   = Number(it.qty || it.quantity || 0)
    const rate  = Number(it.rate || it.price || 0)
    const disc  = Number(it.discount || 0)
    const tax   = Number(it.cgst_amt || 0) + Number(it.sgst_amt || 0) + Number(it.igst_amt || 0)
    const total = lineItemAmount(it, settings)
    const unit = String(it.unit || it.uom || '').trim()
    const qtyDisplay = unit ? `${qty} ${unit}` : String(qty)
    const ratePct =
      Number(it.cgst_rate || 0) + Number(it.sgst_rate || 0) + Number(it.igst_rate || 0)
      || Number(it.tax_rate || 0)
    const taxCell = tax > 0
      ? (settings.show_line_tax_rate && ratePct > 0 ? `${fmt(tax)}<div style="font-size:9px;color:#6b7280">(${ratePct}%)</div>` : fmt(tax))
      : '—'
    const numCol = (settings.show_item_numbers ?? false)
      ? `<td class="num" style="${td};text-align:center;color:#6b7280;width:36px">${i + 1}</td>`
      : ''
    const nameCell = showImg
      ? `<div style="display:flex;align-items:center;gap:8px">${itemThumb(it)}<div><div style="font-weight:500">${it.name || ''}</div>${settings.show_description && it.description ? `<div style="font-size:10px;color:#6b7280">${it.description}</div>` : ''}</div></div>`
      : `<div style="font-weight:500">${it.name || ''}</div>${settings.show_description && it.description ? `<div style="font-size:10px;color:#6b7280">${it.description}</div>` : ''}`
    return `<tr style="background:${i % 2 === 0 ? '#fff' : '#f9fafb'}">
      ${numCol}
      <td style="${td};text-align:left;min-width:120px;word-break:normal;overflow-wrap:break-word">${nameCell}</td>
      ${settings.show_hsn ? `<td class="num" style="${td};text-align:center;color:#6b7280;width:72px">${it.hsn_sac || it.hsn_code || '—'}</td>` : ''}
      <td class="num" style="${td};text-align:center;width:48px;white-space:nowrap">${qtyDisplay}</td>
      <td class="num" style="${td};text-align:right;width:90px;white-space:nowrap">${fmt(rate)}</td>
      ${showDiscCol ? `<td class="num" style="${td};text-align:right;width:80px;white-space:nowrap;color:#dc2626">${disc > 0 ? `-${fmt(disc)}` : '—'}</td>` : ''}
      <td class="num" style="${td};text-align:right;width:80px;white-space:nowrap">${taxCell}</td>
      <td class="num" style="${td};text-align:right;width:100px;white-space:nowrap;font-weight:500">${fmt(total)}</td>
    </tr>`
  }).join('')
}

/** Convert a number to Indian-English words (lakh/crore grouping, up to crores). */
export function numToWords(n: number, settings?: Pick<InvoiceSettings, 'amount_in_words_trailing_only'>): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  function below100(x: number): string {
    return x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`
  }
  function below1000(x: number): string {
    return x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + below100(x % 100) : ''}` : below100(x)
  }
  if (n === 0) return 'Zero Rupees'
  const rupees = Math.floor(n)
  const paise  = Math.round((n - rupees) * 100)
  let result = ''
  if (rupees >= 10000000) { result += `${below1000(Math.floor(rupees / 10000000))} Crore `; }
  const rem1 = rupees % 10000000
  if (rem1 >= 100000) { result += `${below100(Math.floor(rem1 / 100000))} Lakh `; }
  const rem2 = rem1 % 100000
  if (rem2 >= 1000) { result += `${below1000(Math.floor(rem2 / 1000))} Thousand `; }
  result += below1000(rem2 % 1000)
  result = result.trim()
  const trailOnly = settings?.amount_in_words_trailing_only !== false
  const rupeeWord = ` Rupee${rupees !== 1 ? 's' : ''}`
  if (paise > 0) {
    const tail = trailOnly ? ' Only' : ''
    return `${result}${rupeeWord} and ${below100(paise)} Paise${tail}`
  }
  return `${result}${rupeeWord}${trailOnly ? ' Only' : ''}`
}

function showAmountInWordsEnabled(settings: InvoiceSettings): boolean {
  return settings.show_amount_in_words !== false
}

/** One line under Received Amount: “Seven Thousand … Rupees and Fifty Paise”. */
function amountInWordsTotalsRowHtml(settings: InvoiceSettings, total: number): string {
  if (!showAmountInWordsEnabled(settings) || total <= 0) return ''
  const words = numToWords(total, settings)
  return `<tr class="inv-amount-in-words"><td colspan="2" style="padding:6px 8px 2px;text-align:right;font-size:9px;color:#374151;line-height:1.45;word-wrap:break-word;border-top:1px dashed #e5e7eb">${words}</td></tr>`
}

function totalsTable(inv: InvData, settings: InvoiceSettings, widthPx = 280, extraTableStyle = ''): string {
  const extra = extraTableStyle ? `;${extraTableStyle}` : ''
  return `<table style="width:${widthPx}px;border-collapse:collapse;table-layout:fixed${extra}"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>`
}

function totalsBlock(inv: InvData, settings: InvoiceSettings): string {
  const sub    = Number(inv.subtotal || 0)
  const disc   = Number(inv.discount_amount || 0)
  const taxable = Number(inv.taxable_amount || (sub - disc) || 0)
  const cgst   = Number(inv.cgst_amount || 0)
  const sgst   = Number(inv.sgst_amount || 0)
  const igst   = Number(inv.igst_amount || 0)
  const tax    = Number(inv.total_tax || 0)
  const round  = Number(inv.round_off || 0)
  const total  = Number(inv.total || 0)
  const paid   = Number(inv.amount_paid || 0)
  const bal    = Number(inv.balance_due || 0)

  const extraCharges = Array.isArray((inv as { additional_charges?: unknown }).additional_charges)
    ? ((inv as { additional_charges: { name?: string; amount?: number }[] }).additional_charges || [])
        .filter((c) => c && String(c.name || '').trim() && Number(c.amount) > 0)
    : []

  const discLabel   = settings.discount_label   || 'Discount'
  const taxLabel    = settings.tax_label        || 'Tax'
  const cgstLabel   = settings.cgst_label       || 'CGST'
  const sgstLabel   = settings.sgst_label       || 'SGST'
  const igstLabel   = settings.igst_label       || 'IGST'
  const showDiscSum = disc > 0 && settings.show_discount && (settings.discount_display ?? 'both') !== 'column'
  const cgstPct = taxable > 0 && cgst > 0 ? Math.round((cgst / taxable) * 100) : 0
  const sgstPct = taxable > 0 && sgst > 0 ? Math.round((sgst / taxable) * 100) : 0
  const cgstRowLabel = cgstPct > 0 ? `${cgstLabel} @${cgstPct}%` : cgstLabel
  const sgstRowLabel = sgstPct > 0 ? `${sgstLabel} @${sgstPct}%` : sgstLabel
  // Labels left / values right keeps the totals block tight on the right edge of the page.
  const lbl = 'padding:4px 10px 4px 8px;text-align:left;color:#6b7280;white-space:nowrap;font-size:10px'
  const val = 'padding:4px 8px;text-align:right;white-space:nowrap;width:1%;font-size:10px'

  const totalLabel = settings.total_amount_label || 'Total'
  const showSubtotalRow = settings.show_totals_subtotal !== false
  const wordsRow = amountInWordsTotalsRowHtml(settings, total)
  const showPaid = !isQuotationDoc(inv) && (settings.show_amount_paid ?? true)
  const showBal = !isQuotationDoc(inv) && (settings.show_balance_due ?? true) && bal > 0

  return `
    ${showSubtotalRow ? `<tr><td style="${lbl}">Subtotal</td><td style="${val}">${fmt(sub)}</td></tr>` : ''}
    ${extraCharges.map((c) => `<tr><td style="${lbl}">${String(c.name).replace(/</g, '&lt;')}</td><td style="${val}">${fmt(Number(c.amount) || 0)}</td></tr>`).join('')}
    ${showDiscSum ? `<tr><td style="${lbl}">${discLabel}</td><td style="${val};color:#dc2626">-${fmt(disc)}</td></tr>` : ''}
    ${settings.show_taxable_amount ? `<tr><td style="${lbl}">Taxable Amount</td><td style="${val}">${fmt(taxable)}</td></tr>` : ''}
    ${settings.show_tax_breakdown && cgst > 0 ? `<tr><td style="${lbl}">${cgstRowLabel}</td><td style="${val}">${fmt(cgst)}</td></tr>` : ''}
    ${settings.show_tax_breakdown && sgst > 0 ? `<tr><td style="${lbl}">${sgstRowLabel}</td><td style="${val}">${fmt(sgst)}</td></tr>` : ''}
    ${settings.show_tax_breakdown && igst > 0 ? `<tr><td style="${lbl}">${igstLabel}</td><td style="${val}">${fmt(igst)}</td></tr>` : ''}
    ${!settings.show_tax_breakdown && tax > 0 ? `<tr><td style="${lbl}">${taxLabel}</td><td style="${val}">${fmt(tax)}</td></tr>` : ''}
    ${settings.show_round_off !== false && round !== 0 ? `<tr><td style="${lbl}">Round Off</td><td style="${val}">${fmt(round)}</td></tr>` : ''}
    <tr style="font-weight:700;font-size:12px;border-top:2px solid #111">
      <td style="padding:6px 10px 6px 8px;text-align:left;white-space:nowrap">${totalLabel}</td>
      <td style="padding:6px 8px;text-align:right;white-space:nowrap;width:1%">${fmt(total)}</td>
    </tr>
    ${showPaid ? `<tr><td style="${lbl}">${settings.amount_paid_label || 'Amount Paid'}</td><td style="${val}">${fmt(paid)}</td></tr>` : ''}
    ${showPaid ? wordsRow : ''}
    ${!showPaid && wordsRow ? wordsRow : ''}
    ${showBal ? `<tr><td style="${lbl};color:#dc2626;font-weight:600">Balance Due</td><td style="${val};color:#dc2626;font-weight:600">${fmt(bal)}</td></tr>` : ''}
    ${settings.show_tax_inclusive_note ? `<tr><td colspan="2" style="padding:4px 10px;font-size:10px;color:#9ca3af;font-style:italic;text-align:right">* All prices are inclusive of applicable taxes</td></tr>` : ''}
  `
}

/** True when bank details should render (toggle on and at least one non-empty bank field). */
function hasBankDetailsContent(settings: InvoiceSettings): boolean {
  if (!settings.show_bank_details) return false
  const { bank_name, account_number, ifsc_code, account_holder_name, upi_id } = settings
  return [bank_name, account_number, ifsc_code, account_holder_name, upi_id].some(v => {
    const s = v == null ? '' : String(v).trim()
    return Boolean(s)
  })
}

function bankBlock(settings: InvoiceSettings, variant: 'plain' | 'card' = 'plain'): string {
  if (!hasBankDetailsContent(settings)) return ''
  const { bank_name, account_number, ifsc_code, account_holder_name, upi_id } = settings
  const shell = variant === 'card'
    ? 'font-size:11px;padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;background:#fafbfc;line-height:1.55'
    : 'font-size:11px;line-height:1.55'
  return `<div style="${shell}">
    <div style="font-weight:700;margin-bottom:8px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#374151">Bank Details</div>
    ${account_holder_name ? `<div style="margin-top:4px"><span style="color:#6b7280">Name:</span> <span style="font-weight:500;color:#111">${account_holder_name}</span></div>` : ''}
    ${ifsc_code ? `<div style="margin-top:4px"><span style="color:#6b7280">IFSC Code:</span> <span style="font-weight:500;color:#111">${ifsc_code}</span></div>` : ''}
    ${account_number ? `<div style="margin-top:4px"><span style="color:#6b7280">Account No:</span> <span style="font-weight:500;color:#111;font-family:monospace">${account_number}</span></div>` : ''}
    ${bank_name ? `<div style="margin-top:4px"><span style="color:#6b7280">Bank:</span> <span style="font-weight:500;color:#111">${bank_name}</span></div>` : ''}
    ${upi_id ? `<div style="margin-top:4px"><span style="color:#6b7280">UPI:</span> <span style="font-weight:500;color:#111">${upi_id}</span></div>` : ''}
  </div>`
}

function qrBlock(settings: InvoiceSettings, size = 80): string {
  if (!settings.show_qr_code || !settings.qr_code_url) return ''
  const label = settings.qr_code_label || ''
  const quiet = size >= 72 ? 8 : 6
  const inner = Math.max(40, size - quiet * 2)
  const outer = inner + quiet * 2
  const inset = size >= 72 ? 14 : 10
  return `<div class="inv-doc-qr-wrap" style="text-align:center;flex-shrink:0;overflow:visible;margin-right:${inset}px;padding-right:4px;box-sizing:border-box">
    <div class="inv-doc-qr-pad" style="display:inline-block;padding:${quiet}px;background:#fff;box-sizing:content-box;line-height:0;overflow:visible">
      <img class="inv-doc-qr" data-qr-inner="${inner}" data-qr-quiet="${quiet}" src="${settings.qr_code_url}" alt="" style="width:${inner}px;height:${inner}px;max-width:${inner}px;max-height:${inner}px;object-fit:contain;display:block;margin:0;border:0;vertical-align:top" />
    </div>
    ${label ? `<div style="font-size:9px;color:#6b7280;margin-top:4px;max-width:${outer}px;margin-left:auto;margin-right:auto">${label}</div>` : ''}
  </div>`
}

function qrBlockHeader(settings: InvoiceSettings): string {
  if (!settings.show_qr_code || !settings.qr_code_url || settings.qr_code_position !== 'header') return ''
  return qrBlock(settings, 56)
}

function qrBlockFooter(settings: InvoiceSettings): string {
  if (!settings.show_qr_code || !settings.qr_code_url || (settings.qr_code_position ?? 'footer') !== 'footer') return ''
  return qrBlock(settings, 80)
}

function signatureBlock(settings: InvoiceSettings, vendorName: string): string {
  if (!settings.show_signature) return ''
  const displayName = settings.signatory_name || vendorName
  return `<div class="inv-doc-signature-block" style="text-align:center;min-width:160px;overflow:visible;padding-top:4px;padding-bottom:12px">
    ${settings.signature_url
      ? `<div class="inv-doc-signature-wrap" style="display:flex;align-items:center;justify-content:center;min-height:88px;width:220px;max-width:100%;margin:0 auto 6px;overflow:visible;background:#fff">
    <img class="inv-doc-signature" src="${settings.signature_url}" alt="" style="max-height:88px;max-width:220px;width:auto;height:auto;object-fit:contain;display:block;background:#fff" />
    </div>`
      : `<div style="height:64px;border-bottom:1.5px solid #374151;width:180px;margin:0 auto 6px"></div>`}
    <div style="font-size:10px;color:#6b7280;${settings.signatory_heading_uppercase ? 'text-transform:uppercase;letter-spacing:.04em;' : ''}">Authorised Signatory for</div>
    <div class="inv-doc-signatory-name" style="font-size:11px;font-weight:600;margin-top:2px;line-height:1.35;color:#111">${displayName}</div>
  </div>`
}

function quotationImageUrls(f: { value?: string; values?: string[] }): string[] {
  if (Array.isArray(f.values) && f.values.length) return f.values.filter(Boolean)
  return f.value ? [String(f.value)] : []
}

function quotationExtraFieldsBlock(inv: InvData): string {
  if (!isQuotationDoc(inv)) return ''
  const fields = (inv.extra_fields as Array<{ label?: string; type?: string; value?: string; values?: string[] }>) || []
  const visible = fields.filter(f => {
    if (!f.label) return false
    if (f.type === 'image') return quotationImageUrls(f).length > 0
    return Boolean(f.value)
  })
  if (visible.length === 0) return ''

  const rows = visible.map(f => {
    const label = String(f.label)
    const value = String(f.value || '')
    const type = String(f.type || 'text')
    if (type === 'image') {
      const imgs = quotationImageUrls(f)
      const thumbs = imgs.map((url, i) => {
        const src = resolveMediaUrl(url)
        return `<img src="${src}" alt="${label} ${i + 1}" style="max-height:120px;max-width:160px;object-fit:contain;border-radius:6px;border:1px solid #e5e7eb;margin:0 8px 8px 0" crossorigin="anonymous"/>`
      }).join('')
      return `<div style="margin-bottom:10px">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#9ca3af;margin-bottom:6px">${label}</div>
        <div style="display:flex;flex-wrap:wrap;align-items:flex-start">${thumbs}</div>
      </div>`
    }
    if (type === 'link') {
      return `<div style="margin-bottom:6px;font-size:11px"><span style="color:#374151;font-weight:600">${label}:</span> <a href="${value}" style="color:#1a56db">${value}</a></div>`
    }
    if (type === 'email') {
      return `<div style="margin-bottom:6px;font-size:11px"><span style="color:#374151;font-weight:600">${label}:</span> <a href="mailto:${value}" style="color:#1a56db">${value}</a></div>`
    }
    if (type === 'phone') {
      return `<div style="margin-bottom:6px;font-size:11px"><span style="color:#374151;font-weight:600">${label}:</span> <span style="color:#6b7280">${value}</span></div>`
    }
    return `<div style="margin-bottom:6px;font-size:11px"><span style="color:#374151;font-weight:600">${label}:</span> <span style="color:#6b7280;white-space:pre-wrap">${value}</span></div>`
  }).join('')

  return `<div style="margin-bottom:14px;padding:12px 14px;background:#f8fafc;border-radius:6px;border:1px solid #e5e7eb">
    <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:8px">Additional Information</div>
    ${rows}
  </div>`
}

type FooterLogoOpts = { url: string; position: 'left' | 'right' | 'center' | 'bottom-left' | 'bottom-right'; size?: 'sm' | 'md' }

type CommonFooterOpts = { /** Tighter margins after totals (e.g. classic template). */ compact?: boolean }

function commonFooter(inv: InvData, settings: InvoiceSettings, footerLogo?: FooterLogoOpts, opts?: CommonFooterOpts): string {
  const compact = opts?.compact === true
  const extraFieldsHtml = quotationExtraFieldsBlock(inv)
  const notes      = (inv.notes as string) || settings.default_notes || ''
  const terms      = (inv.terms_and_conditions as string) || settings.default_terms || ''
  const shipAddr   = settings.show_shipping_address ? resolveInvoiceShippingAddress(inv) : null
  const billAddr   = inv.billing_address as Record<string, string> | null
  const placeOfSupply = inv.place_of_supply as string | null
  const isInterState  = inv.is_inter_state as boolean
  const rawPayTerms = (inv.payment_terms as string) || settings.default_payment_terms || ''
  const payTerms   = (settings.show_payment_terms ?? true) ? rawPayTerms : ''
  const showShipBlock = settings.show_shipping_address && !!shipAddr
  const irn = String(inv.einvoice_irn || '')
  const ack = String(inv.einvoice_ack_no || '')
  const einvoiceHtml = irn ? `
    <div style="margin-bottom:${compact ? '10px' : '14px'};padding:${compact ? '8px 10px' : '10px 12px'};background:#ecfdf5;border-radius:6px;border:1px solid #a7f3d0;font-size:11px">
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#047857;margin-bottom:4px">e-Invoice</div>
      <div><span style="color:#374151;font-weight:500">IRN:</span> <span style="color:#6b7280;word-break:break-all">${irn}</span></div>
      ${ack ? `<div style="margin-top:3px"><span style="color:#374151;font-weight:500">Ack No:</span> <span style="color:#6b7280">${ack}</span></div>` : ''}
    </div>` : ''

  const gstHtml = (einvoiceHtml || showShipBlock || (settings.show_place_of_supply && placeOfSupply)) ? `
    ${einvoiceHtml}
    <div style="margin-bottom:${compact ? '10px' : '14px'};display:grid;grid-template-columns:${showShipBlock && settings.show_place_of_supply && placeOfSupply ? '1fr 1fr' : '1fr'};gap:${compact ? '12px' : '16px'}">
      ${showShipBlock && shipAddr ? `
      <div style="padding:${compact ? '8px 10px' : '10px 12px'};background:#f8fafc;border-radius:6px;border-left:3px solid #e5e7eb;font-size:11px">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:4px">Ship To</div>
        ${shipAddr.label ? `<div style="font-weight:600;font-size:12px">${shipAddr.label}</div>` : ''}
        <div style="color:#6b7280;line-height:1.5;margin-top:2px">${vendorAddr(shipAddr)}</div>
        ${(billAddr && vendorAddr(billAddr) !== vendorAddr(shipAddr)) ? `<div style="font-size:9px;color:#9ca3af;margin-top:4px">Billing address: ${vendorAddr(billAddr)}</div>` : ''}
      </div>` : ''}
      ${settings.show_place_of_supply && placeOfSupply ? `
      <div style="padding:${compact ? '8px 10px' : '10px 12px'};background:#f8fafc;border-radius:6px;font-size:11px">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:4px">GST Info</div>
        <div style="margin-bottom:3px"><span style="color:#374151;font-weight:500">Place of Supply:</span> <span style="color:#6b7280">${placeOfSupply}</span></div>
        <div style="margin-bottom:3px"><span style="color:#374151;font-weight:500">Supply Type:</span> <span style="color:#6b7280">${isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</span></div>
        ${payTerms ? `<div><span style="color:#374151;font-weight:500">Payment Terms:</span> <span style="color:#6b7280">${payTerms}</span></div>` : ''}
      </div>` : (payTerms ? `
      <div style="padding:${compact ? '8px 10px' : '10px 12px'};background:#f8fafc;border-radius:6px;font-size:11px">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:4px">Payment Terms</div>
        <div style="color:#374151;font-weight:500">${payTerms}</div>
      </div>` : '')}
    </div>` : ''

  const qrHtml = qrBlockFooter(settings)
  const logoH = footerLogo?.size === 'sm' ? 44 : 56
  const footerLogoHtml = footerLogo?.url
    ? logoImg(footerLogo.url, `height:${logoH}px;max-width:100px;object-fit:contain`, settings)
    : ''
  const hasTerms = Boolean(settings.show_terms && terms)
  const sigHtml = signatureBlock(settings, String(inv.vendor_name || ''))
  // Bank + notes share the top footer row. Terms always render full-width below
  // that row, with the signature under the last paragraph (not beside the terms).
  const notesBlock = `<div style="flex:1;min-width:0">
        ${bankBlock(settings)}
        ${settings.show_notes && notes ? `<div style="margin-top:${hasBankDetailsContent(settings) ? '12px' : '0'};font-size:11px"><div style="font-weight:600;margin-bottom:4px">Notes</div><div style="color:#6b7280;white-space:pre-wrap;line-height:1.5">${notes}</div></div>` : ''}
      </div>`
  const termsBlock = hasTerms
    ? `<div style="margin-top:12px;width:100%;font-size:10px;color:#9ca3af;white-space:pre-wrap;line-height:1.5">${terms}</div>`
    : ''
  const signatureBelow = sigHtml
    ? `<div class="inv-doc-pdf-footer-tail" style="display:flex;justify-content:flex-end;margin-top:${hasTerms ? '16px' : '12px'};padding-right:12px;box-sizing:border-box">${sigHtml}</div>`
    : ''

  const topFooterRow = footerLogo?.position === 'left'
    ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px">
        <div style="flex-shrink:0;align-self:center">${footerLogoHtml}</div>
        ${notesBlock}
        ${qrHtml}
      </div>`
    : footerLogo?.position === 'right'
      ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px">
          ${notesBlock}
          ${qrHtml}
          <div style="flex-shrink:0;align-self:center">${footerLogoHtml}</div>
        </div>`
      : `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:24px">
          ${notesBlock}
          ${qrHtml}
        </div>`

  const footerCenterLogo = footerLogo?.position === 'center' && footerLogoHtml
    ? `<div style="display:flex;justify-content:center;margin-top:${compact ? '8px' : '14px'};padding-top:${compact ? '8px' : '14px'};border-top:1px dashed #e5e7eb">${footerLogoHtml}</div>`
    : ''

  const footerBelowLogo = (footerLogo?.position === 'bottom-left' || footerLogo?.position === 'bottom-right') && footerLogoHtml
    ? `<div style="display:flex;justify-content:${footerLogo.position === 'bottom-left' ? 'flex-start' : 'flex-end'};margin-top:${compact ? '8px' : '14px'};padding-top:${compact ? '8px' : '14px'};border-top:1px dashed #e5e7eb">${footerLogoHtml}</div>`
    : ''

  const footerBody = `${topFooterRow}${termsBlock}${signatureBelow}`
  const footerHtml = `
    <div style="margin-top:${compact ? '10px' : '20px'};padding-top:${compact ? '8px' : '16px'};border-top:1px solid #e5e7eb">
      ${footerLogo?.position === 'center' ? footerBody + footerCenterLogo : footerBody + footerBelowLogo}
    </div>`

  const legalHtml = (settings.show_legal_note ?? true) ? `
    <div class="inv-doc-legal-footer" style="margin-top:${compact ? '8px' : '16px'};padding-top:${compact ? '6px' : '10px'};padding-bottom:4px;border-top:1px solid #f3f4f6;text-align:center;font-size:10px;color:#9ca3af;line-height:1.45">
      Computer generated invoice. No signature required. | This is a valid tax invoice.
    </div>` : ''

  return `${extraFieldsHtml}${sec('gst', gstHtml)}${sec('footer', footerHtml)}${sec('legal', legalHtml)}`
}

// ─── Template: Classic ───────────────────────────────────────────────────────

function classicTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  /** Tighter classic layout — less empty vertical space between sections. */
  const classicItemCellPad = '5px 8px'
  const classicItemsMb = '8px'

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Arial',sans-serif;font-size:12px;color:#111;background:#f9fafb}
  .page{max-width:800px;margin:12px auto;background:#fff;padding:20px 24px;border-radius:6px}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0;border-radius:0;box-shadow:none}}
</style></head>
<body><div class="page">
${sec('header', `
  <div class="inv-header-row" style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:14px;padding-bottom:10px;border-bottom:3px solid ${color}">
    ${logoUrl ? `<div style="display:flex;align-items:center;flex:0 0 auto">${logoHeaderSlot(logoUrl, 'height:72px;max-width:148px', settings, 148, 72)}</div>` : ''}
    ${vendorHeaderMetaCentered(inv, settings, addr)}
    <div style="display:flex;align-items:flex-start;gap:16px;flex:0 0 auto">
      ${qrBlockHeader(settings)}
      <div style="text-align:right">
        <div style="font-size:15px;font-weight:800;color:${color};letter-spacing:1px">TAX INVOICE</div>
        ${(settings.show_copy_label ?? true) ? '<div style="font-size:8px;color:#9ca3af;margin-top:2px">ORIGINAL FOR RECIPIENT</div>' : ''}
        ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#6b7280;margin-top:4px;font-family:monospace">Booking: ${inv.booking_number}</div>` : ''}
      </div>
    </div>
  </div>`)}
${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:12px">
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:8px 10px">
      ${classicMetaDetailBoxHtml(inv, settings)}
    </div>
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#6b7280">${inv.customer_email}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
  </div>`)}
${sec('items', invoiceItemsSection(items, settings, color, true, { marginBottom: classicItemsMb, cellPad: classicItemCellPad }))}
${sec('totals', `
  <div style="display:flex;justify-content:flex-end;margin-bottom:6px">
    ${totalsTable(inv, settings, 280)}
  </div>`)}
  ${commonFooter(inv, settings, undefined, { compact: true })}
</div></body></html>`
}

// ─── Template: Modern ────────────────────────────────────────────────────────

function modernTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Arial',sans-serif;font-size:12px;color:#111;background:#f3f4f6}
  .page{max-width:800px;margin:20px auto;background:#fff;border-radius:10px;overflow:hidden}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0;border-radius:0}}
</style></head>
<body><div class="page">
${sec('header', `
  <div style="background:linear-gradient(135deg,${color} 0%,${color}cc 100%);padding:28px 32px;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div style="display:flex;align-items:center;gap:14px">
        ${logoImg(logoUrl, 'height:56px;max-width:110px;background:#fff;padding:4px', settings)}
        <div>
          <div style="font-size:22px;font-weight:800;letter-spacing:-0.5px">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;opacity:.8;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;opacity:.8;margin-top:2px">${addr}</div>` : ''}
        </div>
      </div>
      <div style="display:flex;align-items:flex-start;gap:14px">
        ${qrBlockHeader(settings)}
        <div style="text-align:right">
          <div style="font-size:26px;font-weight:900;opacity:.9;letter-spacing:1px">INVOICE</div>
          <div style="font-family:monospace;font-size:14px;margin-top:4px">${inv.invoice_number}</div>
          ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;opacity:.7;margin-top:4px">Booking: ${inv.booking_number}</div>` : ''}
        </div>
      </div>
    </div>
  </div>`)}

  <div style="padding:28px 32px">
${sec('meta', `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:24px;background:#f8fafc;border-radius:8px;padding:14px">
      <div>
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">Invoice Date</div>
        <div style="font-weight:600">${fmtDate(inv.created_at as string)}</div>
      </div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div><div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">Due Date</div><div style="font-weight:600">${fmtDate(inv.due_date as string)}</div></div>` : '<div></div>'}
      ${settings.show_customer_address !== false ? `<div>
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">Bill To</div>
        <div style="font-weight:700">${inv.customer_name || ''}</div>
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:10px;color:#6b7280">${inv.customer_phone}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:10px;color:#6b7280">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>` : '<div></div>'}
    </div>`)}
${sec('items', `
    <table style="margin-bottom:16px;width:100%;border-collapse:collapse;table-layout:fixed">
      <thead>
        <tr style="border-bottom:2px solid ${color}">
          ${invoiceTableHeadCells(settings, `padding:8px 6px;font-size:10px;color:${color};font-weight:600;white-space:nowrap`, { discLabel: 'DISC.', numAlign: 'left' })}
        </tr>
      </thead>
      <tbody>${itemRows(items, settings, color)}</tbody>
    </table>`)}
${sec('totals', `
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <div style="background:#f8fafc;border-radius:8px;padding:12px;min-width:260px">
        <table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>
      </div>
    </div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Minimal ───────────────────────────────────────────────────────

function minimalTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#1f2937;background:#fff}
  .page{max-width:800px;margin:20px auto;padding:40px}
  table{width:100%;border-collapse:collapse}
  @media print{.page{margin:0}}
</style></head>
<body><div class="page">

${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:40px">
    <div>
      ${logoImg(logoUrl, 'height:48px;max-width:100px;margin-bottom:8px;display:block', settings)}<br/>
      <div style="font-size:18px;font-weight:700">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">${addr}</div>` : ''}
    </div>
    <div style="display:flex;align-items:flex-start;gap:14px">
      ${qrBlockHeader(settings)}
      <div style="text-align:right">
        <div style="font-size:28px;font-weight:300;letter-spacing:2px;color:${color}">INVOICE</div>
        <div style="font-family:monospace;font-size:13px;color:#374151;margin-top:4px">${inv.invoice_number}</div>
        ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#6b7280;font-family:monospace;margin-top:4px">Booking: ${inv.booking_number}</div>` : ''}
      </div>
    </div>
  </div>`)}

${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-bottom:32px">
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:8px">Bill To</div>
      <div style="font-weight:600;font-size:13px">${inv.customer_name || ''}</div>
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_email}</div>` : ''}
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
    <div style="text-align:right">
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:8px">Invoice Details</div>
      <div style="font-size:11px;margin-bottom:4px"><span style="color:#6b7280">Date: </span>${fmtDate(inv.created_at as string)}</div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:11px"><span style="color:#6b7280">Due: </span>${fmtDate(inv.due_date as string)}</div>` : ''}
    </div>
  </div>`)}

  ${sec('items', `
  <table style="margin-bottom:24px;width:100%;border-collapse:collapse;table-layout:fixed">
    <thead>
      <tr style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">
        ${invoiceTableHeadCells(settings, 'padding:8px 4px;font-size:10px;color:#9ca3af;font-weight:500;white-space:nowrap', { itemLabel: 'DESCRIPTION', discLabel: 'DISC.', numAlign: 'left' })}
      </tr>
    </thead>
    <tbody>${itemRows(items, settings, color)}</tbody>
  </table>`)}

  ${sec('totals', `
  <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
    <table style="width:260px;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>
  </div>`)}

  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Luxury ────────────────────────────────────────────────────────

function luxuryTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Georgia',serif;font-size:12px;color:#1f2937;background:#f9fafb}
  .page{max-width:800px;margin:20px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 10px rgba(0,0,0,.08)}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0;border-radius:0;box-shadow:none}}
</style></head>
<body><div class="page">

${sec('header', `
  <!-- Dark Header -->
  <div style="background:#1f2937;padding:28px 32px;position:relative;overflow:hidden">
    <div style="position:absolute;top:0;right:0;width:200px;height:100%;background:${color};opacity:.15;transform:skewX(-15deg) translateX(30px)"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;position:relative">
      <div style="display:flex;align-items:center;gap:14px">
        ${logoImg(logoUrl, 'height:56px;max-width:110px;background:#fff;padding:4px', settings)}
        <div>
          <div style="font-size:20px;font-weight:700;color:#fff;letter-spacing:-0.3px">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:rgba(255,255,255,.6);margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:rgba(255,255,255,.6);margin-top:2px">${addr}</div>` : ''}
          <div class="inv-url-slot"></div>
        </div>
      </div>
      <div style="display:flex;align-items:flex-start;gap:12px">
        ${qrBlockHeader(settings)}
        <div style="text-align:right">
          <div style="font-size:11px;color:${color};text-transform:uppercase;letter-spacing:.2em">Tax Invoice</div>
          <div style="font-size:20px;font-weight:700;color:#fff;font-family:monospace;margin-top:4px">${inv.invoice_number}</div>
          ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:rgba(255,255,255,.5);margin-top:4px">Booking: ${inv.booking_number}</div>` : ''}
        </div>
      </div>
    </div>
  </div>
  <div style="height:4px;background:${color}"></div>`)}

  <div style="padding:28px 32px">
${sec('meta', `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-bottom:24px;border-bottom:1px solid #e5e7eb;padding-bottom:20px">
      ${settings.show_customer_address !== false ? `<div>
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Bill To</div>
        <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
        ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">${inv.customer_email}</div>` : ''}
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:10px;color:#6b7280">${inv.customer_phone}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>` : '<div></div>'}
      <div>
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Invoice Date</div>
        <div style="font-weight:600">${fmtDate(inv.created_at as string)}</div>
        ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:10px;color:#6b7280;margin-top:4px">Due: ${fmtDate(inv.due_date as string)}</div>` : ''}
      </div>
      <div style="text-align:right">
        <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Total Amount</div>
        <div style="font-size:24px;font-weight:700;color:${color}">${fmt(inv.total)}</div>
        <div style="font-size:10px;margin-top:4px;padding:2px 8px;display:inline-block;background:${inv.balance_due ? '#fef2f2' : '#f0fdf4'};color:${inv.balance_due ? '#dc2626' : '#16a34a'};border-radius:20px">
          ${inv.balance_due ? `Balance Due: ${fmt(inv.balance_due)}` : 'Paid in Full'}
        </div>
      </div>
    </div>`)}

${sec('items', `
    <table style="margin-bottom:20px;width:100%;border-collapse:collapse;table-layout:fixed">
      <thead>
        <tr style="background:#f8fafc">
          ${invoiceTableHeadCells(settings, `padding:10px 8px;font-size:10px;color:#374151;font-weight:700;border-bottom:2px solid ${color};white-space:nowrap`, { discLabel: 'DISC.', numAlign: 'left' })}
        </tr>
      </thead>
      <tbody>${itemRows(items, settings, color)}</tbody>
    </table>`)}

${sec('totals', `
    <div style="display:flex;justify-content:flex-end;margin-bottom:20px">
      <div style="min-width:260px;background:#1f2937;border-radius:8px;padding:14px">
        <table style="width:100%;border-collapse:collapse;table-layout:fixed">
          <colgroup><col /><col style="width:42%" /></colgroup>
          <tbody>
            ${totalsBlock(inv, settings).replace(/color:#6b7280/g, 'color:#9ca3af').replace(/color:#dc2626/g, 'color:#f87171').replace(/color:#059669/g, 'color:#34d399').replace(/#111/g, '#fff').replace(/font-size:14px/g, 'font-size:14px;color:#fff')}
          </tbody>
        </table>
      </div>
    </div>`)}

    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Layout section helpers ───────────────────────────────────────────────────

/** Wrap HTML content in a named section marker pair. */
function sec(id: string, content: string): string {
  return `<!--INV:${id}:S-->${content}<!--INV:${id}:E-->`
}

/**
 * Reorder / hide sections in the generated HTML.
 * Each template wraps its major blocks in <!--INV:id:S-->...<!--INV:id:E--> markers.
 * This function extracts those blocks, reorders them per user config, hides invisible
 * ones, then splices the result back between the pre/post wrappers.
 */
function applyLayout(html: string, settings: InvoiceSettings): string {
  const sections = settings.layout_sections?.length
    ? settings.layout_sections
    : DEFAULT_LAYOUT_SECTIONS

  // Find all marked sections
  const regex = /<!--INV:(\w+):S-->([\s\S]*?)<!--INV:\1:E-->/g
  type Match = { id: string; full: string; start: number; end: number }
  const matches: Match[] = []
  let m: RegExpExecArray | null
  while ((m = regex.exec(html)) !== null) {
    matches.push({ id: m[1], full: m[0], start: m.index, end: m.index + m[0].length })
  }
  if (matches.length === 0) return html

  const before = html.slice(0, matches[0].start)
  const after  = html.slice(matches[matches.length - 1].end)
  const map    = new Map(matches.map(m => [m.id, m.full]))

  // Build ordered visible list
  const order = sections.map(s => s.id)
  // Append any sections that exist in HTML but aren't in the user config (fallback)
  matches.forEach(m => { if (!order.includes(m.id)) order.push(m.id) })

  const visible = new Set(
    sections.filter(s => s.visible).map(s => s.id)
  )
  // Sections not listed in config are visible by default
  matches.forEach(m => { if (!sections.find(s => s.id === m.id)) visible.add(m.id) })

  const body = order
    .filter(id => visible.has(id) && map.has(id))
    .map(id => map.get(id)!)
    .join('\n')

  return before + body + after
}

/**
 * Build CSS to scale fonts and inject a watermark.
 * Uses `zoom` which properly rescales block layout in Chromium (html2pdf) and Edge.
 */
function layoutCss(settings: InvoiceSettings): string {
  const zoomMap = { sm: '0.88', md: '1', lg: '1.12' }
  const zoom    = zoomMap[settings.font_size_scale ?? 'md']
  const wm      = settings.watermark?.trim() ?? ''
  const pos     = settings.watermark_position ?? 'diagonal'
  const sizeMap = { sm: pos === 'diagonal' ? '56px' : '11px', md: pos === 'diagonal' ? '80px' : '13px', lg: pos === 'diagonal' ? '110px' : '16px' }
  const fs      = sizeMap[settings.watermark_size ?? 'md']
  const defaultOpacity = pos === 'diagonal' ? 0.07 : 0.18
  const op      = settings.watermark_opacity ?? defaultOpacity

  let wmCss = ''
  if (wm) {
    if (pos === 'diagonal') {
      wmCss = `
  .page::after{
    content:"${wm.replace(/"/g, '&quot;')}";
    position:fixed;top:50%;left:50%;
    transform:translate(-50%,-50%) rotate(-45deg);
    font-size:${fs};font-weight:900;opacity:${op};
    color:#000;pointer-events:none;white-space:nowrap;
    letter-spacing:8px;
  }`
    } else {
      const placement = pos === 'top'
        ? 'top:0;left:0;right:0;border-bottom:1px solid currentColor;'
        : 'bottom:0;left:0;right:0;border-top:1px solid currentColor;'
      wmCss = `
  .page::after{
    content:"${wm.replace(/"/g, '&quot;')}";
    position:fixed;${placement}
    font-size:${fs};font-weight:700;opacity:${op};
    color:#000;pointer-events:none;
    text-align:center;padding:3px 0;letter-spacing:4px;
    background:rgba(0,0,0,0.03);
  }`
    }
  }
  return zoom === '1' && !wm ? '' : `
  .page{zoom:${zoom}}${wmCss}`
}

// ─── Paper size helpers ───────────────────────────────────────────────────────

function pageCss(paperSize: PaperSize): string {
  const p = PAPER_SIZES.find(s => s.id === paperSize) || PAPER_SIZES[0]
  const margin = paperSize === 'A4' ? '6mm' : '3mm'
  return `@page { size: ${p.cssSize}; margin: ${margin}; }`
}

function isNarrow(paperSize: PaperSize): boolean {
  return paperSize === '2inch' || paperSize === '3inch' || paperSize === '4inch'
}

/** Sheet width on screen matches A4 (or thermal roll); print/PDF use full printable area. */
function documentPageShellCss(paperSize: PaperSize): string {
  const narrow = isNarrow(paperSize)
  const p = PAPER_SIZES.find(s => s.id === paperSize) || PAPER_SIZES[0]
  const maxW = narrow ? p.maxWidth : '794px'
  const pageW = narrow ? p.maxWidth : '210mm'
  const screenW = narrow ? maxW : '794px'
  return `
  @media screen{
    html,body{margin:0;padding:0;background:#fff;width:auto;max-width:100%;overflow-x:visible;text-align:left}
    .page{width:${screenW};max-width:${screenW};min-width:0;margin:0 auto;overflow:visible;border-radius:0;box-shadow:none;background:#fff;box-sizing:border-box;text-align:left}
  }
  @media print{
    .page{width:100%;max-width:100%;min-width:0;min-height:0!important;height:auto!important;margin:0;overflow:visible;page-break-after:auto}
    .inv-doc-legal-footer{break-before:avoid;page-break-before:avoid;break-inside:auto;page-break-inside:auto}
  }
  .inv-vendor-identity:not(.inv-vendor-header-meta){text-align:left;align-items:flex-start}
  .inv-vendor-header-meta{text-align:center;align-items:center}
  .inv-header-row{display:flex;justify-content:space-between;align-items:flex-start;width:100%;text-align:left}
  @media print{html,body{width:100%;background:#fff}.page{width:100%;max-width:100%;margin:0}}
  `
}

function injectPageCss(html: string, paperSize: PaperSize, settings: InvoiceSettings): string {
  const css = documentPageShellCss(paperSize) + pageCss(paperSize) + layoutCss(settings)
  const withShell = html.replace('</style>', `  ${css}\n</style>`)
  return injectInvoicePageSheetNormalizeCss(withShell, paperSize)
}

// ─── Template: Thermal (narrow receipt) ──────────────────────────────────────

function thermalTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const p       = PAPER_SIZES.find(s => s.id === settings.paper_size) || PAPER_SIZES[0]
  let logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  // Thermal: when no company logo, allow-listed vendors still get the InfocomX mark (see resolveInvoiceTemplateLogoPath).
  if (!logoUrl) {
    const slug = resolveVendorSlugForBranding(inv)
    if (slug && mayUseInfocomxHrAssetsForSlug(slug)) {
      logoUrl = resolveMediaUrl(resolveInfocomxLogoUrl(''))
    }
  }
  const td      = thermalDefaults(settings.paper_size)
  const lim     = THERMAL_SIZE_LIMITS
  const logoH    = clampNum(settings.receipt_logo_height, td.logoHeight, lim.logoHeight.min, lim.logoHeight.max)
  const fs       = `${clampNum(settings.receipt_font_size, td.fontSize, lim.fontSize.min, lim.fontSize.max)}px`
  const headerPx = clampNum(settings.receipt_header_font_size, td.headerFontSize, lim.headerFontSize.min, lim.headerFontSize.max)
  const headerFs = `${headerPx}px`
  const urlFs    = `${clampNum(settings.receipt_url_font_size, td.urlFontSize, lim.urlFontSize.min, lim.urlFontSize.max)}px`
  const titleFs  = `${clampNum(settings.receipt_title_font_size, headerPx, lim.titleFontSize.min, lim.titleFontSize.max)}px`
  const lineSp   = clampNum(settings.receipt_line_spacing, td.lineSpacing, lim.lineSpacing.min, lim.lineSpacing.max)
  const receiptTitle   = String(settings.receipt_title ?? '').trim() || 'TAX INVOICE'
  const footerText     = String(settings.receipt_footer_text ?? '').trim() || 'Computer generated. Valid tax invoice.'
  const signatureLabel = String(settings.receipt_signature_label ?? '').trim() || 'Authorised Signatory'

  const sub    = Number(inv.subtotal || 0)
  const disc   = Number(inv.discount_amount || 0)
  const cgst   = Number(inv.cgst_amount || 0)
  const sgst   = Number(inv.sgst_amount || 0)
  const igst   = Number(inv.igst_amount || 0)
  const tax    = Number(inv.total_tax || 0)
  const round  = Number(inv.round_off || 0)
  const total  = Number(inv.total || 0)
  const paid   = Number(inv.amount_paid || 0)
  const bal    = Number(inv.balance_due || 0)

  const notes  = (inv.notes as string) || settings.default_notes || ''
  const terms  = (inv.terms_and_conditions as string) || settings.default_terms || ''

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',Courier,monospace;font-size:${fs};color:#000;background:#fff}
  .page{width:${p.maxWidth};max-width:${p.maxWidth};margin:0 auto;padding:3px}
  .c{text-align:center}
  .r{text-align:right}
  .b{font-weight:bold}
  .sep{border-top:1px dashed #000;margin:3px 0}
  .row{display:flex;justify-content:space-between;line-height:${lineSp}}
  table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:${fs}}
  th{border-bottom:1px solid #000;padding:1px 1px;font-size:${fs};white-space:nowrap}
  td{padding:1px 1px;vertical-align:top}
  td.num,th.num{white-space:nowrap;font-variant-numeric:tabular-nums}
  @media print{body{background:#fff}.page{margin:0}}
  ${pageCss(settings.paper_size)}
</style></head>
<body><div class="page">

  ${logoUrl ? `<div class="c" style="margin-bottom:3px;line-height:0">${logoImg(logoUrl, `height:${logoH}px;max-width:${p.maxWidth}`, settings)}</div>` : ''}
  <div class="c b" style="font-size:${headerFs}">${inv.vendor_name || ''}</div>
  ${settings.show_vendor_address !== false && addr ? `<div class="c" style="font-size:${fs}">${addr}</div>` : ''}
  ${settings.show_gstin && inv.vendor_gstin ? `<div class="c">GSTIN: ${inv.vendor_gstin}</div>` : ''}
  ${thermalVendorUrlLine(settings, inv, urlFs)}

  <div class="sep"></div>
  <div class="c b" style="font-size:${titleFs};letter-spacing:.08em">${receiptTitle}</div>
  <div class="sep"></div>

  <div class="row"><span>Invoice No:</span><span class="b">${inv.invoice_number}</span></div>
  <div class="row"><span>Date:</span><span>${fmtDate(inv.created_at as string)}</span></div>
  ${(settings.show_due_date ?? true) && inv.due_date ? `<div class="row"><span>Due:</span><span>${fmtDate(inv.due_date as string)}</span></div>` : ''}
  ${(settings.show_financial_year ?? true) && inv.financial_year ? `<div class="row"><span>F.Y.:</span><span>${inv.financial_year}</span></div>` : ''}
  ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div class="row"><span>Ref:</span><span>${inv.booking_number}</span></div>` : ''}

  ${settings.show_customer_address !== false ? `
  <div class="sep"></div>
  <div><span class="b">Bill To:</span> ${inv.customer_name || ''}</div>
  ${settings.show_phone && inv.customer_phone ? `<div>${inv.customer_phone}</div>` : ''}
  ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div>${inv.customer_email}</div>` : ''}
  ${settings.show_gstin && inv.customer_gstin ? `<div>GSTIN: ${inv.customer_gstin}</div>` : ''}` : ''}

  <div class="sep"></div>
  <table>
    <colgroup>
      <col style="width:34%" />
      <col style="width:8%" />
      <col style="width:29%" />
      <col style="width:29%" />
    </colgroup>
    <thead>
      <tr>
        <th style="text-align:left">ITEM</th>
        <th class="num" style="text-align:center">Q</th>
        <th class="num" style="text-align:right">RATE</th>
        <th class="num" style="text-align:right">AMT</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((it) => {
        const qty   = Number(it.qty || it.quantity || 0)
        const rate  = Number(it.rate || it.price || 0)
        const disc  = Number(it.discount || 0)
        // Pre-tax taxable amount — consistent with the Subtotal row below.
        const lineAmt = qty * rate - disc
        return `<tr>
          <td>${thermalItemDetailsCell(it, settings, fs)}</td>
          <td class="num" style="text-align:center">${qty}</td>
          <td class="num" style="text-align:right">${fmt(rate)}</td>
          <td class="num" style="text-align:right">${fmt(lineAmt)}</td>
        </tr>`
      }).join('')}
    </tbody>
  </table>

  <div class="sep"></div>
  <div class="row"><span>Subtotal</span><span>${fmt(sub)}</span></div>
  ${disc > 0 ? `<div class="row"><span>Discount</span><span>-${fmt(disc)}</span></div>` : ''}
  ${settings.show_tax_breakdown && cgst > 0 ? `<div class="row"><span>CGST</span><span>${fmt(cgst)}</span></div>` : ''}
  ${settings.show_tax_breakdown && sgst > 0 ? `<div class="row"><span>SGST</span><span>${fmt(sgst)}</span></div>` : ''}
  ${settings.show_tax_breakdown && igst > 0 ? `<div class="row"><span>IGST</span><span>${fmt(igst)}</span></div>` : ''}
  ${!settings.show_tax_breakdown && tax > 0 ? `<div class="row"><span>Tax</span><span>${fmt(tax)}</span></div>` : ''}
  ${round !== 0 ? `<div class="row"><span>Round Off</span><span>${fmt(round)}</span></div>` : ''}
  <div class="sep"></div>
  <div class="row b" style="font-size:${headerFs}"><span>TOTAL</span><span>${fmt(total)}</span></div>
  ${paid > 0 ? `<div class="row" style="color:#059669"><span>Paid</span><span>${fmt(paid)}</span></div>` : ''}
  ${bal > 0 ? `<div class="row b" style="color:#dc2626"><span>Balance Due</span><span>${fmt(bal)}</span></div>` : ''}

  ${hasBankDetailsContent(settings) ? `
  <div class="sep"></div>
  <div class="b">Payment Details</div>
  ${settings.bank_name ? `<div>${settings.bank_name}</div>` : ''}
  ${settings.account_holder_name ? `<div>${settings.account_holder_name}</div>` : ''}
  ${settings.account_number ? `<div>A/C: ${settings.account_number}</div>` : ''}
  ${settings.ifsc_code ? `<div>IFSC: ${settings.ifsc_code}</div>` : ''}
  ${settings.upi_id ? `<div>UPI: ${settings.upi_id}</div>` : ''}
  ` : ''}

  ${settings.show_notes && notes ? `
  <div class="sep"></div>
  <div class="b">Notes</div>
  <div style="white-space:pre-wrap">${notes}</div>
  ` : ''}

  ${settings.show_terms && terms ? `
  <div class="sep"></div>
  <div style="font-size:${fs};white-space:pre-wrap;width:100%">${terms}</div>
  ` : ''}

  ${settings.show_signature ? `
  <div class="sep"></div>
  <div class="inv-doc-pdf-footer-tail inv-doc-signature-block">
  ${settings.signature_url
    ? `<div class="c inv-doc-signature-wrap"><img class="inv-doc-signature" src="${settings.signature_url}" alt="" style="max-height:48px;max-width:100%;width:auto;height:auto;object-fit:contain;display:block;margin:4px auto;background:#fff"/></div>`
    : `<div style="height:30px;border-bottom:1px solid #000;margin:0 20px 4px"></div>`}
  <div class="c" style="margin-top:2px">${signatureLabel}</div>
  <div class="c b inv-doc-signatory-name">${settings.signatory_name || (inv.vendor_name || '')}</div>
  </div>
  ` : ''}

  ${qrBlockFooter(settings) || qrBlockHeader(settings) ? `
  <div class="sep"></div>
  <div class="c">${qrBlockFooter(settings) || qrBlockHeader(settings)}</div>
  ` : ''}

  <div class="sep"></div>
  <div class="c inv-doc-legal-footer" style="font-size:${fs}">${(settings.show_legal_note ?? true) ? footerText : ''}</div>
</div></body></html>`
}

// ─── Template: Corporate ─────────────────────────────────────────────────────

function corporateTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  // Horizontal inset lives on `.page` (not a wrapper between sections). applyLayout
  // discards markup between marked sections, which previously left Notes flush on the accent bar.
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#0f172a;background:#f8fafc}
  .page{max-width:800px;margin:20px auto;background:#fff;border-left:4px solid ${color};padding:0 ${INV_PAGE_PAD_X} 28px}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0;border-left:4px solid ${color}}}
</style></head>
<body spellcheck="false"><div class="page">

  <!-- Letterhead -->
  ${sec('header', `
  <div style="padding:26px 0 18px;border-bottom:1px solid #e2e8f0">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:28px">
      <div style="display:flex;align-items:flex-start;gap:16px;min-width:0;flex:1">
        ${logoImg(logoUrl, 'height:64px;max-width:120px', settings)}
        <div style="min-width:0;padding-top:2px">
          <div style="font-size:22px;font-weight:800;color:#0f172a;letter-spacing:-0.4px;line-height:1.15">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#64748b;margin-top:6px;letter-spacing:.02em">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:11px;color:#64748b;margin-top:4px;line-height:1.55;max-width:340px">${addr}</div>` : ''}
          <div class="inv-url-slot"></div>
        </div>
      </div>
      <div style="display:flex;align-items:flex-start;gap:14px;flex-shrink:0">
        ${qrBlockHeader(settings)}
        <div style="text-align:right;padding-left:18px;border-left:2px solid ${color};min-width:188px">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:.16em;color:${color};font-weight:800">Tax Invoice</div>
          <div style="font-size:15px;font-weight:800;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0f172a;margin-top:6px">${inv.invoice_number}</div>
          <div style="margin-top:10px;display:grid;grid-template-columns:auto auto;column-gap:14px;row-gap:2px;justify-content:end;font-size:11px;line-height:1.5">
            <span style="color:#94a3b8;text-align:right">Date</span><span style="color:#0f172a;font-weight:600;text-align:left">${fmtDate(inv.created_at as string)}</span>
            ${(settings.show_due_date ?? true) && inv.due_date ? `<span style="color:#94a3b8;text-align:right">Due</span><span style="color:#0f172a;font-weight:600;text-align:left">${fmtDate(inv.due_date as string)}</span>` : ''}
            ${(settings.show_financial_year ?? true) && inv.financial_year ? `<span style="color:#94a3b8;text-align:right">F.Y.</span><span style="color:#0f172a;font-weight:600;text-align:left">${inv.financial_year}</span>` : ''}
            ${(settings.show_booking_number ?? true) && inv.booking_number ? `<span style="color:#94a3b8;text-align:right">Ref</span><span style="color:#0f172a;font-weight:600;text-align:left">${inv.booking_number}</span>` : ''}
          </div>
        </div>
      </div>
    </div>
  </div>`)}

  ${settings.show_customer_address !== false ? `
  ${sec('meta', `
  <div style="margin:16px 0 4px;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid ${color};border-radius:8px">
    <div>
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.14em;color:${color};font-weight:700;margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:14px;line-height:1.3;color:#0f172a">${inv.customer_name || ''}</div>
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#6b7280;margin-top:4px;line-height:1.4">${inv.customer_email}</div>` : ''}
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:4px;line-height:1.4">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:4px;line-height:1.4">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>
  </div>`)}` : ''}

  ${sec('items', `<div style="padding-top:20px">${invoiceItemsSection(items, settings, color)}</div>`)}
  ${sec('totals', `
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px;padding-top:4px">
      ${totalsTable(inv, settings, 260)}
    </div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Colorblock ─────────────────────────────────────────────────────

function colorblockTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Arial',sans-serif;font-size:12px;color:#1f2937;background:#f3f4f6}
  /* Keep a usable content width so the line-items table never collapses letter-by-letter. */
  .page{max-width:800px;min-width:0;margin:20px auto;background:#fff;display:flex;min-height:1000px}
  .sidebar{width:168px;background:${color};flex-shrink:0;padding:24px 14px;display:flex;flex-direction:column;gap:18px}
  .main{flex:1;min-width:0;padding:24px 20px;display:flex;flex-direction:column;gap:18px}
  table{width:100%;border-collapse:collapse;table-layout:auto}
  th,td{word-break:normal;overflow-wrap:break-word}
  td.num,th.num{white-space:nowrap}
  @media print{body{background:#fff}.page{margin:0;min-width:0}}
</style></head>
<body><div class="page">

  <!-- Sidebar (keep outside layout markers so flex structure survives applyLayout) -->
  <div class="sidebar">
    ${logoUrl ? `<div style="margin-bottom:4px">${logoImg(logoUrl, 'height:50px;max-width:140px;background:rgba(255,255,255,.15);padding:4px', settings)}</div>` : ''}
    <div>
      <div style="font-size:14px;font-weight:800;color:#fff;line-height:1.3">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;color:rgba(255,255,255,.6);margin-top:4px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:9px;color:rgba(255,255,255,.6);margin-top:4px;line-height:1.5">${addr}</div>` : ''}
      <div class="inv-url-slot"></div>
    </div>
    <div style="border-top:1px solid rgba(255,255,255,.2);padding-top:16px">
      <div style="font-size:9px;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.12em;margin-bottom:6px">Invoice No.</div>
      <div style="font-size:13px;font-weight:700;font-family:monospace;color:#fff;word-break:break-all">${inv.invoice_number}</div>
    </div>
    <div>
      <div style="font-size:9px;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.12em;margin-bottom:4px">Date</div>
      <div style="font-size:11px;font-weight:600;color:#fff">${fmtDate(inv.created_at as string)}</div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:9px;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.12em;margin-top:8px;margin-bottom:4px">Due Date</div><div style="font-size:11px;font-weight:600;color:#fff">${fmtDate(inv.due_date as string)}</div>` : ''}
    </div>
    <div>
      <div style="font-size:9px;color:rgba(255,255,255,.5);text-transform:uppercase;letter-spacing:.12em;margin-bottom:4px">Total</div>
      <div style="font-size:20px;font-weight:800;color:#fff">${fmt(inv.total)}</div>
      <div style="margin-top:4px;font-size:9px;padding:2px 8px;display:inline-block;background:${Number(inv.balance_due) > 0 ? 'rgba(220,38,38,.25)' : 'rgba(22,163,74,.25)'};color:${Number(inv.balance_due) > 0 ? '#fca5a5' : '#86efac'};border-radius:20px">
        ${Number(inv.balance_due) > 0 ? `Due: ${fmt(inv.balance_due)}` : 'Paid in Full'}
      </div>
    </div>
    ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:9px;color:rgba(255,255,255,.5)">Ref: ${inv.booking_number}</div>` : ''}
    ${qrBlockHeader(settings) ? `
    <div style="border-top:1px solid rgba(255,255,255,.2);padding-top:14px;text-align:center">
      ${qrBlockHeader(settings)}
    </div>` : ''}
  </div>

  <!-- Main content -->
  <div class="main">
${sec('meta', settings.show_customer_address !== false ? `
    <div>
      <div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:${color};margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:14px">${inv.customer_name || ''}</div>
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_email}</div>` : ''}
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '')}

${sec('items', `
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;table-layout:fixed;min-width:0">
        <thead>
          <tr style="border-bottom:2px solid ${color}">
            ${invoiceTableHeadCells(settings, `padding:7px 5px;font-size:10px;color:${color};font-weight:600;white-space:nowrap`, { discLabel: 'DISC.', numAlign: 'left' })}
          </tr>
        </thead>
        <tbody>${itemRows(items, settings, color)}</tbody>
      </table>
    </div>`)}

${sec('totals', `
    <div style="display:flex;justify-content:flex-end">
      <table style="width:260px;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>
    </div>`)}

    <div style="margin-top:auto">
      ${commonFooter(inv, settings)}
    </div>
  </div>
</div></body></html>`
}

// ─── Template: Compact ───────────────────────────────────────────────────────

function compactTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Arial',sans-serif;font-size:11px;color:#1f2937;background:#fff}
  .page{max-width:800px;margin:20px auto;padding:24px 28px}
  table{width:100%;border-collapse:collapse}
  @media print{.page{margin:0}}
</style></head>
<body><div class="page">

${sec('header', `
  <!-- Header: compact two-column -->
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;padding-bottom:10px;border-bottom:2px solid ${color}">
    <div style="display:flex;align-items:center;gap:10px">
      ${logoImg(logoUrl, 'height:40px;max-width:90px', settings)}
      <div>
        <div style="font-size:15px;font-weight:800;color:#111">${inv.vendor_name || ''}</div>
        ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;color:#6b7280">GSTIN: ${inv.vendor_gstin}</div>` : ''}
        ${settings.show_vendor_address !== false && addr ? `<div style="font-size:9px;color:#6b7280">${addr}</div>` : ''}
      </div>
    </div>
    <div style="display:flex;align-items:flex-start;gap:12px">
      ${qrBlockHeader(settings)}
      <div style="text-align:right">
        <div style="font-size:16px;font-weight:800;color:${color};letter-spacing:1px">TAX INVOICE</div>
        <div style="font-family:monospace;font-size:12px;color:#374151;margin-top:2px">${inv.invoice_number}</div>
        <div style="font-size:9px;color:#9ca3af;margin-top:2px">Date: ${fmtDate(inv.created_at as string)}${(settings.show_due_date ?? true) && inv.due_date ? ` | Due: ${fmtDate(inv.due_date as string)}` : ''}${(settings.show_financial_year ?? true) && inv.financial_year ? ` | FY: ${inv.financial_year}` : ''}</div>
        ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:9px;font-family:monospace;color:#6b7280">Ref: ${inv.booking_number}</div>` : ''}
      </div>
    </div>
  </div>`)}

${sec('meta', settings.show_customer_address !== false ? `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;padding:8px 10px;background:#f8fafc;border-radius:4px;font-size:11px">
    <div>
      <span style="font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#9ca3af;margin-right:6px">Bill To:</span>
      <span style="font-weight:700">${inv.customer_name || ''}</span>
      ${settings.show_phone && inv.customer_phone ? `<span style="color:#6b7280;margin-left:8px">${inv.customer_phone}</span>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<span style="color:#6b7280;margin-left:8px">GSTIN: ${inv.customer_gstin}</span>` : ''}
    </div>
    ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="color:#6b7280">${inv.customer_email}</div>` : '<div></div>'}
  </div>` : '')}

${sec('items', `
  <table style="margin-bottom:10px;font-size:10.5px;width:100%;border-collapse:collapse;table-layout:fixed">
    <thead>
      <tr style="background:${color};color:#fff">
        ${invoiceTableHeadCells(settings, 'padding:5px 6px;font-size:9px;font-weight:600;white-space:nowrap', { discLabel: 'DISC.', numAlign: 'left' })}
      </tr>
    </thead>
    <tbody>${itemRows(items, settings, color)}</tbody>
  </table>`)}

${sec('totals', `
  <div style="display:flex;justify-content:flex-end;margin-bottom:12px">
    <table style="width:260px;font-size:11px;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>
  </div>`)}

  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Bold ──────────────────────────────────────────────────────────

function boldTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Arial',sans-serif;font-size:12px;color:#1f2937;background:#f8fafc}
  .page{max-width:800px;margin:20px auto;background:#fff;overflow:hidden}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0}}
</style></head>
<body><div class="page">

${sec('header', `
  <!-- Hero strip -->
  <div style="background:${color};padding:0;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:stretch;flex-wrap:wrap;width:100%;box-sizing:border-box">
      <div style="padding:24px 28px;display:flex;align-items:center;gap:14px;flex:1 1 280px;min-width:0">
        ${logoImg(logoUrl, 'height:52px;max-width:110px;background:rgba(255,255,255,.2);padding:4px', settings)}
        <div>
          <div style="font-size:18px;font-weight:900;color:#fff;letter-spacing:-0.5px">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;color:rgba(255,255,255,.65);margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:9px;color:rgba(255,255,255,.65);margin-top:1px">${addr}</div>` : ''}
          <div class="inv-url-slot"></div>
        </div>
      </div>
      <div style="background:rgba(0,0,0,.18);padding:24px 28px;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;flex:1 1 160px;min-width:0">
        ${qrBlockHeader(settings)}
        <div style="font-size:9px;color:rgba(255,255,255,.55);text-transform:uppercase;letter-spacing:.15em">Invoice No.</div>
        <div style="font-size:16px;font-weight:800;font-family:monospace;color:#fff;margin-top:2px">${inv.invoice_number}</div>
        <div style="font-size:9px;color:rgba(255,255,255,.55);margin-top:6px">${fmtDate(inv.created_at as string)}</div>
        ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:9px;font-family:monospace;color:rgba(255,255,255,.5);margin-top:2px">Ref: ${inv.booking_number}</div>` : ''}
      </div>
    </div>
  </div>`)}

${sec('meta', `
  <div style="background:#1f2937;padding:16px 28px;display:flex;justify-content:space-between;align-items:center">
    <div style="display:flex;gap:32px">
      ${settings.show_customer_address !== false ? `<div>
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em">Bill To</div>
        <div style="font-size:13px;font-weight:700;color:#fff;margin-top:2px">${inv.customer_name || ''}</div>
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:10px;color:#9ca3af">${inv.customer_phone}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:10px;color:#9ca3af">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>` : ''}
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div><div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em">Due Date</div><div style="font-size:12px;font-weight:600;color:#fff;margin-top:2px">${fmtDate(inv.due_date as string)}</div></div>` : ''}
    </div>
    <div style="text-align:right">
      <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;letter-spacing:.1em">Total Amount</div>
      <div style="font-size:30px;font-weight:900;color:${color};line-height:1;margin-top:4px">${fmt(inv.total)}</div>
      <div style="margin-top:5px;font-size:9px;display:inline-block;padding:2px 10px;border-radius:20px;background:${Number(inv.balance_due) > 0 ? 'rgba(220,38,38,.2)' : 'rgba(22,163,74,.2)'};color:${Number(inv.balance_due) > 0 ? '#f87171' : '#4ade80'}">
        ${Number(inv.balance_due) > 0 ? `Balance Due: ${fmt(inv.balance_due)}` : '✓ Paid in Full'}
      </div>
    </div>
  </div>`)}

  <div style="padding:24px 28px 0">
${sec('items', `
    <table style="margin-bottom:16px;width:100%;border-collapse:collapse;table-layout:fixed">
      <thead>
        <tr style="border-bottom:3px solid ${color}">
          ${invoiceTableHeadCells(settings, 'padding:8px 6px;font-size:10px;color:#374151;font-weight:700;white-space:nowrap', { discLabel: 'DISC.', numAlign: 'left' })}
        </tr>
      </thead>
      <tbody>${itemRows(items, settings, color)}</tbody>
    </table>`)}

${sec('totals', `
    <div style="display:flex;justify-content:flex-end;margin-bottom:20px">
      <table style="width:280px;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table>
    </div>`)}
  </div>

  <div style="padding:0 28px 28px">
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Visual (product-image showcase) ───────────────────────────────

function visualTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  const sub    = Number(inv.subtotal || 0)
  const disc   = Number(inv.discount_amount || 0)
  const cgst   = Number(inv.cgst_amount || 0)
  const sgst   = Number(inv.sgst_amount || 0)
  const igst   = Number(inv.igst_amount || 0)
  const tax    = Number(inv.total_tax || 0)
  const round  = Number(inv.round_off || 0)
  const total  = Number(inv.total || 0)
  const paid   = Number(inv.amount_paid || 0)
  const bal    = Number(inv.balance_due || 0)

  const itemCards = items.map((it, i) => {
    const qty   = Number(it.qty || it.quantity || 0)
    const rate  = Number(it.rate || it.price || 0)
    const disc2 = Number(it.discount || 0)
    const tax2  = Number(it.cgst_amt || 0) + Number(it.sgst_amt || 0) + Number(it.igst_amt || 0)
    // Pre-tax taxable amount (consistent with Subtotal row).
    const total2 = qty * rate - disc2
    const imgUrl = (it.image_url || it.image || '') as string
    const hasImg = !!imgUrl

    return `
    <div style="display:flex;align-items:flex-start;gap:14px;padding:14px 0;border-bottom:1px solid #f1f5f9${i === 0 ? ';border-top:1px solid #f1f5f9' : ''}">
      <!-- Product image -->
      <div style="flex-shrink:0;width:72px;height:72px;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;background:#f8fafc">
        ${hasImg
          ? `<img src="${resolveMediaUrl(imgUrl)}" style="width:72px;height:72px;object-fit:cover;display:block" crossorigin="anonymous"/>`
          : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:22px">&#9638;</div>`}
      </div>
      <!-- Item details -->
      <div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:700;color:#1e293b;line-height:1.35">${it.name || ''}</div>
            ${settings.show_description && it.description ? `<div style="font-size:10px;color:#94a3b8;margin-top:2px;line-height:1.4">${it.description}</div>` : ''}
            ${settings.show_hsn && (it.hsn_sac || it.hsn_code) ? `<div style="font-size:9px;color:#94a3b8;margin-top:3px">HSN/SAC: ${it.hsn_sac || it.hsn_code}</div>` : ''}
          </div>
          <div style="font-size:15px;font-weight:800;color:${color};white-space:nowrap;flex-shrink:0">${fmt(total2)}</div>
        </div>
        <div style="display:flex;gap:16px;margin-top:8px;flex-wrap:wrap">
          <div style="font-size:10px;background:#f1f5f9;border-radius:20px;padding:2px 10px;color:#64748b">
            <span style="color:#94a3b8">Qty</span> <strong>${qty}</strong>
          </div>
          <div style="font-size:10px;background:#f1f5f9;border-radius:20px;padding:2px 10px;color:#64748b">
            <span style="color:#94a3b8">Rate</span> <strong>${fmt(rate)}</strong>
          </div>
          ${disc2 > 0 ? `<div style="font-size:10px;background:#fef2f2;border-radius:20px;padding:2px 10px;color:#dc2626"><span style="color:#fca5a5">Disc</span> <strong>-${fmt(disc2)}</strong></div>` : ''}
          ${tax2 > 0 ? `<div style="font-size:10px;background:#f0fdf4;border-radius:20px;padding:2px 10px;color:#16a34a"><span style="color:#86efac">Tax</span> <strong>${fmt(tax2)}</strong></div>` : ''}
        </div>
      </div>
    </div>`
  }).join('')

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;font-size:12px;color:#1e293b;background:#f8fafc}
  .page{max-width:800px;margin:20px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,.07)}
  @media print{body{background:#fff}.page{margin:0;border-radius:0;box-shadow:none}}
</style></head>
<body><div class="page">

${sec('header', `
  <!-- Visual header: left brand / right invoice badge -->
  <div style="padding:28px 32px;border-bottom:1px solid #f1f5f9">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px">
      <!-- Brand -->
      <div style="display:flex;align-items:center;gap:14px">
        ${logoImg(logoUrl, 'height:56px;max-width:110px', settings)}
        <div>
          <div style="font-size:20px;font-weight:800;color:#0f172a;letter-spacing:-0.4px">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#94a3b8;margin-top:3px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#94a3b8;margin-top:2px;line-height:1.5">${addr}</div>` : ''}
        </div>
      </div>
      <!-- Invoice badge -->
      <div style="display:flex;align-items:flex-start;gap:12px;flex-shrink:0">
        ${qrBlockHeader(settings)}
        <div style="background:${color};border-radius:10px;padding:16px 20px;text-align:right;min-width:180px">
          <div style="font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:rgba(255,255,255,.7);font-weight:600">Tax Invoice</div>
          <div style="font-size:18px;font-weight:900;font-family:monospace;color:#fff;margin-top:4px">${inv.invoice_number}</div>
          <div style="font-size:10px;color:rgba(255,255,255,.7);margin-top:6px">${fmtDate(inv.created_at as string)}</div>
          ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:10px;color:rgba(255,255,255,.6);margin-top:2px">Due: ${fmtDate(inv.due_date as string)}</div>` : ''}
          ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:9px;font-family:monospace;color:rgba(255,255,255,.55);margin-top:4px">Ref: ${inv.booking_number}</div>` : ''}
        </div>
      </div>
    </div>
  </div>`)}

${sec('meta', `
  <!-- Bill To + summary strip -->
  <div style="display:grid;grid-template-columns:1fr auto;gap:0;border-bottom:1px solid #f1f5f9">
    ${settings.show_customer_address !== false ? `<div style="padding:16px 32px">
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.14em;color:#94a3b8;font-weight:600;margin-bottom:5px">Bill To</div>
      <div style="font-size:14px;font-weight:700;color:#0f172a">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#64748b;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#64748b">${inv.customer_email}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#64748b;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
    <div style="padding:16px 32px;text-align:right;border-left:1px solid #f1f5f9;display:flex;flex-direction:column;justify-content:center">
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.14em;color:#94a3b8;font-weight:600;margin-bottom:5px">Total Amount</div>
      <div style="font-size:28px;font-weight:900;color:${color};line-height:1">${fmt(total)}</div>
      <div style="margin-top:6px;display:inline-flex;align-items:center;justify-content:flex-end">
        <span style="font-size:10px;padding:2px 10px;border-radius:20px;font-weight:600;background:${bal > 0 ? '#fef2f2' : '#f0fdf4'};color:${bal > 0 ? '#dc2626' : '#16a34a'}">
          ${bal > 0 ? `Balance Due: ${fmt(bal)}` : '✓ Paid in Full'}
        </span>
      </div>
    </div>
  </div>`)}

${sec('items', `
  <!-- Product cards -->
  <div style="padding:4px 32px 8px">
    <div style="font-size:9px;text-transform:uppercase;letter-spacing:.14em;color:#94a3b8;font-weight:600;margin:14px 0 0">
      Items (${items.length})
    </div>
    ${itemCards}
  </div>`)}

${sec('totals', `
  <!-- Totals panel -->
  <div style="display:flex;justify-content:flex-end;padding:0 32px 20px">
    <div style="background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;overflow:hidden;min-width:280px">
      <table style="width:100%;border-collapse:collapse">
        <tbody>
          <tr><td style="padding:8px 14px;color:#64748b;font-size:11px">Subtotal</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(sub)}</td></tr>
          ${disc > 0 ? `<tr><td style="padding:8px 14px;color:#dc2626;font-size:11px">Discount</td><td style="padding:8px 14px;text-align:right;color:#dc2626;font-size:11px">-${fmt(disc)}</td></tr>` : ''}
          ${settings.show_tax_breakdown && cgst > 0 ? `<tr><td style="padding:8px 14px;color:#64748b;font-size:11px">CGST</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(cgst)}</td></tr>` : ''}
          ${settings.show_tax_breakdown && sgst > 0 ? `<tr><td style="padding:8px 14px;color:#64748b;font-size:11px">SGST</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(sgst)}</td></tr>` : ''}
          ${settings.show_tax_breakdown && igst > 0 ? `<tr><td style="padding:8px 14px;color:#64748b;font-size:11px">IGST</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(igst)}</td></tr>` : ''}
          ${!settings.show_tax_breakdown && tax > 0 ? `<tr><td style="padding:8px 14px;color:#64748b;font-size:11px">Tax</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(tax)}</td></tr>` : ''}
          ${round !== 0 ? `<tr><td style="padding:8px 14px;color:#64748b;font-size:11px">Round Off</td><td style="padding:8px 14px;text-align:right;font-size:11px">${fmt(round)}</td></tr>` : ''}
          <tr style="background:${color}">
            <td style="padding:12px 14px;font-weight:800;font-size:13px;color:#fff">Total</td>
            <td style="padding:12px 14px;text-align:right;font-weight:800;font-size:13px;color:#fff">${fmt(total)}</td>
          </tr>
          ${paid > 0 ? `<tr><td style="padding:8px 14px;color:#059669;font-size:11px;font-weight:600">Amount Paid</td><td style="padding:8px 14px;text-align:right;color:#059669;font-size:11px;font-weight:600">${fmt(paid)}</td></tr>` : ''}
          ${bal > 0 ? `<tr><td style="padding:8px 14px;color:#dc2626;font-weight:700;font-size:11px">Balance Due</td><td style="padding:8px 14px;text-align:right;color:#dc2626;font-weight:700;font-size:11px">${fmt(bal)}</td></tr>` : ''}
        </tbody>
      </table>
    </div>
  </div>`)}

  <div style="padding:0 32px 28px">
    ${commonFooter(inv, settings)}
  </div>

</div></body></html>`
}

// ─── Template: Right Logo ────────────────────────────────────────────────────

function rightlogoTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f9fafb}.page{max-width:800px;margin:20px auto;background:#fff;padding:32px;border-radius:6px}@media print{body{background:#fff}.page{margin:0;border-radius:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:3px solid ${color}">
    <div style="flex:1;padding-right:20px">
      <div style="font-size:22px;font-weight:800;color:${color};letter-spacing:1px">TAX INVOICE</div>
      ${(settings.show_copy_label ?? true) ? '<div style="font-size:9px;color:#9ca3af;margin-top:2px">ORIGINAL FOR RECIPIENT</div>' : ''}
      <div style="font-size:20px;font-weight:700;color:#111;margin-top:12px">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.5">${addr}</div>` : ''}
      ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#6b7280;margin-top:6px;font-family:monospace">Booking: ${inv.booking_number}</div>` : ''}
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px;min-width:140px">
      ${logoImg(logoUrl, 'height:72px;max-width:140px;object-fit:contain', settings)}
      ${qrBlockHeader(settings)}
    </div>
  </div>`)}
${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:12px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="color:#6b7280;font-size:11px">Invoice No.</span><span style="font-weight:700;font-family:monospace">${inv.invoice_number}</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="color:#6b7280;font-size:11px">Date</span><span>${fmtDate(inv.created_at as string)}</span></div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="display:flex;justify-content:space-between"><span style="color:#6b7280;font-size:11px">Due Date</span><span>${fmtDate(inv.due_date as string)}</span></div>` : ''}
    </div>
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
  </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Centered ──────────────────────────────────────────────────────

function centeredTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#1f2937;background:#fff}.page{max-width:800px;margin:20px auto;padding:36px}@media print{.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="text-align:center;margin-bottom:28px;padding-bottom:20px;border-bottom:2px solid ${color}">
    ${logoImg(logoUrl, 'height:64px;max-width:160px;object-fit:contain;margin:0 auto 10px;display:block', settings)}
    <div style="font-size:22px;font-weight:700;color:#111">${inv.vendor_name || ''}</div>
    ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:4px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
    ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:4px;line-height:1.5">${addr}</div>` : ''}
    <div style="margin-top:14px;font-size:24px;font-weight:300;letter-spacing:4px;color:${color}">INVOICE</div>
    <div style="font-family:monospace;font-size:13px;color:#374151;margin-top:4px">${inv.invoice_number}</div>
    ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#9ca3af;margin-top:4px">Ref: ${inv.booking_number}</div>` : ''}
    <div style="margin-top:12px;display:flex;justify-content:center;gap:16px;align-items:flex-start">${qrBlockHeader(settings)}</div>
  </div>`)}
${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:24px">
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Bill To</div>
      <div style="font-weight:600;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
    <div style="text-align:right">
      <div style="font-size:11px;margin-bottom:4px"><span style="color:#6b7280">Date: </span>${fmtDate(inv.created_at as string)}</div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:11px"><span style="color:#6b7280">Due: </span>${fmtDate(inv.due_date as string)}</div>` : ''}
    </div>
  </div>`)}
${sec('items', invoiceItemsSection(items, settings, color, false))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 260)}</div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Left Logo ─────────────────────────────────────────────────────

function leftlogoTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#0f172a;background:#f8fafc}.page{max-width:800px;margin:20px auto;background:#fff;border-radius:10px;overflow:hidden}@media print{body{background:#fff}.page{margin:0;border-radius:0}}</style></head>
<body spellcheck="false"><div class="page">
${sec('header', `
  <div style="padding:28px 32px 0">
    <div style="display:flex;align-items:flex-start;gap:18px">
      <div style="flex-shrink:0;padding-top:2px">
        ${logoImg(logoUrl, 'height:68px;max-width:120px;object-fit:contain', settings)}
      </div>
      <div style="flex:1;min-width:0;display:flex;justify-content:space-between;align-items:flex-start;gap:24px">
        <div style="min-width:0;flex:1;max-width:440px">
          <div style="font-size:22px;font-weight:800;color:#0f172a;letter-spacing:-0.4px;line-height:1.15">${inv.vendor_name || ''}</div>
          ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:6px;letter-spacing:.02em">GSTIN: ${inv.vendor_gstin}</div>` : ''}
          ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.5;max-width:420px">${addr}</div>` : ''}
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div style="display:inline-block;background:${color};color:#fff;font-size:11px;font-weight:800;letter-spacing:1.6px;padding:7px 12px;border-radius:4px;line-height:1">TAX INVOICE</div>
          <div style="margin-top:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:700;color:#0f172a">${inv.invoice_number}</div>
          ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#64748b;margin-top:4px">Ref: ${inv.booking_number}</div>` : ''}
          ${qrBlockHeader(settings) ? `<div style="display:flex;justify-content:flex-end;margin-top:10px">${qrBlockHeader(settings)}</div>` : ''}
        </div>
      </div>
    </div>
    <div style="height:3px;margin-top:18px;border-radius:999px;background:linear-gradient(90deg,${color} 0%,${color} 32%,#e2e8f0 32%)"></div>
  </div>`)}
  <div style="padding:18px 32px 28px">
${sec('meta', `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid #e2e8f0">
      ${settings.show_customer_address !== false ? `<div style="min-width:0">
        <div style="font-size:9px;color:${color};text-transform:uppercase;letter-spacing:.14em;font-weight:700;margin-bottom:6px">Bill To</div>
        <div style="font-weight:700;font-size:14px;color:#0f172a;line-height:1.3">${inv.customer_name || ''}</div>
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#64748b;margin-top:4px">${inv.customer_phone}</div>` : ''}
        ${(settings.show_customer_email ?? true) && inv.customer_email ? `<div style="font-size:11px;color:#64748b;margin-top:2px">${inv.customer_email}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#64748b;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>` : '<div></div>'}
      <div style="text-align:right;flex-shrink:0">
        <div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:.14em;font-weight:700;margin-bottom:6px">Date</div>
        <div style="font-weight:700;font-size:13px;color:#0f172a">${fmtDate(inv.created_at as string)}</div>
        ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:11px;color:#64748b;margin-top:6px">Due ${fmtDate(inv.due_date as string)}</div>` : ''}
        ${(settings.show_financial_year ?? true) && inv.financial_year ? `<div style="font-size:11px;color:#64748b;margin-top:2px">F.Y. ${inv.financial_year}</div>` : ''}
      </div>
    </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Top Right Logo · Bottom Left Logo ─────────────────────────────

function toprightlogobottomleftTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f9fafb}.page{max-width:800px;margin:20px auto;background:#fff;padding:32px;border-radius:6px}@media print{body{background:#fff}.page{margin:0;border-radius:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:3px solid ${color}">
    <div style="flex:1;padding-right:24px">
      <div style="font-size:22px;font-weight:800;color:${color};letter-spacing:1px">TAX INVOICE</div>
      ${(settings.show_copy_label ?? true) ? '<div style="font-size:9px;color:#9ca3af;margin-top:2px">ORIGINAL FOR RECIPIENT</div>' : ''}
      <div style="font-size:20px;font-weight:700;color:#111;margin-top:12px">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.5">${addr}</div>` : ''}
      ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#6b7280;margin-top:6px;font-family:monospace">Booking: ${inv.booking_number}</div>` : ''}
      <div style="font-family:monospace;font-size:12px;color:#374151;margin-top:8px">${inv.invoice_number}</div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px;min-width:140px">
      ${logoImg(logoUrl, 'height:72px;max-width:140px;object-fit:contain', settings)}
      ${qrBlockHeader(settings)}
    </div>
  </div>`)}
${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:12px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="color:#6b7280;font-size:11px">Invoice No.</span><span style="font-weight:700;font-family:monospace">${inv.invoice_number}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:#6b7280;font-size:11px">Date</span><span>${fmtDate(inv.created_at as string)}</span></div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="display:flex;justify-content:space-between;margin-top:6px"><span style="color:#6b7280;font-size:11px">Due Date</span><span>${fmtDate(inv.due_date as string)}</span></div>` : ''}
    </div>
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
  </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
  ${commonFooter(inv, settings, logoUrl ? { url: logoUrl, position: 'bottom-left', size: 'md' } : undefined)}
</div></body></html>`
}

// ─── Template: Top Left Logo · Bottom Right Logo ─────────────────────────────

function topleftlogobottomrightTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f9fafb}.page{max-width:800px;margin:20px auto;background:#fff;padding:32px;border-radius:6px}@media print{body{background:#fff}.page{margin:0;border-radius:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:3px solid ${color}">
    <div style="display:flex;flex-direction:column;align-items:flex-start;gap:10px;min-width:140px">
      ${logoImg(logoUrl, 'height:72px;max-width:140px;object-fit:contain', settings)}
      ${qrBlockHeader(settings)}
    </div>
    <div style="flex:1;text-align:right;padding-left:24px">
      <div style="font-size:22px;font-weight:800;color:${color};letter-spacing:1px">TAX INVOICE</div>
      ${(settings.show_copy_label ?? true) ? '<div style="font-size:9px;color:#9ca3af;margin-top:2px">ORIGINAL FOR RECIPIENT</div>' : ''}
      <div style="font-size:20px;font-weight:700;color:#111;margin-top:12px">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.5">${addr}</div>` : ''}
      ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-size:10px;color:#6b7280;margin-top:6px;font-family:monospace">Booking: ${inv.booking_number}</div>` : ''}
      <div style="font-family:monospace;font-size:12px;color:#374151;margin-top:8px">${inv.invoice_number}</div>
    </div>
  </div>`)}
${sec('meta', `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:12px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="color:#6b7280;font-size:11px">Invoice No.</span><span style="font-weight:700;font-family:monospace">${inv.invoice_number}</span></div>
      <div style="display:flex;justify-content:space-between"><span style="color:#6b7280;font-size:11px">Date</span><span>${fmtDate(inv.created_at as string)}</span></div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="display:flex;justify-content:space-between;margin-top:6px"><span style="color:#6b7280;font-size:11px">Due Date</span><span>${fmtDate(inv.due_date as string)}</span></div>` : ''}
    </div>
    ${settings.show_customer_address !== false ? `<div>
      <div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '<div></div>'}
  </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
  ${commonFooter(inv, settings, logoUrl ? { url: logoUrl, position: 'bottom-right', size: 'md' } : undefined)}
</div></body></html>`
}

// ─── Template: Letterhead ──────────────────────────────────────────────────────

function letterheadTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Times New Roman',Georgia,serif;font-size:12px;color:#1f2937;background:#fff}.page{max-width:800px;margin:20px auto;padding:40px 44px;border:1px solid #e5e7eb}@media print{.page{margin:0;border:none}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:14px;border-bottom:1px solid #111;margin-bottom:6px">
    <div style="display:flex;align-items:center;gap:12px">
      ${logoImg(logoUrl, 'height:52px;max-width:100px;object-fit:contain', settings)}
      <div>
        <div style="font-size:18px;font-weight:700;color:#111">${inv.vendor_name || ''}</div>
        ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">${addr}</div>` : ''}
      </div>
    </div>
    <div style="text-align:right">
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280">GSTIN: ${inv.vendor_gstin}</div>` : ''}
    </div>
  </div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.15em">Official Tax Invoice</div>
    <div style="display:flex;align-items:center;gap:12px">${qrBlockHeader(settings)}<span style="font-family:monospace;font-size:14px;font-weight:700">${inv.invoice_number}</span></div>
  </div>`)}
${sec('meta', settings.show_customer_address !== false ? `
  <div style="margin-bottom:20px;padding:12px 0;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">
    <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:4px">Bill To</div>
    <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
    ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
    <div style="font-size:11px;color:#6b7280;margin-top:6px">Date: ${fmtDate(inv.created_at as string)}${(settings.show_due_date ?? true) && inv.due_date ? ` · Due: ${fmtDate(inv.due_date as string)}` : ''}</div>
  </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color, false))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 260)}</div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Banner ────────────────────────────────────────────────────────

function bannerTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  const logoBox = logoImg(logoUrl, 'height:48px;max-width:96px;object-fit:contain;background:#fff;border-radius:6px;padding:4px', settings)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f8fafc}.page{max-width:800px;margin:20px auto;background:#fff;border-radius:8px;overflow:hidden}@media print{body{background:#fff}.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="background:linear-gradient(90deg,${color} 0%,${color}dd 100%);padding:20px 28px;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;width:100%;box-sizing:border-box">
      <div style="min-width:0;flex:1 1 100px;max-width:32%">${logoBox}</div>
      <div style="flex:1 1 140px;min-width:0;text-align:center">
        <div style="font-size:22px;font-weight:900;letter-spacing:1px">INVOICE</div>
        <div style="font-size:13px;opacity:.85;margin-top:4px;word-break:break-word">${inv.vendor_name || ''}</div>
        ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;opacity:.7;margin-top:2px;word-break:break-all">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      </div>
      <div style="min-width:0;flex:1 1 100px;max-width:32%;display:flex;justify-content:flex-end;text-align:right;font-size:10px;opacity:.9">
        <div>
          <div style="font-weight:700;letter-spacing:.05em">TAX INVOICE</div>
          <div style="font-family:monospace;margin-top:4px;opacity:.85">${inv.invoice_number}</div>
        </div>
      </div>
    </div>
  </div>
  <div style="padding:16px 28px;background:#f8fafc;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center">
    <div style="font-family:monospace;font-weight:700;font-size:14px;color:${color}">${inv.invoice_number}</div>
    <div style="display:flex;align-items:center;gap:12px;font-size:11px;color:#6b7280">
      ${qrBlockHeader(settings)}
      <span>${fmtDate(inv.created_at as string)}</span>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<span>Due ${fmtDate(inv.due_date as string)}</span>` : ''}
    </div>
  </div>
  ${settings.show_vendor_address !== false && addr ? `<div style="padding:8px 28px;font-size:10px;color:#6b7280;border-bottom:1px solid #f1f5f9">${addr}</div>` : ''}`)}
  <div style="padding:24px 28px">
${sec('meta', settings.show_customer_address !== false ? `
    <div style="margin-bottom:20px;padding:12px;background:#f8fafc;border-radius:6px;border-left:4px solid ${color}">
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#9ca3af;margin-bottom:4px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Executive ───────────────────────────────────────────────────────

function executiveTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#1f2937;background:#fff}.page{max-width:800px;margin:20px auto;padding:36px}@media print{.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px;position:relative">
    <div style="flex:1;z-index:1">
      <div style="font-size:11px;font-weight:600;color:${color};text-transform:uppercase;letter-spacing:.2em;margin-bottom:8px">Tax Invoice</div>
      <div style="font-size:24px;font-weight:700;color:#111;line-height:1.2">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:6px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:4px;line-height:1.5;max-width:360px">${addr}</div>` : ''}
      <div style="margin-top:16px;font-family:monospace;font-size:15px;font-weight:600;color:#374151">${inv.invoice_number}</div>
      <div style="font-size:11px;color:#6b7280;margin-top:4px">${fmtDate(inv.created_at as string)}</div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px;z-index:1">
      ${logoImg(logoUrl, 'height:96px;max-width:180px;object-fit:contain', settings)}
      ${qrBlockHeader(settings)}
    </div>
  </div>
  <div style="height:3px;background:linear-gradient(90deg,${color},transparent);margin-bottom:24px"></div>`)}
${sec('meta', settings.show_customer_address !== false ? `
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px">
    <div>
      <div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Bill To</div>
      <div style="font-weight:600;font-size:14px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>
    ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="text-align:right"><div style="font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:6px">Due Date</div><div style="font-weight:600">${fmtDate(inv.due_date as string)}</div></div>` : '<div></div>'}
  </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color, false))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px"><div style="background:#f8fafc;border-radius:8px;padding:12px;min-width:260px"><table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table></div></div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Stripe ──────────────────────────────────────────────────────────

function stripeTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f9fafb}.page{max-width:800px;margin:20px auto;background:#fff;overflow:hidden;border-radius:6px}@media print{body{background:#fff}.page{margin:0;border-radius:0}}</style></head>
<body><div class="page">
  <div style="height:6px;background:linear-gradient(90deg,${color} 33%,#1f2937 33%,#1f2937 66%,${color} 66%)"></div>
${sec('header', `
  <div style="padding:22px 28px 18px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e5e7eb">
    <div style="display:flex;align-items:center;gap:12px;min-width:130px">
      ${logoImg(logoUrl, 'height:50px;max-width:100px;object-fit:contain', settings)}
    </div>
    <div style="text-align:center;flex:1">
      <div style="font-size:19px;font-weight:800;color:#111">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;color:#6b7280;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      <div style="font-size:16px;font-weight:700;color:${color};margin-top:6px;letter-spacing:1px">TAX INVOICE</div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:130px">
      ${qrBlockHeader(settings)}
      <div style="font-family:monospace;font-size:11px;color:#6b7280">${inv.invoice_number}</div>
    </div>
  </div>
  ${settings.show_vendor_address !== false && addr ? `<div style="padding:6px 28px;font-size:10px;color:#6b7280;text-align:center;border-bottom:1px solid #f3f4f6">${addr}</div>` : ''}`)}
  <div style="padding:24px 28px">
${sec('meta', `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px">
      <div style="border:1px solid #e5e7eb;border-radius:6px;padding:12px">
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:4px">Invoice Details</div>
        <div style="font-family:monospace;font-weight:700">${inv.invoice_number}</div>
        <div style="font-size:11px;color:#6b7280;margin-top:4px">${fmtDate(inv.created_at as string)}</div>
        ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="font-size:11px;color:#6b7280">Due: ${fmtDate(inv.due_date as string)}</div>` : ''}
      </div>
      ${settings.show_customer_address !== false ? `<div style="border:1px solid #e5e7eb;border-radius:6px;padding:12px">
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:4px">Bill To</div>
        <div style="font-weight:700">${inv.customer_name || ''}</div>
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>` : '<div></div>'}
    </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Tax Compliance (reference Indian GST layout) ─────────────────

function taxcomplianceTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const accent = settings.color || '#1e3a5f'
  const tableColor = '#111827'
  const items = (inv.items as InvData[]) || []
  const addr = vendorAddr(inv.vendor_address as Record<string, string>)
  const billAddr = vendorAddr(inv.billing_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  const itemLabel = settings.items_section_label || 'SERVICES'
  const bankHtml = bankBlock(settings, 'card')
  const totalsHtml = totalsTable(inv, settings, 300, 'font-size:10px')
  const footerGrid = bankHtml
    ? `<div style="display:grid;grid-template-columns:1fr minmax(280px,auto);gap:24px;align-items:flex-start;margin-bottom:4px">
        <div>${bankHtml}</div>
        <div style="display:flex;justify-content:flex-end">${totalsHtml}</div>
      </div>`
    : `<div style="display:flex;justify-content:flex-end;margin-bottom:4px">${totalsHtml}</div>`

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Segoe UI',system-ui,-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;font-size:12px;color:#111827;background:#eef1f5;line-height:1.45}
  .page{max-width:800px;margin:16px auto;background:#fff;padding:28px 32px;border:1px solid #e5e7eb}
  table{width:100%;border-collapse:collapse}
  @media print{body{background:#fff}.page{margin:0;border:none;box-shadow:none}}
  @media screen{.page{box-shadow:0 2px 16px rgba(15,23,42,.08)}}
</style></head>
<body><div class="page">
${sec('header', `
  <div class="inv-header-row" style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px;padding-bottom:14px;border-bottom:2px solid ${accent};width:100%;text-align:left">
    <div style="flex:0 0 auto">${logoHeaderSlot(logoUrl, 'height:64px;max-width:120px', settings, 120, 64)}</div>
    ${vendorHeaderMetaCentered(inv, settings, addr, '#4b5563')}
    <div style="text-align:right;min-width:150px;flex-shrink:0">
      <div style="font-size:15px;font-weight:800;color:${accent};letter-spacing:.4px">TAX INVOICE</div>
      ${(settings.show_copy_label ?? true) ? '<div style="font-size:8px;color:#9ca3af;margin-top:3px;text-transform:uppercase;letter-spacing:.08em">Original for recipient</div>' : ''}
    </div>
  </div>`)}
${sec('meta', `
  ${referenceGstMetaBarHtml(inv, settings)}
  ${referenceGstCustomerAreaHtml(inv, settings, accent, billAddr)}`)}
${sec('items', invoiceItemsSection(items, settings, tableColor, true, {
  itemLabel,
  subtotalFooter: true,
  marginBottom: '14px',
  cellPad: '9px 10px',
}))}
${sec('totals', `
  ${footerGrid}
`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: GST Pro (logo left) ───────────────────────────────────────────

function gstproTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f1f5f9}.page{max-width:800px;margin:20px auto;background:#fff;border:1px solid #cbd5e1}@media print{body{background:#fff}.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:grid;grid-template-columns:auto 1fr auto;gap:16px;padding:20px 24px;border-bottom:2px solid ${color};align-items:start">
    <div style="border:1px solid #e5e7eb;border-radius:6px;padding:8px;background:#f8fafc;min-width:110px;text-align:center">
      ${logoImg(logoUrl, 'height:64px;max-width:100px;object-fit:contain;display:block;margin:0 auto', settings)}
    </div>
    <div>
      <div style="font-size:18px;font-weight:800;color:#111">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:4px">GSTIN: <strong>${inv.vendor_gstin}</strong></div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.4">${addr}</div>` : ''}
    </div>
    <div style="text-align:right;min-width:130px">
      <div style="background:${color};color:#fff;padding:8px 14px;border-radius:4px;font-weight:800;font-size:14px;letter-spacing:1px">TAX INVOICE</div>
      ${(settings.show_copy_label ?? true) ? '<div style="font-size:8px;color:#9ca3af;margin-top:4px">ORIGINAL FOR RECIPIENT</div>' : ''}
      ${qrBlockHeader(settings)}
    </div>
  </div>`)}
  <div style="padding:16px 24px">
${sec('meta', `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px">
      <div style="border:1px solid #e5e7eb;border-radius:4px;overflow:hidden">
        <div style="background:${color};color:#fff;font-size:9px;font-weight:700;padding:5px 10px;text-transform:uppercase;letter-spacing:.08em">Invoice Details</div>
        <div style="padding:10px;font-size:11px;line-height:1.7">
          <div><span style="color:#6b7280">No:</span> <strong style="font-family:monospace">${inv.invoice_number}</strong></div>
          <div><span style="color:#6b7280">Date:</span> ${fmtDate(inv.created_at as string)}</div>
          ${(settings.show_due_date ?? true) && inv.due_date ? `<div><span style="color:#6b7280">Due:</span> ${fmtDate(inv.due_date as string)}</div>` : ''}
          ${(settings.show_financial_year ?? true) && inv.financial_year ? `<div><span style="color:#6b7280">F.Y.:</span> ${inv.financial_year}</div>` : ''}
        </div>
      </div>
      ${settings.show_customer_address !== false ? `<div style="border:1px solid #e5e7eb;border-radius:4px;overflow:hidden">
        <div style="background:#f1f5f9;font-size:9px;font-weight:700;padding:5px 10px;text-transform:uppercase;letter-spacing:.08em;color:#374151">Bill To</div>
        <div style="padding:10px;font-size:11px;line-height:1.6">
          <div style="font-weight:700;font-size:12px">${inv.customer_name || ''}</div>
          ${settings.show_phone && inv.customer_phone ? `<div style="color:#6b7280">${inv.customer_phone}</div>` : ''}
          ${settings.show_gstin && inv.customer_gstin ? `<div style="color:#6b7280">GSTIN: ${inv.customer_gstin}</div>` : ''}
        </div>
      </div>` : '<div></div>'}
    </div>`)}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 300, 'border:1px solid #e5e7eb')}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Retail (logo left) ──────────────────────────────────────────────

function retailTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  const total   = Number(inv.total || 0)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#fff}.page{max-width:800px;margin:20px auto}@media print{.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:center;padding:16px 20px;background:#111;color:#fff">
    <div style="display:flex;align-items:center;gap:12px">
      ${logoImg(logoUrl, 'height:48px;max-width:90px;object-fit:contain;background:#fff;border-radius:4px;padding:3px', settings)}
      <div>
        <div style="font-size:16px;font-weight:800">${inv.vendor_name || ''}</div>
        ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:9px;opacity:.7;margin-top:2px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      </div>
    </div>
    <div style="text-align:right">
      <div style="font-size:9px;opacity:.6;text-transform:uppercase">Invoice Total</div>
      <div style="font-size:26px;font-weight:900;color:${color}">${fmt(total)}</div>
    </div>
  </div>
  <div style="display:flex;justify-content:space-between;padding:10px 20px;background:${color}15;border-bottom:2px solid ${color};font-size:11px">
    <span><strong>Invoice:</strong> <span style="font-family:monospace">${inv.invoice_number}</span></span>
    <span><strong>Date:</strong> ${fmtDate(inv.created_at as string)}</span>
    ${(settings.show_due_date ?? true) && inv.due_date ? `<span><strong>Due:</strong> ${fmtDate(inv.due_date as string)}</span>` : ''}
  </div>`)}
  <div style="padding:20px">
${sec('meta', settings.show_customer_address !== false ? `
    <div style="margin-bottom:16px;padding:10px 14px;background:#f8fafc;border-left:4px solid ${color};border-radius:0 6px 6px 0">
      <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:3px">Customer</div>
      <div style="font-weight:700">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280">${inv.customer_phone}</div>` : ''}
    </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 280)}</div>`)}
    ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#9ca3af;text-align:center;margin-top:8px">${addr}</div>` : ''}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Side Right (logo right sidebar) ─────────────────────────────────

function siderightTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#f9fafb}.page{max-width:800px;margin:20px auto;background:#fff;display:flex;min-height:600px;border-radius:6px;overflow:hidden}@media print{body{background:#fff}.page{margin:0}}</style></head>
<body><div class="page">
  <div style="flex:1;padding:28px 24px">
    <div style="margin-bottom:20px">
      <div style="font-size:22px;font-weight:800;color:${color}">INVOICE</div>
      <div style="font-family:monospace;font-size:13px;color:#374151;margin-top:4px">${inv.invoice_number}</div>
      <div style="font-size:11px;color:#6b7280;margin-top:4px">${fmtDate(inv.created_at as string)}</div>
    </div>
${sec('meta', settings.show_customer_address !== false ? `
    <div style="margin-bottom:18px;padding:12px;background:#f8fafc;border-radius:6px">
      <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:4px">Bill To</div>
      <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
      ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280">GSTIN: ${inv.customer_gstin}</div>` : ''}
    </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 260)}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
  <div style="width:150px;background:${color};color:#fff;padding:20px 14px;display:flex;flex-direction:column;align-items:center;gap:12px;flex-shrink:0">
    ${logoImg(logoUrl, 'height:72px;max-width:120px;object-fit:contain;background:rgba(255,255,255,.15);border-radius:6px;padding:6px', settings)}
    <div style="text-align:center;width:100%">
      <div style="font-size:11px;font-weight:700;line-height:1.3">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:8px;opacity:.75;margin-top:6px;word-break:break-all">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      <div class="inv-url-slot"></div>
    </div>
    <div style="width:100%;height:1px;background:rgba(255,255,255,.25)"></div>
    <div style="font-size:9px;text-align:center;opacity:.8;width:100%">
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="margin-bottom:4px">Due ${fmtDate(inv.due_date as string)}</div>` : ''}
      ${(settings.show_booking_number ?? true) && inv.booking_number ? `<div style="font-family:monospace;font-size:8px">${inv.booking_number}</div>` : ''}
    </div>
    ${qrBlockHeader(settings)}
  </div>
</div></body></html>`
}

// ─── Template: Framed (logo right) ───────────────────────────────────────────

function framedTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Georgia,serif;font-size:12px;color:#1f2937;background:#f8fafc}.page{max-width:800px;margin:20px auto;background:#fff;border:3px double ${color};padding:28px 32px}@media print{body{background:#fff}.page{margin:0}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:1px solid #d1d5db">
    <div style="flex:1;padding-right:16px">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.2em;color:${color};font-weight:700">Tax Invoice</div>
      <div style="font-size:20px;font-weight:700;margin-top:6px;color:#111">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:4px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.4">${addr}</div>` : ''}
      <div style="margin-top:10px;font-family:monospace;font-size:12px;color:#374151">${inv.invoice_number} · ${fmtDate(inv.created_at as string)}</div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
      ${logoImg(logoUrl, 'height:80px;max-width:130px;object-fit:contain', settings)}
      ${qrBlockHeader(settings)}
    </div>
  </div>`)}
${sec('meta', settings.show_customer_address !== false ? `
  <div style="margin-bottom:18px;font-size:11px">
    <span style="color:#9ca3af;text-transform:uppercase;font-size:9px;letter-spacing:.1em">Bill To — </span>
    <strong>${inv.customer_name || ''}</strong>
    ${settings.show_phone && inv.customer_phone ? ` · ${inv.customer_phone}` : ''}
    ${settings.show_gstin && inv.customer_gstin ? ` · GSTIN: ${inv.customer_gstin}` : ''}
  </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color, false))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 270)}</div>`)}
  ${commonFooter(inv, settings)}
</div></body></html>`
}

// ─── Template: Slim Left (logo left column) ──────────────────────────────────

function slimleftTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:12px;color:#111;background:#fff}.page{max-width:800px;margin:20px auto;display:flex;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden}@media print{.page{margin:0;border:none}}</style></head>
<body><div class="page">
  <div style="width:170px;background:#f8fafc;border-right:1px solid #e5e7eb;padding:20px 14px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;gap:10px">
    ${logoImg(logoUrl, 'height:70px;max-width:130px;object-fit:contain', settings)}
    <div style="text-align:center;width:100%">
      <div style="font-size:12px;font-weight:800;color:#111;line-height:1.3">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:8px;color:#6b7280;margin-top:6px;word-break:break-all">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:8px;color:#9ca3af;margin-top:6px;line-height:1.4">${addr}</div>` : ''}
      <div class="inv-url-slot"></div>
    </div>
    <div style="width:100%;height:2px;background:${color};margin-top:4px"></div>
    ${qrBlockHeader(settings)}
  </div>
  <div style="flex:1;padding:22px 24px">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px">
      <div style="font-size:20px;font-weight:800;color:${color}">TAX INVOICE</div>
      <div style="text-align:right;font-size:11px;color:#6b7280">
        <div style="font-family:monospace;font-weight:700;color:#111;font-size:13px">${inv.invoice_number}</div>
        <div style="margin-top:2px">${fmtDate(inv.created_at as string)}</div>
        ${(settings.show_due_date ?? true) && inv.due_date ? `<div>Due: ${fmtDate(inv.due_date as string)}</div>` : ''}
      </div>
    </div>
${sec('meta', settings.show_customer_address !== false ? `
    <div style="margin-bottom:16px;padding:10px 12px;border:1px dashed #d1d5db;border-radius:6px">
      <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:3px">Bill To</div>
      <div style="font-weight:700">${inv.customer_name || ''}</div>
      ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280">${inv.customer_phone}</div>` : ''}
    </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px">${totalsTable(inv, settings, 260)}</div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Template: Premium Right (logo right, feature strip) ─────────────────────

function premiumrightTemplate(inv: InvData, settings: InvoiceSettings, backendApiBase: string): string {
  const color   = settings.color || '#1a56db'
  const items   = (inv.items as InvData[]) || []
  const addr    = vendorAddr(inv.vendor_address as Record<string, string>)
  const logoUrl = resolveLogoUrl(settings, inv, backendApiBase)
  const total   = Number(inv.total || 0)
  const bal     = Number(inv.balance_due || 0)

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#111;background:#f3f4f6}.page{max-width:800px;margin:20px auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 8px rgba(0,0,0,.06)}@media print{body{background:#fff}.page{margin:0;box-shadow:none}}</style></head>
<body><div class="page">
${sec('header', `
  <div style="padding:24px 28px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:20px">
    <div style="flex:1">
      <div style="display:inline-block;background:${color};color:#fff;font-size:9px;font-weight:700;padding:4px 10px;border-radius:20px;text-transform:uppercase;letter-spacing:.1em;margin-bottom:10px">Tax Invoice</div>
      <div style="font-size:22px;font-weight:800;color:#111;line-height:1.2">${inv.vendor_name || ''}</div>
      ${settings.show_gstin && inv.vendor_gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:6px">GSTIN: ${inv.vendor_gstin}</div>` : ''}
      ${settings.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:4px;line-height:1.4">${addr}</div>` : ''}
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:10px">
      ${logoImg(logoUrl, 'height:88px;max-width:150px;object-fit:contain;border:1px solid #e5e7eb;border-radius:8px;padding:6px;background:#fff', settings)}
      ${qrBlockHeader(settings)}
    </div>
  </div>
  <div style="margin:18px 28px 0;display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
    <div style="background:#f8fafc;border-radius:8px;padding:10px;text-align:center;border:1px solid #e5e7eb">
      <div style="font-size:8px;color:#9ca3af;text-transform:uppercase">Invoice No</div>
      <div style="font-family:monospace;font-weight:700;font-size:11px;margin-top:3px">${inv.invoice_number}</div>
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:10px;text-align:center;border:1px solid #e5e7eb">
      <div style="font-size:8px;color:#9ca3af;text-transform:uppercase">Date</div>
      <div style="font-weight:600;font-size:11px;margin-top:3px">${fmtDate(inv.created_at as string)}</div>
    </div>
    <div style="background:${color}12;border-radius:8px;padding:10px;text-align:center;border:1px solid ${color}40">
      <div style="font-size:8px;color:#6b7280;text-transform:uppercase">Total</div>
      <div style="font-weight:800;font-size:12px;color:${color};margin-top:3px">${fmt(total)}</div>
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:10px;text-align:center;border:1px solid #e5e7eb">
      <div style="font-size:8px;color:#9ca3af;text-transform:uppercase">Status</div>
      <div style="font-weight:600;font-size:11px;margin-top:3px;color:${bal > 0 ? '#dc2626' : '#059669'}">${bal > 0 ? 'Due' : 'Paid'}</div>
    </div>
  </div>`)}
  <div style="padding:20px 28px 28px">
${sec('meta', settings.show_customer_address !== false ? `
    <div style="margin-bottom:16px;display:flex;gap:16px">
      <div style="flex:1;padding:12px;background:#f8fafc;border-radius:8px;border-left:4px solid ${color}">
        <div style="font-size:9px;color:#9ca3af;text-transform:uppercase;margin-bottom:4px">Bill To</div>
        <div style="font-weight:700;font-size:13px">${inv.customer_name || ''}</div>
        ${settings.show_phone && inv.customer_phone ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${inv.customer_phone}</div>` : ''}
        ${settings.show_gstin && inv.customer_gstin ? `<div style="font-size:11px;color:#6b7280">GSTIN: ${inv.customer_gstin}</div>` : ''}
      </div>
      ${(settings.show_due_date ?? true) && inv.due_date ? `<div style="padding:12px;background:#fef3c7;border-radius:8px;min-width:120px;text-align:center">
        <div style="font-size:8px;color:#92400e;text-transform:uppercase">Due Date</div>
        <div style="font-weight:700;font-size:12px;color:#92400e;margin-top:4px">${fmtDate(inv.due_date as string)}</div>
      </div>` : ''}
    </div>` : '')}
${sec('items', invoiceItemsSection(items, settings, color))}
${sec('totals', `<div style="display:flex;justify-content:flex-end;margin-bottom:16px"><div style="background:#f8fafc;border-radius:8px;padding:12px;min-width:280px;border:1px solid #e5e7eb"><table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col /><col style="width:42%" /></colgroup><tbody>${totalsBlock(inv, settings)}</tbody></table></div></div>`)}
    ${commonFooter(inv, settings)}
  </div>
</div></body></html>`
}

// ─── Main Export ─────────────────────────────────────────────────────────────

export function generateInvoiceHtml(
  rawInv: InvData,
  rawSettings: Partial<InvoiceSettings>,
  backendApiBase = '',
): string {
  // The templates below insert these values into HTML as text / quoted attributes, and much of it is
  // typed by customers (name, notes, item names) or vendors (labels, notes). Escape it once here so
  // none of it can inject markup or script into the document. Only `template_pages_html` stays raw:
  // it is deliberate HTML, sanitised by the server on save and on read. See htmlSafety.ts.
  const inv = applyInvoiceShippingAddressFallback(escapeDocData(rawInv) as InvData)
  let s: InvoiceSettings = escapeDocData({ ...DEFAULT_INVOICE_SETTINGS, ...rawSettings })
  s = alignLayoutSectionsWithDisplayOptions(s)
  if (showAmountInWordsEnabled(s) && normalizeInvoiceTemplateId(s.template) === REFERENCE_GST_TEMPLATE_ID && !s.amount_in_words_position) {
    s.amount_in_words_position = 'footer'
  }
  const qrImage = typeof rawInv.einvoice_qr_image === 'string' && rawInv.einvoice_qr_image.startsWith('data:image/')
    ? rawInv.einvoice_qr_image
    : ''
  if (qrImage || rawInv.einvoice_irn) {
    s.show_qr_code = true
    if (qrImage) s.qr_code_url = qrImage
    s.qr_code_label = 'e-Invoice QR'
  }
  s.template = normalizeInvoiceTemplateId(s.template)
  // Narrow paper sizes always use the thermal receipt template
  if (isNarrow(s.paper_size)) return thermalTemplate(inv, s, backendApiBase)
  let html: string
  switch (s.template) {
    case 'modern':     html = modernTemplate(inv, s, backendApiBase); break
    case 'minimal':    html = minimalTemplate(inv, s, backendApiBase); break
    case 'luxury':     html = luxuryTemplate(inv, s, backendApiBase); break
    case 'corporate':  html = corporateTemplate(inv, s, backendApiBase); break
    case 'colorblock': html = colorblockTemplate(inv, s, backendApiBase); break
    case 'compact':    html = compactTemplate(inv, s, backendApiBase); break
    case 'bold':       html = boldTemplate(inv, s, backendApiBase); break
    case 'visual':     html = visualTemplate(inv, s, backendApiBase); break
    case 'rightlogo':  html = rightlogoTemplate(inv, s, backendApiBase); break
    case 'leftlogo':   html = leftlogoTemplate(inv, s, backendApiBase); break
    case 'centered':   html = centeredTemplate(inv, s, backendApiBase); break
    case 'letterhead': html = letterheadTemplate(inv, s, backendApiBase); break
    case 'banner':     html = bannerTemplate(inv, s, backendApiBase); break
    case 'executive':  html = executiveTemplate(inv, s, backendApiBase); break
    case 'stripe':     html = stripeTemplate(inv, s, backendApiBase); break
    case 'gstpro':     html = gstproTemplate(inv, s, backendApiBase); break
    case 'taxcompliance': html = taxcomplianceTemplate(inv, s, backendApiBase); break
    case 'retail':     html = retailTemplate(inv, s, backendApiBase); break
    case 'sideright':  html = siderightTemplate(inv, s, backendApiBase); break
    case 'framed':     html = framedTemplate(inv, s, backendApiBase); break
    case 'slimleft':   html = slimleftTemplate(inv, s, backendApiBase); break
    case 'premiumright': html = premiumrightTemplate(inv, s, backendApiBase); break
    case 'toprightlogobottomleft': html = toprightlogobottomleftTemplate(inv, s, backendApiBase); break
    case 'topleftlogobottomright': html = topleftlogobottomrightTemplate(inv, s, backendApiBase); break
    default:           html = classicTemplate(inv, s, backendApiBase)
  }
  html = injectWebsiteUrl(html, s, inv)
  html = injectIndianTaxIdentityExtras(html, s, inv)
  html = applyLayout(html, s)
  html = applyQuotationLabels(html, inv)
  return injectPageCss(html, s.paper_size, s)
}

/**
 * Single HTML pipeline for invoice detail preview, print, and PDF download.
 * Applies template design + refreshed page 1 from the live generator (not stale snapshot-only layout).
 */
export type BuildInvoiceDocumentOpts = {
  loadCustomer?: (customerId: string) => Promise<CustomerMasterSlice>
  loadProduct?: (productId: string) => Promise<CatalogThumbnailSource>
  /** Product list for name → thumbnail fallback on older invoice lines. */
  loadProductCatalog?: () => Promise<CatalogThumbRow[]>
  /** Template editor: editable preview wrapper + optional unsaved page HTML. */
  mergeEditable?: boolean
  templatePagesHtmlOverride?: string
  /**
   * When false, skip auth embed fetches — preview paints faster with `/uploads` URLs.
   * Use true (default) for print/PDF download.
   */
  embedMedia?: boolean
}

export async function buildInvoiceDocumentHtml(
  inv: InvData,
  settings: Partial<InvoiceSettings>,
  backendApiBase = '',
  opts: BuildInvoiceDocumentOpts = {},
): Promise<string> {
  const embedMedia = opts.embedMedia !== false
  const storeId = String(inv.store_id || useVendorStore.getState().selectedStore?.id || '').trim()
  const storePromise = storeId ? loadInvoiceStore(storeId) : Promise.resolve(null)
  let docInv = opts.loadCustomer
    ? await enrichInvoiceFromCustomerMaster(inv, opts.loadCustomer)
    : enrichInvoiceForDocumentRender({ ...inv })
  const store = await storePromise
  if (store) docInv = mergeStoreContact(docInv, store)
  docInv = stripAdminContactFromCustomerBlocks(docInv)
  let s: InvoiceSettings = applyInvoiceDisplayFlagsFromData(settings, docInv)
  docInv = enrichInvoiceDocumentFields(docInv, s)
  s = applyInvoiceDisplayFlagsFromData(settings, docInv)
  const rawLogo = resolveInvoiceTemplateLogoPath(s, inv.vendor_logo_url as string, inv)
  const rawSig = s.signature_url || ''
  const einvoiceQr = typeof docInv.einvoice_qr_image === 'string' ? docInv.einvoice_qr_image.trim() : ''
  if (einvoiceQr.startsWith('data:image/') || docInv.einvoice_irn) {
    s = {
      ...s,
      show_qr_code: true,
      qr_code_label: einvoiceQr ? 'e-Invoice QR' : (s.qr_code_label || 'e-Invoice QR'),
      ...(einvoiceQr.startsWith('data:image/') ? { qr_code_url: einvoiceQr } : {}),
    }
  }
  const rawQr = (s.qr_code_url || '').trim()
  const needItemImages = s.show_product_images || s.template === 'visual'
  let items = (inv.items as InvData[]) || []
  if (needItemImages && embedMedia) {
    const needCatalog = items.some(it => {
      if (String(it.image_url || it.image || '').trim()) return false
      const pid = String(it.product_id || '').trim()
      const nameKey = lineItemCatalogNameKey(String(it.name || ''))
      return Boolean(pid || nameKey)
    })
    const catalog = needCatalog && opts.loadProductCatalog
      ? await opts.loadProductCatalog().catch(() => [])
      : undefined
    items = await enrichInvoiceLineItemImages(items, opts.loadProduct, catalog)
  }

  const embedImage = async (rawPath: string): Promise<string> => {
    const raw = rawPath.trim()
    if (!raw || raw.startsWith('data:')) return raw
    const first = await fetchAsDataUrl(raw).catch(() => '')
    if (first.startsWith('data:image/')) return first
    const norm = normalizeStorageImageUrl(raw)
    if (norm && norm !== raw) {
      const second = await fetchAsDataUrl(norm).catch(() => '')
      if (second.startsWith('data:image/')) return second
    }
    return first
  }

  let logoDataUrl = ''
  let sigDataUrl = ''
  let qrDataUrl = ''
  let itemDataUrls: string[] = []
  if (embedMedia) {
    ;[logoDataUrl, sigDataUrl, qrDataUrl, ...itemDataUrls] = await Promise.all([
      s.show_logo !== false && rawLogo ? embedImage(rawLogo) : Promise.resolve(''),
      s.show_signature && rawSig ? embedImage(rawSig) : Promise.resolve(''),
      s.show_qr_code && rawQr ? embedImage(rawQr) : Promise.resolve(''),
      ...items.map(it => {
        const raw = String(it.image_url || it.image || '').trim()
        if (!needItemImages || !raw) return Promise.resolve('')
        if (raw.startsWith('data:')) return Promise.resolve(raw)
        const fetchUrl = browserDisplayUrl(raw) || resolveMediaUrl(raw)
        return fetchUrl ? fetchAsDataUrl(fetchUrl).catch(() => '') : Promise.resolve('')
      }),
    ])
  }

  const enrichedItems = items.map((it, i) => {
    const raw = String(it.image_url || it.image || '').trim()
    const dataUrl = itemDataUrls[i] || ''
    return {
      ...it,
      image_url: raw ? documentImageSrc(raw, dataUrl) : '',
    }
  })

  const logoSrc = s.show_logo !== false && rawLogo ? documentImageSrc(rawLogo, logoDataUrl) : ''
  const sigSrc = s.show_signature && rawSig ? documentImageSrc(rawSig, sigDataUrl) : ''
  const qrSrc = rawQr ? documentImageSrc(rawQr, qrDataUrl) : ''

  const enriched: InvoiceSettings = {
    ...s,
    logo_url: logoSrc || s.logo_url,
    signature_url: sigSrc || s.signature_url,
    qr_code_url: qrSrc || s.qr_code_url,
  }

  const docInvReady: InvData = {
    ...docInv,
    vendor_logo_url: logoSrc || docInv.vendor_logo_url,
    items: enrichedItems,
  }
  const renderSettings = applyInvoiceDisplayFlagsFromData(enriched, docInvReady)
  const pagesOverride = opts.templatePagesHtmlOverride?.trim()
  const mergeSettings: InvoiceSettings = pagesOverride
    ? { ...renderSettings, template_pages_html: pagesOverride }
    : renderSettings

  return mergeInvoiceTemplatePages(
    generateInvoiceHtml(docInvReady, renderSettings, backendApiBase),
    mergeSettings,
    opts.mergeEditable ?? false,
  )
}

/** Print/PDF HTML — fixed A4 sheet width for html2canvas (preview uses injectPreviewFitCss). */
export function invoiceDocumentHtmlForExport(html: string, paperSize?: PaperSize): string {
  return injectDocumentExportCss(html, paperSize)
}

/** Pre-fetches assets, then opens the browser print dialog. */
export async function printInvoice(
  inv: InvData,
  settings: Partial<InvoiceSettings>,
  backendApiBase = '',
  opts: BuildInvoiceDocumentOpts = {},
): Promise<void> {
  const s = { ...DEFAULT_INVOICE_SETTINGS, ...settings }
  const html = invoiceDocumentHtmlForExport(
    await buildInvoiceDocumentHtml(inv, s, backendApiBase, opts),
    s.paper_size,
  )
  openPrintWindow(html)
}

function enrichedHtmlHasPayQr(html: string): boolean {
  return html.includes('inv-doc-qr') || html.includes('Scan to Pay') || html.includes('e-Invoice QR')
}

function enrichedHtmlHasSignature(html: string): boolean {
  return html.includes('inv-doc-signature')
}

function enrichedHtmlHasVendorLogo(html: string): boolean {
  return /class="[^"]*inv-logo-img/i.test(html)
}

function imgClassHasMissingDataEmbed(html: string, className: string): boolean {
  if (!html.includes(className)) return false
  const re = new RegExp(`<img\\b[^>]*class="[^"]*${className}[^"]*"[^>]*>`, 'gi')
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    if (!/\bsrc="data:image\//i.test(m[0])) return true
  }
  return false
}

/** Preview HTML shows pay QR / signature but images are not inlined yet (PDF would miss them). */
export function documentHtmlNeedsMediaEmbed(html: string): boolean {
  if (!html) return false
  return !invoiceExportHtmlHasEmbeddedMedia(html)
    && (
      enrichedHtmlHasPayQr(html)
      || enrichedHtmlHasSignature(html)
      || enrichedHtmlHasVendorLogo(html)
    )
}

/** True when footer signature/QR/logo `<img>` tags use inlined data URLs (required for PDF export). */
export function invoiceExportHtmlHasEmbeddedMedia(html: string): boolean {
  if (imgClassHasMissingDataEmbed(html, 'inv-doc-signature')) return false
  if (imgClassHasMissingDataEmbed(html, 'inv-doc-qr')) return false
  if (imgClassHasMissingDataEmbed(html, 'inv-logo-img')) return false
  return true
}

export type DownloadInvoiceOpts = BuildInvoiceDocumentOpts & {
  /** Reuse document HTML from preview (skips slow rebuild on download). */
  prebuiltRawHtml?: string
}

function invoicePdfExportOpts(settings: InvoiceSettings, exportHtml: string) {
  const imageQuality = settings.pdf_image_quality ?? 0.98
  const usePng = enrichedHtmlHasPayQr(exportHtml) || enrichedHtmlHasSignature(exportHtml)
  return {
    margin: 0,
    orientation: settings.pdf_orientation ?? 'portrait' as const,
    imageQuality,
    canvasScale: 2,
    imageType: (usePng ? 'png' : 'jpeg') as 'png' | 'jpeg',
  }
}

export function invoicePdfFilename(inv: InvData): string {
  return `${String(inv.invoice_number || 'invoice').replace(/\//g, '-')}.pdf`
}

/** Background warm-up entry when preview HTML is embed-ready (instant download). */
export async function buildInvoicePdfWarmCache(
  rawHtml: string,
  inv: InvData,
  settings: Partial<InvoiceSettings>,
): Promise<{ sourceHtml: string; blob: Blob; filename: string } | null> {
  const trimmed = rawHtml?.trim()
  if (!trimmed || !invoiceExportHtmlHasEmbeddedMedia(trimmed)) return null
  const blob = await generateInvoicePdfBlobFromDocumentHtml(trimmed, settings)
  if (!blob?.size) return null
  return {
    sourceHtml: trimmed,
    blob,
    filename: invoicePdfFilename(inv),
  }
}

/** Build a PDF blob matching the template preview (for background warm-up). */
export async function generateInvoicePdfBlobFromDocumentHtml(
  rawHtml: string,
  settings: Partial<InvoiceSettings>,
): Promise<Blob | null> {
  const s = { ...DEFAULT_INVOICE_SETTINGS, ...settings }
  const exportHtml = invoiceDocumentHtmlForExport(rawHtml, s.paper_size)
  const html2pdf = await loadHtml2Pdf()
  return generatePdfBlob(exportHtml, { ...invoicePdfExportOpts(s, exportHtml), html2pdf })
}

/** PDF download — same HTML layout as preview / print (html2pdf). */
export async function downloadInvoiceWithTemplate(
  inv: InvData,
  settings: Partial<InvoiceSettings>,
  _backendApiBase = '',
  opts: DownloadInvoiceOpts = {},
): Promise<void> {
  const s = { ...DEFAULT_INVOICE_SETTINGS, ...settings }
  const prebuilt = opts.prebuiltRawHtml?.trim()
  const canUsePrebuilt = Boolean(
    prebuilt && !documentHtmlNeedsMediaEmbed(prebuilt),
  )
  const buildOpts = canUsePrebuilt
    ? opts
    : { ...opts, prebuiltRawHtml: undefined }
  const [rawHtml, html2pdf] = await Promise.all([
    (async () => {
      let html = canUsePrebuilt && prebuilt
        ? prebuilt
        : await buildInvoiceDocumentHtml(inv, s, _backendApiBase, buildOpts)
      if (documentHtmlNeedsMediaEmbed(html)) {
        html = await buildInvoiceDocumentHtml(inv, s, _backendApiBase, { ...buildOpts, prebuiltRawHtml: undefined })
      }
      return html
    })(),
    loadHtml2Pdf(),
  ])
  const html = invoiceDocumentHtmlForExport(rawHtml, s.paper_size)
  const filename = invoicePdfFilename(inv)
  await downloadAsPdf(html, filename, { ...invoicePdfExportOpts(s, html), html2pdf })
}

/** Word file of the same invoice, with normal text that can be edited in Word. */
export async function downloadInvoiceAsWord(
  inv: InvData,
  settings: Partial<InvoiceSettings>,
  _backendApiBase = '',
  opts: DownloadInvoiceOpts = {},
): Promise<void> {
  const s = { ...DEFAULT_INVOICE_SETTINGS, ...settings }
  const prebuilt = opts.prebuiltRawHtml?.trim()
  const canUsePrebuilt = Boolean(prebuilt && !documentHtmlNeedsMediaEmbed(prebuilt))
  const buildOpts = canUsePrebuilt ? opts : { ...opts, prebuiltRawHtml: undefined }
  let html = canUsePrebuilt && prebuilt
    ? prebuilt
    : await buildInvoiceDocumentHtml(inv, s, _backendApiBase, buildOpts)
  if (documentHtmlNeedsMediaEmbed(html)) {
    html = await buildInvoiceDocumentHtml(inv, s, _backendApiBase, { ...buildOpts, prebuiltRawHtml: undefined })
  }
  downloadAsEditableWord(invoiceDocumentHtmlForExport(html, s.paper_size), invoicePdfFilename(inv))
}

/** Instant download when a warmed PDF blob matches the current preview HTML. */
export function downloadInvoicePdfBlobIfReady(
  previewRawHtml: string,
  cache: { sourceHtml: string; blob: Blob; filename: string } | null,
): boolean {
  if (!cache?.blob?.size || cache.sourceHtml !== previewRawHtml) return false
  if (!invoiceExportHtmlHasEmbeddedMedia(previewRawHtml)) return false
  triggerBlobDownload(cache.blob, cache.filename)
  return true
}

export { preloadPdfEngine }

/**
 * Live preview HTML with logo/signature/QR embedded as data URLs (auth-aware fetch).
 * Avoids broken images in the template editor iframe and matches print output.
 */
export async function buildInvoicePreviewHtml(
  inv: InvData,
  settings: Partial<InvoiceSettings>,
  backendApiBase = '',
  opts: Pick<BuildInvoiceDocumentOpts, 'mergeEditable' | 'templatePagesHtmlOverride'> = {},
): Promise<string> {
  return buildInvoiceDocumentHtml(inv, settings, backendApiBase, opts)
}

/** Apply stored custom pages (if any) on top of generated invoice HTML. */
export function mergeInvoiceTemplatePages(
  generatedHtml: string,
  settings: Partial<InvoiceSettings>,
  editable = false,
): string {
  const stored = settings.template_pages_html?.trim()
  if (!stored) {
    return buildDocumentPreviewHtml(generatedHtml, undefined, editable)
  }
  // Always rebuild page 1 from the live generator for print/PDF; editor keeps stored HTML for typing.
  const refreshed = refreshStoredFirstPage(stored, generatedHtml)
  if (editable) {
    return wrapStoredDocumentPages(refreshed, true)
  }
  // Single-page stored snapshot: use live generator output for print/PDF (page 1 refreshed above).
  if (countOfferPages(stored) <= 1) {
    return generatedHtml
  }
  return mergeStoredPagesForPrint(generatedHtml, refreshed)
}

export type InvoiceDocKind = 'invoice' | 'quotation' | 'receipt'

/** Blank A4 continuation page with header + footer matching invoice template styling. */
export function createBlankInvoiceContinuationPage(opts: {
  pageNumber: number
  settings: Partial<InvoiceSettings>
  vendorName?: string
  vendorGstin?: string
  vendorAddress?: string
  logoUrl?: string
  docKind?: InvoiceDocKind
  paperSize?: PaperSize
}): string {
  const s: InvoiceSettings = { ...DEFAULT_INVOICE_SETTINGS, ...opts.settings }
  const color = s.color || '#1a56db'
  const vendor = opts.vendorName || 'Your Company'
  const gstin = opts.vendorGstin || ''
  const addr = opts.vendorAddress || ''
  const pageNum = opts.pageNumber
  const kind = opts.docKind || 'invoice'
  const narrow = opts.paperSize && opts.paperSize !== 'A4'
  const maxW = narrow
    ? (opts.paperSize === '2inch' ? '52mm' : opts.paperSize === '3inch' ? '74mm' : '98mm')
    : '800px'
  const minH = narrow ? '360px' : '1122px'
  const pad = narrow ? '12px 8px' : '32px 40px'

  const title = kind === 'quotation' ? 'QUOTATION' : kind === 'receipt' ? 'RECEIPT' : 'TAX INVOICE'
  const legal = kind === 'quotation'
    ? 'Computer generated quotation. | This is a valid quotation.'
    : kind === 'receipt'
      ? 'Computer generated receipt. | Thank you for your purchase.'
      : 'Computer generated invoice. No signature required. | This is a valid tax invoice.'

  const logoHtml = s.show_logo && opts.logoUrl
    ? logoImg(opts.logoUrl, 'height:52px;max-width:100px;object-fit:contain', s)
    : ''

  const notesBlock = s.show_notes && s.default_notes?.trim()
    ? `<div style="margin-bottom:12px"><div style="font-size:9px;font-weight:600;color:#9ca3af;text-transform:uppercase;margin-bottom:4px">Notes</div><p style="font-size:11px;color:#374151">${s.default_notes}</p></div>`
    : ''

  const sigBlock = s.show_signature
    ? `<div style="margin-top:12px;text-align:right;font-size:11px;color:#374151">
        <div style="display:inline-block;min-width:160px;border-top:1px solid #9ca3af;padding-top:6px">
          Authorised Signatory for<br/><strong>${vendor}</strong>
        </div>
      </div>`
    : ''

  return `<div class="page" data-offer-page="${pageNum}" data-doc-editable="full" data-doc-page-sheet="true" style="min-height:${minH};max-width:${maxW};width:100%;margin:0 auto;background:#fff;padding:${pad};box-sizing:border-box;display:flex;flex-direction:column;font-family:Arial,sans-serif;font-size:${narrow ? '10px' : '12px'};color:#111">
    <div data-section="header" style="flex-shrink:0;padding-bottom:14px;border-bottom:3px solid ${color};margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px">
        <div style="display:flex;align-items:center;gap:12px">
          ${logoHtml}
          <div>
            <div style="font-size:18px;font-weight:700;color:#111">${vendor}</div>
            ${s.show_gstin && gstin ? `<div style="font-size:10px;color:#6b7280;margin-top:2px">GSTIN: ${gstin}</div>` : ''}
            ${s.show_vendor_address !== false && addr ? `<div style="font-size:10px;color:#6b7280;margin-top:2px;line-height:1.5">${addr}</div>` : ''}
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-size:18px;font-weight:800;color:${color};letter-spacing:1px">${title}</div>
          <div style="font-size:9px;color:#9ca3af;margin-top:4px">Page ${pageNum}</div>
        </div>
      </div>
    </div>
    <div class="body-content" style="flex:1;min-height:480px;padding:8px 0;line-height:1.6">
      <p><br></p>
    </div>
    <div data-section="footer" style="flex-shrink:0;margin-top:auto;padding-top:16px;border-top:1px solid #e5e7eb">
      ${notesBlock}
      ${sigBlock}
      ${(s.show_legal_note ?? true) ? `<div style="text-align:center;font-size:10px;color:#9ca3af;padding-top:10px;border-top:1px solid #f3f4f6;margin-top:12px">${legal}</div>` : ''}
    </div>
  </div>`
}
