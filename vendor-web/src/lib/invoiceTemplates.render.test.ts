import { describe, expect, it } from 'vitest'
import {
  INVOICE_TEMPLATE_IDS,
  DEFAULT_INVOICE_SETTINGS,
  generateInvoiceHtml,
  invoiceDocumentHtmlForExport,
  invoiceExportHtmlHasEmbeddedMedia,
  type InvData,
  type InvoiceSettings,
} from '@/lib/invoiceTemplates'
import { injectInvoicePageSheetNormalizeCss } from '@/lib/documentPreview'

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

function sampleInvoice(): InvData {
  return {
    invoice_number: 'INV/2025-26/001',
    created_at: '2026-12-10T10:00:00',
    due_date: '2027-01-08',
    financial_year: '2026-27',
    vendor_name: 'Ravi Trading',
    vendor_gstin: '36AAAAA0000A1Z5',
    vendor_address: { city: 'Hyderabad', state: 'Telangana', postal_code: '500081', country: 'India' },
    customer_name: 'Surya',
    customer_phone: '+91 9638527410',
    customer_gstin: '07AAAAA0000A1Z5',
    billing_address: { city: 'Hyderabad', state: 'Telangana' },
    shipping_address: { city: 'Hyderabad', state: 'Telangana', postal_code: '500050' },
    place_of_supply: 'Telangana',
    is_inter_state: false,
    items: [
      { name: 'Jalebi', qty: 1, rate: 300, cgst_amt: 27, sgst_amt: 27, total_tax: 54, total: 354 },
    ],
    subtotal: 300,
    total_tax: 54,
    total: 354,
    amount_paid: 0,
    balance_due: 354,
    notes: 'Thank you for your business.',
  } as InvData
}

function fullDisplaySettings(template: string): InvoiceSettings {
  return {
    ...DEFAULT_INVOICE_SETTINGS,
    template: template as InvoiceSettings['template'],
    show_logo: true,
    show_signature: true,
    show_qr_code: true,
    show_notes: true,
    show_terms: true,
    show_legal_note: true,
    show_shipping_address: true,
    show_place_of_supply: true,
    show_bank_details: true,
    show_amount_in_words: true,
    logo_url: 'data:image/png;base64,iVBORw0KGgo=',
    signature_url: 'data:image/png;base64,iVBORw0KGgo=',
    qr_code_url: 'data:image/png;base64,iVBORw0KGgo=',
    bank_name: 'HDFC',
    account_number: '1234567890',
    ifsc_code: 'HDFC0001234',
    default_terms: 'Payment due within 30 days.',
  }
}

describe('invoice templates render complete documents', () => {
  it.each(INVOICE_TEMPLATE_IDS.map((id) => [id, id] as const))(
    'template %s includes legal footer, sections, and embedded media markers',
    (templateId) => {
      const html = generateInvoiceHtml(sampleInvoice(), fullDisplaySettings(templateId), '')
      expect(html).toContain('class="page"')
      expect(html).toContain('inv-doc-legal-footer')
      expect(html).toContain('<!--INV:legal:')
      expect(html).toContain('inv-doc-qr')
      expect(html).toContain('inv-doc-signature')
      expect(html).toContain('inv-doc-signature-block')
      expect(html).toContain('inv-doc-signatory-name')
      expect(html).toContain('Ravi Trading')
      expect(html).toContain('inv-doc-signatory-name')
      expect(html).toContain('Ravi Trading')
      expect(html).toContain('data-kiterp-sheet-normalize')
      const doc = parse(html)
      expect(doc.querySelector('.inv-doc-legal-footer')).not.toBeNull()
      expect(invoiceExportHtmlHasEmbeddedMedia(html)).toBe(true)
    },
  )

  it('export CSS keeps sheet normalization and visible overflow', () => {
    const raw = generateInvoiceHtml(sampleInvoice(), fullDisplaySettings('banner'), '')
    const exported = invoiceDocumentHtmlForExport(raw, 'A4')
    expect(exported).toContain('data-kiterp-export-fit')
    expect(exported).toContain('overflow:visible!important')
    expect(exported).toContain('data-kiterp-sheet-normalize')
  })

  it('sheet normalize is idempotent', () => {
    const raw = generateInvoiceHtml(sampleInvoice(), fullDisplaySettings('colorblock'), '')
    const once = injectInvoicePageSheetNormalizeCss(raw, 'A4')
    const twice = injectInvoicePageSheetNormalizeCss(once, 'A4')
    expect((once.match(/data-kiterp-sheet-normalize/g) || []).length).toBe(1)
    expect(twice).toBe(once)
  })
})