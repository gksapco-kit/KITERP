type CursorLevel = 0 | 1 | 2 | 3

/** Windows caps custom cursors at 32×32px — larger assets are ignored. */
const BIG_CURSOR_SVGS: Record<1 | 2 | 3, string> = {
  1: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="#1a1a1a" stroke="#ffffff" stroke-width="1.25" d="M6 4v17l4.5-3.5 2 5.5 3-1-2-5.5h7.5z"/></svg>`,
  2: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="#111" stroke="#fff" stroke-width="1.6" d="M5 3v20l5.5-4 2.5 7 4-1.2-2.6-6.8h9z"/></svg>`,
  3: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="#000" stroke="#fff" stroke-width="2" d="M4 2v22l6.5-5 3 8.5 4.5-1.5-3-7.5h11z"/></svg>`,
}

const HOTSPOT: Record<1 | 2 | 3, string> = {
  1: '6 4',
  2: '5 3',
  3: '4 2',
}

function svgDataUrl(svg: string) {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Full CSS `cursor` value for the landing page, or null when off. */
export function bigCursorCssValue(level: CursorLevel): string | null {
  if (level === 0) return null
  const svg = BIG_CURSOR_SVGS[level]
  const hot = HOTSPOT[level]
  return `url("${svgDataUrl(svg)}") ${hot}, auto`
}