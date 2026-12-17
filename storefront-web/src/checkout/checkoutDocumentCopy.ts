/** Customer-facing nouns for a product order vs a service booking. */

export type CheckoutDocumentKind = 'order' | 'booking' | 'subscription'

export function checkoutDocumentKind(
  kind: string | null | undefined,
): CheckoutDocumentKind {
  if (kind === 'booking' || kind === 'subscription') return kind
  return 'order'
}

type LineLike = {
  item_type?: unknown
  service_id?: unknown
  product_id?: unknown
  booking_id?: unknown
  booking_number?: unknown
}

/** True when the placed document is a service booking, not a product order. */
export function isBookingDocument(doc: {
  source?: string | null
  items?: LineLike[] | null
} | null | undefined): boolean {
  if (!doc) return false
  if (doc.source === 'booking') return true
  const items = doc.items ?? []
  if (!items.length) return false
  return items.every((item) => {
    if (item.item_type === 'service') return true
    if (item.booking_id || item.booking_number) return true
    return Boolean(item.service_id && !item.product_id)
  })
}

export function summaryTitle(kind: CheckoutDocumentKind): string {
  if (kind === 'booking') return 'Booking summary'
  if (kind === 'subscription') return 'Subscription summary'
  return 'Order summary'
}

export function summaryToggleLabel(kind: CheckoutDocumentKind, open: boolean): string {
  const noun = kind === 'booking' ? 'booking summary' : kind === 'subscription' ? 'subscription summary' : 'order summary'
  return `${open ? 'Hide' : 'Show'} ${noun}`
}

export function payLaterCopy(kind: CheckoutDocumentKind): string {
  if (kind === 'booking') {
    return 'Confirm your booking now and pay later. No payment is required now. The clinic will review and confirm your booking before the visit.'
  }
  if (kind === 'subscription') {
    return 'Start your subscription now and pay later. No payment is required at checkout. The store will review and confirm it before it begins.'
  }
  return 'Place your order now and pay later. No payment is required at checkout. The store will review and confirm your order before it is fulfilled.'
}

export function notesLabel(kind: CheckoutDocumentKind): string {
  if (kind === 'booking') return 'Booking notes (optional)'
  if (kind === 'subscription') return 'Subscription notes (optional)'
  return 'Order notes (optional)'
}

export function agreementCopy(kind: CheckoutDocumentKind): string {
  if (kind === 'booking') return 'By confirming this booking you agree to our terms and privacy policy.'
  if (kind === 'subscription') return 'By starting this subscription you agree to our terms and privacy policy.'
  return 'By placing this order you agree to our terms and privacy policy.'
}

export function placingLabel(kind: CheckoutDocumentKind): string {
  if (kind === 'booking') return 'Confirming booking…'
  if (kind === 'subscription') return 'Starting subscription…'
  return 'Placing order…'
}
