const YEAR_TOKEN_RE = /\{\{\s*year\s*\}\}|\{\s*year\s*\}/gi
const YEAR_RE = /\b(?:19|20)\d{2}\b/g
const YEAR_RANGE_RE = /\b((?:19|20)\d{2})(\s*(?:to|-|–|—)\s*)((?:19|20)\d{2})\b/gi

export function currentFooterYear(now = new Date()): number {
  return now.getFullYear()
}

/** Keep saved footer copyright current without rewriting each customer site. */
export function applyCurrentYearToCopyright(text: string, year: string | number = currentFooterYear()): string {
  const yearText = String(year)
  let out = text.replace(YEAR_TOKEN_RE, yearText)
  const rangeStarts = new Set<string>()

  out = out.replace(YEAR_RANGE_RE, (_match, start: string, sep: string) => {
    rangeStarts.add(start)
    return `${start}${sep}${yearText}`
  })

  return out.replace(YEAR_RE, (match) => (rangeStarts.has(match) && match !== yearText ? match : yearText))
}

export function resolveFooterCopyright(
  text: string | null | undefined,
  fallbackBrand: string,
  now = new Date(),
): string {
  const year = String(currentFooterYear(now))
  const brand = fallbackBrand.trim() || 'Store'
  const source = (text || '').trim() || `© ${year} ${brand}. All rights reserved.`
  return applyCurrentYearToCopyright(source, year)
}
