import { bigCursorCssValue } from '@/components/landing/landingA11yBigCursor'

export const OPEN_LANDING_A11Y_EVENT = 'kiterp:open-landing-a11y'
export const LANDING_A11Y_CHANGED_EVENT = 'kiterp:landing-a11y-changed'

const STORAGE_KEY = 'kiterp-landing-a11y-v6'

export type WidgetPosition = 'left' | 'right'
export type StepLevel = 0 | 1 | 2 | 3
export type TextAlignLevel = 0 | 1 | 2 | 3 | 4
/** 0 off → 1 Contrast+ → 2 Invert → 3 Dark → 4 Light */
export type ContrastModeLevel = 0 | 1 | 2 | 3 | 4

export type LandingA11yPrefs = {
  screenReader: boolean
  keyboardNavigation: boolean
  pauseAnimations: boolean
  readingGuide: boolean
  contrastModeLevel: ContrastModeLevel
  smartContrast: boolean
  highlightLinks: boolean
  biggerTextLevel: StepLevel
  textSpacingLevel: StepLevel
  hideImages: boolean
  dyslexiaFriendly: boolean
  bigCursorLevel: StepLevel
  tooltips: boolean
  lineHeightLevel: StepLevel
  textAlignLevel: TextAlignLevel
  saturationLevel: StepLevel
  lowSaturationLevel: StepLevel
  monochrome: boolean
  oversizedWidget: boolean
  widgetPosition: WidgetPosition
  fontSizePercent: number
}

export const DEFAULT_LANDING_A11Y: LandingA11yPrefs = {
  screenReader: false,
  keyboardNavigation: false,
  pauseAnimations: false,
  readingGuide: false,
  contrastModeLevel: 0,
  smartContrast: false,
  highlightLinks: false,
  biggerTextLevel: 0,
  textSpacingLevel: 0,
  hideImages: false,
  dyslexiaFriendly: false,
  bigCursorLevel: 0,
  tooltips: false,
  lineHeightLevel: 0,
  textAlignLevel: 0,
  saturationLevel: 0,
  lowSaturationLevel: 0,
  monochrome: false,
  oversizedWidget: false,
  widgetPosition: 'left',
  fontSizePercent: 100,
}

export const BIGGER_TEXT_LEVELS = [100, 112, 125, 140] as const
export const LINE_HEIGHT_MULTIPLIERS = [1, 1.5, 1.75, 2] as const

const TEXT_SPACING_LABELS = ['Text Spacing', 'Light Spacing', 'Moderate Spacing', 'Heavy Spacing'] as const
const LINE_HEIGHT_LABELS = ['Line Height', 'Line Height (1.5x)', 'Line Height (1.75x)', 'Line Height (2x)'] as const
const TEXT_ALIGN_LABELS = ['Text Align', 'Align Left', 'Align Center', 'Align Right', 'Justify Text'] as const
const SATURATION_LABELS = ['Saturation', 'Saturation +', 'Saturation ++', 'Saturation +++'] as const
const LOW_SATURATION_LABELS = ['Low Saturation', 'Low Saturation', 'Low Saturation', 'Low Saturation'] as const
const CONTRAST_MODE_LABELS = [
  'Contrast +',
  'Contrast +',
  'Invert Colors',
  'Dark Contrast',
  'Light Contrast',
] as const

export function labelForContrastMode(level: ContrastModeLevel) {
  return CONTRAST_MODE_LABELS[level]
}

export function contrastModeMonitorVariant(level: ContrastModeLevel): 'plus' | 'invert' | 'dark' | 'light' {
  if (level === 2) return 'invert'
  if (level === 3) return 'dark'
  if (level === 4) return 'light'
  return 'plus'
}

export function labelForTextSpacing(level: StepLevel) {
  return TEXT_SPACING_LABELS[level]
}

export function labelForLineHeight(level: StepLevel) {
  return LINE_HEIGHT_LABELS[level]
}

export function labelForTextAlign(level: TextAlignLevel) {
  return TEXT_ALIGN_LABELS[level]
}

export function labelForSaturation(level: StepLevel) {
  return SATURATION_LABELS[level]
}

export function labelForLowSaturation(level: StepLevel) {
  return LOW_SATURATION_LABELS[level]
}

const COLOR_FILTER_KEYS = ['smartContrast', 'monochrome'] as const satisfies readonly (keyof LandingA11yPrefs)[]

export type ColorFilterKey =
  | (typeof COLOR_FILTER_KEYS)[number]
  | 'saturationLevel'
  | 'lowSaturationLevel'
  | 'contrastModeLevel'

function clampFont(n: number) {
  return Math.min(160, Math.max(80, Math.round(n)))
}

function asStep(n: unknown): StepLevel {
  const v = Number(n)
  if (v === 1 || v === 2 || v === 3) return v
  return 0
}

function asAlign(n: unknown): TextAlignLevel {
  const v = Number(n)
  if (v === 1 || v === 2 || v === 3 || v === 4) return v
  return 0
}

function asContrastMode(n: unknown): ContrastModeLevel {
  const v = Number(n)
  if (v === 1 || v === 2 || v === 3 || v === 4) return v
  return 0
}

function migrateContrastMode(out: Partial<LandingA11yPrefs> & Record<string, unknown>): ContrastModeLevel {
  if (out.contrastModeLevel != null) return asContrastMode(out.contrastModeLevel)
  if (out.invertColors === true) return 2
  if (out.darkContrast === true) return 3
  if (out.lightContrast === true) return 4
  if (out.contrastPlus === true) return 1
  return 0
}

function migrateLegacy(raw: Record<string, unknown>): Partial<LandingA11yPrefs> {
  const out = { ...raw } as Partial<LandingA11yPrefs> & Record<string, unknown>

  if (out.textSpacingLevel == null && raw.textSpacing === true) out.textSpacingLevel = 2
  if (out.lineHeightLevel == null && raw.lineHeight === true) out.lineHeightLevel = 2
  if (out.textAlignLevel == null && raw.textAlign === true) out.textAlignLevel = 1
  if (out.bigCursorLevel == null && raw.bigCursor === true) out.bigCursorLevel = 2
  if (out.lowSaturationLevel == null && raw.lowSaturation === true) out.lowSaturationLevel = 2
  if (out.saturationLevel == null && raw.saturation === true) out.saturationLevel = 2

  if (raw.biggerText === true && out.biggerTextLevel == null) out.biggerTextLevel = 1

  delete out.textSpacing
  delete out.lineHeight
  delete out.textAlign
  delete out.bigCursor
  delete out.lowSaturation
  delete out.saturation
  delete out.biggerText
  delete out.contrastPlus
  delete out.invertColors
  delete out.lightContrast
  delete out.darkContrast

  out.contrastModeLevel = migrateContrastMode(out)

  return out
}

function syncBiggerText(prefs: Partial<LandingA11yPrefs>): Pick<LandingA11yPrefs, 'biggerTextLevel' | 'fontSizePercent'> {
  let level = prefs.biggerTextLevel
  if (level !== 0 && level !== 1 && level !== 2 && level !== 3) {
    const pct = clampFont(Number(prefs.fontSizePercent) || 100)
    level = pct >= 135 ? 3 : pct >= 120 ? 2 : pct >= 108 ? 1 : 0
  }
  return {
    biggerTextLevel: level,
    fontSizePercent: BIGGER_TEXT_LEVELS[level],
  }
}

function normalizePrefs(raw: Partial<LandingA11yPrefs> | null | undefined): LandingA11yPrefs {
  if (!raw) return { ...DEFAULT_LANDING_A11Y }
  const position: WidgetPosition = raw.widgetPosition === 'right' ? 'right' : 'left'
  const bigger = syncBiggerText(raw)

  return {
    screenReader: Boolean(raw.screenReader),
    keyboardNavigation: Boolean(raw.keyboardNavigation),
    pauseAnimations: Boolean(raw.pauseAnimations),
    readingGuide: Boolean(raw.readingGuide),
    contrastModeLevel: asContrastMode(raw.contrastModeLevel),
    smartContrast: Boolean(raw.smartContrast),
    highlightLinks: Boolean(raw.highlightLinks),
    biggerTextLevel: bigger.biggerTextLevel,
    textSpacingLevel: asStep(raw.textSpacingLevel),
    hideImages: Boolean(raw.hideImages),
    dyslexiaFriendly: Boolean(raw.dyslexiaFriendly),
    bigCursorLevel: asStep(raw.bigCursorLevel),
    tooltips: Boolean(raw.tooltips),
    lineHeightLevel: asStep(raw.lineHeightLevel),
    textAlignLevel: asAlign(raw.textAlignLevel),
    saturationLevel: asStep(raw.saturationLevel),
    lowSaturationLevel: asStep(raw.lowSaturationLevel),
    monochrome: Boolean(raw.monochrome),
    oversizedWidget: Boolean(raw.oversizedWidget),
    widgetPosition: position,
    fontSizePercent: bigger.fontSizePercent,
  }
}

export function loadLandingA11yPrefs(): LandingA11yPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_LANDING_A11Y }
  try {
    const v6 = window.localStorage.getItem(STORAGE_KEY)
    if (v6) return normalizePrefs(migrateLegacy(JSON.parse(v6) as Record<string, unknown>))

    const v5 = window.localStorage.getItem('kiterp-landing-a11y-v5')
    if (v5) return normalizePrefs(migrateLegacy(JSON.parse(v5) as Record<string, unknown>))

    const v4 = window.localStorage.getItem('kiterp-landing-a11y-v4')
    if (v4) return normalizePrefs(migrateLegacy(JSON.parse(v4) as Record<string, unknown>))

    const v3 = window.localStorage.getItem('kiterp-landing-a11y-v3')
    if (v3) return normalizePrefs(migrateLegacy(JSON.parse(v3) as Record<string, unknown>))

    return { ...DEFAULT_LANDING_A11Y }
  } catch {
    return { ...DEFAULT_LANDING_A11Y }
  }
}

export function saveLandingA11yPrefs(prefs: LandingA11yPrefs) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizePrefs(prefs)))
  } catch {
    /* ignore */
  }
}

export function resolveLandingA11yColorToken(p: LandingA11yPrefs): string | null {
  if (p.contrastModeLevel === 1) return 'highContrast'
  if (p.contrastModeLevel === 2) return 'invert'
  if (p.contrastModeLevel === 3) return 'darkContrast'
  if (p.contrastModeLevel === 4) return 'lightContrast'
  if (p.smartContrast) return 'smartContrast'
  if (p.monochrome) return 'monochrome'
  if (p.lowSaturationLevel > 0) return 'lowSaturation'
  if (p.saturationLevel > 0) return 'highSaturation'
  return null
}

function syncLandingRootAttributes(p: LandingA11yPrefs) {
  const landing = document.querySelector('.kiterp-landing')
  if (!landing || !(landing instanceof HTMLElement)) return

  landing.setAttribute('data-kiterp-a11y-root', '')
  landing.style.setProperty('--kiterp-a11y-font-scale', String(p.fontSizePercent / 100))
  landing.style.setProperty('--kiterp-a11y-line-height', String(LINE_HEIGHT_MULTIPLIERS[p.lineHeightLevel]))
  const cursorCss = bigCursorCssValue(p.bigCursorLevel)
  if (cursorCss) landing.style.setProperty('--kiterp-a11y-cursor-image', cursorCss)
  else landing.style.removeProperty('--kiterp-a11y-cursor-image')

  const boolMap: [keyof LandingA11yPrefs, string][] = [
    ['pauseAnimations', 'data-a11y-stop-motion'],
    ['highlightLinks', 'data-a11y-highlight-links'],
    ['hideImages', 'data-a11y-hide-images'],
    ['dyslexiaFriendly', 'data-a11y-dyslexia'],
    ['tooltips', 'data-a11y-tooltips'],
    ['keyboardNavigation', 'data-a11y-keyboard-nav'],
    ['screenReader', 'data-a11y-screen-reader'],
  ]

  for (const [prefKey, attr] of boolMap) {
    landing.toggleAttribute(attr, Boolean(p[prefKey]))
  }

  landing.toggleAttribute('data-a11y-bigger-text', p.fontSizePercent > 100)
  landing.toggleAttribute('data-a11y-text-spacing', p.textSpacingLevel > 0)
  landing.setAttribute('data-a11y-text-spacing-level', String(p.textSpacingLevel))

  landing.toggleAttribute('data-a11y-line-height', p.lineHeightLevel > 0)
  landing.setAttribute('data-a11y-line-height-level', String(p.lineHeightLevel))

  landing.toggleAttribute('data-a11y-big-cursor', p.bigCursorLevel > 0)
  landing.setAttribute('data-a11y-big-cursor-level', String(p.bigCursorLevel))

  landing.toggleAttribute('data-a11y-text-align', p.textAlignLevel > 0)
  if (p.textAlignLevel === 1) landing.setAttribute('data-a11y-text-align-mode', 'left')
  else if (p.textAlignLevel === 2) landing.setAttribute('data-a11y-text-align-mode', 'center')
  else if (p.textAlignLevel === 3) landing.setAttribute('data-a11y-text-align-mode', 'right')
  else if (p.textAlignLevel === 4) landing.setAttribute('data-a11y-text-align-mode', 'justify')
  else landing.removeAttribute('data-a11y-text-align-mode')

  landing.setAttribute('data-a11y-high-saturation-level', String(p.saturationLevel))
  landing.setAttribute('data-a11y-low-saturation-level', String(p.lowSaturationLevel))

  const color = resolveLandingA11yColorToken(p)
  if (color) landing.setAttribute('data-a11y-color', color)
  else landing.removeAttribute('data-a11y-color')
}

export function applyLandingA11yPrefs(prefs: LandingA11yPrefs) {
  if (typeof document === 'undefined') return
  const p = normalizePrefs(prefs)
  const root = document.documentElement

  root.style.setProperty('--kiterp-a11y-font-scale', String(p.fontSizePercent / 100))
  root.style.setProperty('--kiterp-a11y-line-height', String(LINE_HEIGHT_MULTIPLIERS[p.lineHeightLevel]))
  const cursorCss = bigCursorCssValue(p.bigCursorLevel)
  if (cursorCss) root.style.setProperty('--kiterp-a11y-cursor-image', cursorCss)
  else root.style.removeProperty('--kiterp-a11y-cursor-image')

  root.toggleAttribute('data-kiterp-a11y-bigger-text', p.fontSizePercent > 100)
  root.toggleAttribute('data-kiterp-a11y-screen-reader', p.screenReader)
  root.toggleAttribute('data-kiterp-a11y-keyboard-nav', p.keyboardNavigation)
  root.toggleAttribute('data-kiterp-a11y-stop-motion', p.pauseAnimations)
  root.toggleAttribute('data-kiterp-a11y-reading-guide', p.readingGuide)
  root.toggleAttribute('data-kiterp-a11y-highlight-links', p.highlightLinks)
  root.toggleAttribute('data-kiterp-a11y-text-spacing', p.textSpacingLevel > 0)
  root.setAttribute('data-kiterp-a11y-text-spacing-level', String(p.textSpacingLevel))
  root.toggleAttribute('data-kiterp-a11y-dyslexia', p.dyslexiaFriendly)
  root.toggleAttribute('data-kiterp-a11y-line-height', p.lineHeightLevel > 0)
  root.setAttribute('data-kiterp-a11y-line-height-level', String(p.lineHeightLevel))
  root.toggleAttribute('data-kiterp-a11y-hide-images', p.hideImages)
  root.toggleAttribute('data-kiterp-a11y-big-cursor', p.bigCursorLevel > 0)
  root.setAttribute('data-kiterp-a11y-big-cursor-level', String(p.bigCursorLevel))
  root.toggleAttribute('data-kiterp-a11y-tooltips', p.tooltips)
  root.toggleAttribute('data-kiterp-a11y-text-align', p.textAlignLevel > 0)
  root.setAttribute('data-kiterp-a11y-high-saturation-level', String(p.saturationLevel))
  root.setAttribute('data-kiterp-a11y-low-saturation-level', String(p.lowSaturationLevel))
  root.toggleAttribute('data-kiterp-a11y-oversized-widget', p.oversizedWidget)
  root.setAttribute('data-kiterp-a11y-widget-position', p.widgetPosition)

  if (p.textAlignLevel === 1) root.setAttribute('data-kiterp-a11y-text-align-mode', 'left')
  else if (p.textAlignLevel === 2) root.setAttribute('data-kiterp-a11y-text-align-mode', 'center')
  else if (p.textAlignLevel === 3) root.setAttribute('data-kiterp-a11y-text-align-mode', 'right')
  else if (p.textAlignLevel === 4) root.setAttribute('data-kiterp-a11y-text-align-mode', 'justify')
  else root.removeAttribute('data-kiterp-a11y-text-align-mode')

  const color = resolveLandingA11yColorToken(p)
  if (color) root.setAttribute('data-kiterp-a11y-color', color)
  else root.removeAttribute('data-kiterp-a11y-color')

  syncLandingRootAttributes(p)
  window.dispatchEvent(new Event(LANDING_A11Y_CHANGED_EVENT))
}

export function isColorFilterBoolKey(key: keyof LandingA11yPrefs): key is (typeof COLOR_FILTER_KEYS)[number] {
  return (COLOR_FILTER_KEYS as readonly string[]).includes(key)
}

export function clearOtherColorFilters(prefs: LandingA11yPrefs, active: ColorFilterKey): LandingA11yPrefs {
  const next = { ...prefs }
  for (const key of COLOR_FILTER_KEYS) {
    if (key !== active) next[key] = false
  }
  if (active !== 'saturationLevel') next.saturationLevel = 0
  if (active !== 'lowSaturationLevel') next.lowSaturationLevel = 0
  if (active !== 'contrastModeLevel') next.contrastModeLevel = 0
  return next
}

function cycleStep(current: StepLevel, max: StepLevel = 3): StepLevel {
  return ((current + 1) % (max + 1)) as StepLevel
}

function cycleAlign(current: TextAlignLevel): TextAlignLevel {
  return ((current + 1) % 5) as TextAlignLevel
}

export function cycleBiggerTextLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  const nextLevel = cycleStep(prefs.biggerTextLevel)
  return { ...prefs, biggerTextLevel: nextLevel, fontSizePercent: BIGGER_TEXT_LEVELS[nextLevel] }
}

export function cycleTextSpacingLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  return { ...prefs, textSpacingLevel: cycleStep(prefs.textSpacingLevel) }
}

export function cycleLineHeightLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  return { ...prefs, lineHeightLevel: cycleStep(prefs.lineHeightLevel) }
}

export function cycleTextAlignLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  return { ...prefs, textAlignLevel: cycleAlign(prefs.textAlignLevel) }
}

export function cycleBigCursorLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  return { ...prefs, bigCursorLevel: cycleStep(prefs.bigCursorLevel) }
}

export function cycleSaturationLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  const nextLevel = cycleStep(prefs.saturationLevel)
  if (nextLevel > 0) return clearOtherColorFilters({ ...prefs, saturationLevel: nextLevel }, 'saturationLevel')
  return { ...prefs, saturationLevel: 0 }
}

export function cycleLowSaturationLevel(prefs: LandingA11yPrefs): LandingA11yPrefs {
  const nextLevel = cycleStep(prefs.lowSaturationLevel)
  if (nextLevel > 0) return clearOtherColorFilters({ ...prefs, lowSaturationLevel: nextLevel }, 'lowSaturationLevel')
  return { ...prefs, lowSaturationLevel: 0 }
}

function cycleContrastModeLevel(current: ContrastModeLevel): ContrastModeLevel {
  return ((current + 1) % 5) as ContrastModeLevel
}

export function cycleContrastMode(prefs: LandingA11yPrefs): LandingA11yPrefs {
  const nextLevel = cycleContrastModeLevel(prefs.contrastModeLevel)
  if (nextLevel === 0) return { ...prefs, contrastModeLevel: 0 }
  return clearOtherColorFilters({ ...prefs, contrastModeLevel: nextLevel }, 'contrastModeLevel')
}

export function toggleColorFilter(prefs: LandingA11yPrefs, key: (typeof COLOR_FILTER_KEYS)[number]): LandingA11yPrefs {
  const turningOn = !prefs[key]
  let next = { ...prefs, [key]: turningOn } as LandingA11yPrefs
  if (turningOn) next = clearOtherColorFilters(next, key)
  else next[key] = false
  return next
}

export function openLandingAccessibility() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(OPEN_LANDING_A11Y_EVENT))
}