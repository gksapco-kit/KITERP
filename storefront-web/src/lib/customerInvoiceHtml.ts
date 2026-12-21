/** Professional print HTML for the invoice a customer downloads after checkout. */

export type CustomerInvoiceVendor = {
  display_name?: string
  business_name?: string
  logo_url?: string
  primary_phone?: string
  support_phone?: string
  primary_email?: string
  street_address?: string
  city?: string
  state?: string
  postal_code?: string
  country?: string
  gstin?: string
}

export type CustomerInvoiceOrder = {
  order_number: string
  created_at: string
  booking_number?: string
  isBooking?: boolean
  payment_method?: string
  payment_status?: string
  shipping_address?: Record<string, string>
}

const SKIP_ADDRESS = new Set(['', 'n/a', 'na', 'null', 'undefined', '-', '.', '000000', '00000'])

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function money(value: unknown): string {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function cleanPart(value: unknown): string {
  const text = String(value ?? '').trim()
  if (!text || SKIP_ADDRESS.has(text.toLowerCase())) return ''
  return text
}

function formatAddress(addr: unknown): string {
  if (!addr || typeof addr !== 'object') return ''
  const record = addr as Record<string, unknown>
  const preferred = [
    record.street_address || record.line1 || record.address || record.street,
    record.line2,
    record.landmark,
    record.city,
    record.state || record.region,
    record.postal_code || record.pincode || record.zip,
    record.country,
  ]
  const parts = preferred.map(cleanPart).filter(Boolean)
  if (parts.length) return parts.join(', ')
  return Object.values(record).map(cleanPart).filter(Boolean).join(', ')
}

function vendorAddress(invoice: Record<string, unknown>, vendor?: CustomerInvoiceVendor | null): string {
  const fromInvoice = formatAddress(invoice.vendor_address)
  if (fromInvoice) return fromInvoice
  if (!vendor) return ''
  return [vendor.street_address, vendor.city, vendor.state, vendor.postal_code, vendor.country]
    .map(cleanPart)
    .filter(Boolean)
    .join(', ')
}

function absoluteUrl(url: string): string {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/i.test(url)) return url
  try {
    return new URL(url, window.location.origin).href
  } catch {
    return url
  }
}

function formatDate(value: unknown): string {
  if (!value) return ''
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function twoDigits(n: number): string {
  if (n < 20) return ONES[n]
  const ten = TENS[Math.floor(n / 10)]
  const one = ONES[n % 10]
  return one ? `${ten} ${one}` : ten
}

function threeDigits(n: number): string {
  const hundred = Math.floor(n / 100)
  const rest = n % 100
  if (hundred && rest) return `${ONES[hundred]} Hundred ${twoDigits(rest)}`
  if (hundred) return `${ONES[hundred]} Hundred`
  return twoDigits(rest)
}

function amountInWords(amount: number): string {
  const rupees = Math.floor(Math.abs(amount))
  const paise = Math.round((Math.abs(amount) - rupees) * 100)
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only'
  const crore = Math.floor(rupees / 10000000)
  const lakh = Math.floor((rupees % 10000000) / 100000)
  const thousand = Math.floor((rupees % 100000) / 1000)
  const rest = rupees % 1000
  const parts: string[] = []
  if (crore) parts.push(`${threeDigits(crore)} Crore`)
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`)
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`)
  if (rest) parts.push(threeDigits(rest))
  let words = `${parts.join(' ')} Rupee${rupees === 1 ? '' : 's'}`
  if (paise) words += ` and ${twoDigits(paise)} Paise`
  return `${words} Only`
}

function itemTax(item: Record<string, unknown>): number {
  return Number(item.cgst_amount || 0) + Number(item.sgst_amount || 0) + Number(item.igst_amount || 0)
}

export function buildCustomerInvoiceHtml(
  invoice: Record<string, unknown>,
  order: CustomerInvoiceOrder,
  vendor?: CustomerInvoiceVendor | null,
  logoUrl?: string,
): string {
  const booking = Boolean(order.isBooking || order.booking_number || invoice.booking_number)
  const bookingRef = String(order.booking_number || invoice.booking_number || '').trim()
  const orderRef = String(invoice.order_number || order.order_number || '').trim()
  const refLabel = booking ? 'Booking No.' : 'Order No.'
  const refValue = booking ? (bookingRef || orderRef) : orderRef
  const business = String(invoice.vendor_name || vendor?.display_name || vendor?.business_name || '').trim()
  const gstin = String(invoice.vendor_gstin || vendor?.gstin || '').trim()
  const pan = String(invoice.vendor_pan || '').trim()
  const phone = String(vendor?.support_phone || vendor?.primary_phone || '').trim()
  const email = String(vendor?.primary_email || '').trim()
  const fromAddress = vendorAddress(invoice, vendor)
  const billAddress = formatAddress(invoice.billing_address) || formatAddress(order.shipping_address)
  const customerPhone = cleanPart(invoice.customer_phone) || cleanPart(order.shipping_address?.phone)
  const customerEmail = cleanPart(invoice.customer_email) || cleanPart(order.shipping_address?.email)
  const customerGstin = cleanPart(invoice.customer_gstin)
  const invoiceDate = formatDate(invoice.invoice_date || invoice.created_at || order.created_at)
  const status = String(invoice.status || 'issued').toUpperCase()
  const paid = Number(invoice.balance_due || 0) <= 0
  const items = (invoice.items as Array<Record<string, unknown>>) || []
  const logo = absoluteUrl(logoUrl || '')
  const payment = String(order.payment_method || '').replace(/_/g, ' ')
  const showTaxBreakup = Number(invoice.cgst_amount || 0) > 0 || Number(invoice.sgst_amount || 0) > 0 || Number(invoice.igst_amount || 0) > 0

  const rows = items.map((item, index) => {
    const qty = item.qty ?? item.quantity ?? 1
    const rate = item.rate ?? item.price ?? 0
    const amount = item.total_amount ?? item.total ?? Number(qty) * Number(rate)
    return `<tr>
      <td>${index + 1}</td>
      <td>
        <div class="item-name">${esc(item.name || item.description || 'Item')}</div>
        ${item.hsn_sac || item.hsn ? `<div class="item-sub">HSN/SAC ${esc(item.hsn_sac || item.hsn)}</div>` : ''}
      </td>
      <td class="num">${esc(qty)}</td>
      <td class="num">${money(rate)}</td>
      <td class="num">${money(itemTax(item))}</td>
      <td class="num">${money(amount)}</td>
    </tr>`
  }).join('')

  const totalRows = [
    Number(invoice.subtotal || 0) > 0 ? `<div><span>Subtotal</span><strong>${money(invoice.subtotal)}</strong></div>` : '',
    Number(invoice.discount_amount || 0) > 0 ? `<div><span>Discount</span><strong>− ${money(invoice.discount_amount)}</strong></div>` : '',
    Number(invoice.cgst_amount || 0) > 0 ? `<div><span>CGST</span><strong>${money(invoice.cgst_amount)}</strong></div>` : '',
    Number(invoice.sgst_amount || 0) > 0 ? `<div><span>SGST</span><strong>${money(invoice.sgst_amount)}</strong></div>` : '',
    Number(invoice.igst_amount || 0) > 0 ? `<div><span>IGST</span><strong>${money(invoice.igst_amount)}</strong></div>` : '',
    !showTaxBreakup && Number(invoice.total_tax || 0) > 0 ? `<div><span>Tax</span><strong>${money(invoice.total_tax)}</strong></div>` : '',
    `<div class="grand"><span>Total</span><strong>${money(invoice.total)}</strong></div>`,
    `<div><span>Amount paid</span><strong>${money(invoice.amount_paid)}</strong></div>`,
    Number(invoice.balance_due || 0) > 0 ? `<div class="due"><span>Balance due</span><strong>${money(invoice.balance_due)}</strong></div>` : '',
  ].filter(Boolean).join('')

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(invoice.invoice_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #eef2f4; color: #1f2933; font-family: "Segoe UI", Arial, sans-serif; font-size: 13px; }
    .sheet { width: 800px; margin: 24px auto; background: #fff; box-shadow: 0 8px 28px rgba(15, 23, 42, .08); }
    .top { display: flex; justify-content: space-between; gap: 24px; padding: 28px 32px 22px; border-bottom: 4px solid #1f4e5f; }
    .brand { display: flex; gap: 14px; align-items: center; min-width: 0; }
    .brand img { max-height: 58px; max-width: 160px; object-fit: contain; }
    .brand h2 { margin: 0; font-size: 20px; color: #1f4e5f; }
    .brand p { margin: 3px 0 0; color: #52606d; font-size: 12px; line-height: 1.45; }
    .doc { text-align: right; }
    .doc h1 { margin: 0; font-size: 26px; letter-spacing: .08em; color: #1f4e5f; }
    .status { display: inline-block; margin-top: 8px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: .04em; background: ${paid ? '#e5f6ee' : '#fff4e5'}; color: ${paid ? '#0f7a45' : '#9a5b00'}; }
    .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; padding: 16px 32px; background: #f7fafb; border-bottom: 1px solid #e4ebef; }
    .meta span { display: block; color: #7b8794; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; }
    .meta strong { display: block; margin-top: 3px; font-size: 13px; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 22px 32px 8px; }
    .card { border: 1px solid #e4ebef; border-radius: 8px; padding: 14px 16px; min-height: 118px; }
    .card h3 { margin: 0 0 8px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #1f4e5f; }
    .card strong { font-size: 14px; }
    .card p { margin: 4px 0 0; color: #52606d; line-height: 1.45; }
    table { width: calc(100% - 64px); margin: 18px 32px 0; border-collapse: collapse; }
    th { background: #1f4e5f; color: #fff; text-align: left; padding: 10px 12px; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; }
    td { padding: 11px 12px; border-bottom: 1px solid #e4ebef; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .item-name { font-weight: 600; }
    .item-sub { margin-top: 3px; color: #7b8794; font-size: 11px; }
    .bottom { display: grid; grid-template-columns: 1.2fr .8fr; gap: 18px; padding: 18px 32px 8px; }
    .words, .pay { border: 1px solid #e4ebef; border-radius: 8px; padding: 14px 16px; }
    .words h3, .pay h3, .totals h3 { margin: 0 0 8px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #1f4e5f; }
    .words p, .pay p { margin: 0; line-height: 1.5; }
    .totals { border: 1px solid #e4ebef; border-radius: 8px; padding: 14px 16px; }
    .totals div { display: flex; justify-content: space-between; gap: 16px; padding: 5px 0; color: #52606d; }
    .totals .grand { margin-top: 6px; padding-top: 10px; border-top: 2px solid #1f4e5f; color: #1f2933; font-size: 16px; }
    .totals .due { color: #b42318; font-weight: 700; }
    .foot { margin: 18px 32px 0; padding: 14px 0 24px; border-top: 1px solid #e4ebef; color: #7b8794; font-size: 11px; line-height: 1.5; }
    @media print {
      body { background: #fff; }
      .sheet { width: auto; margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        ${logo ? `<img src="${esc(logo)}" alt="" />` : ''}
        <div>
          <h2>${esc(business)}</h2>
          ${fromAddress ? `<p>${esc(fromAddress)}</p>` : ''}
          ${phone || email ? `<p>${[phone, email].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
          ${gstin ? `<p>GSTIN: ${esc(gstin)}${pan ? ` · PAN: ${esc(pan)}` : ''}</p>` : pan ? `<p>PAN: ${esc(pan)}</p>` : ''}
        </div>
      </div>
      <div class="doc">
        <h1>TAX INVOICE</h1>
        <div class="status">${esc(status)}</div>
      </div>
    </div>
    <div class="meta">
      <div><span>Invoice No.</span><strong>${esc(invoice.invoice_number)}</strong></div>
      <div><span>Invoice Date</span><strong>${esc(invoiceDate)}</strong></div>
      <div><span>${esc(refLabel)}</span><strong>${esc(refValue)}</strong></div>
      <div><span>Financial Year</span><strong>${esc(invoice.financial_year || '—')}</strong></div>
    </div>
    <div class="parties">
      <div class="card">
        <h3>Billed by</h3>
        <strong>${esc(business)}</strong>
        ${fromAddress ? `<p>${esc(fromAddress)}</p>` : ''}
        ${invoice.place_of_supply ? `<p>Place of supply: ${esc(invoice.place_of_supply)}</p>` : ''}
      </div>
      <div class="card">
        <h3>Billed to</h3>
        <strong>${esc(invoice.customer_name || 'Customer')}</strong>
        ${billAddress ? `<p>${esc(billAddress)}</p>` : ''}
        ${customerPhone ? `<p>${esc(customerPhone)}</p>` : ''}
        ${customerEmail ? `<p>${esc(customerEmail)}</p>` : ''}
        ${customerGstin ? `<p>GSTIN: ${esc(customerGstin)}</p>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Tax</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="bottom">
      <div>
        <div class="words">
          <h3>Amount in words</h3>
          <p>${esc(amountInWords(Number(invoice.total || 0)))}</p>
        </div>
        <div class="pay" style="margin-top:12px">
          <h3>Payment</h3>
          <p>${payment ? esc(payment) : '—'}${order.payment_status ? ` · ${esc(String(order.payment_status).replace(/_/g, ' '))}` : ''}</p>
          <p style="margin-top:6px;color:${paid ? '#0f7a45' : '#b42318'};font-weight:700">${paid ? 'Paid in full' : `Balance due ${money(invoice.balance_due)}`}</p>
        </div>
      </div>
      <div class="totals">
        <h3>Summary</h3>
        ${totalRows}
      </div>
    </div>
    <div class="foot">
      This is a computer-generated tax invoice and does not require a signature.
      ${invoice.notes ? `<br />${esc(invoice.notes)}` : ''}
    </div>
  </div>
</body>
</html>`
}

export function printCustomerInvoice(html: string): void {
  const popup = window.open('', '_blank')
  if (!popup) return
  popup.document.write(html)
  popup.document.close()
  setTimeout(() => {
    popup.focus()
    popup.print()
  }, 400)
}
