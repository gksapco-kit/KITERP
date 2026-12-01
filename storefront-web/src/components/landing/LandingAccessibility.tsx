import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { A11yContrastMonitorIcon, type ContrastMonitorVariant } from '@/components/landing/A11yContrastMonitorIcon'
import { AccessibilityBadgeIcon } from '@/components/landing/AccessibilityBadgeIcon'
import {
  AlignLeft,
  AlignVerticalSpaceAround,
  BookOpen,
  Check,
  ChevronDown,
  Contrast,
  Droplets,
  ImageOff,
  Keyboard,
  Link2,
  MessageCircle,
  MousePointer2,
  MoveHorizontal,
  PauseCircle,
  RotateCcw,
  Settings2,
  Type,
  Volume2,
  X,
} from 'lucide-react'
import {
  applyLandingA11yPrefs,
  cycleBigCursorLevel,
  contrastModeMonitorVariant,
  cycleBiggerTextLevel,
  cycleContrastMode,
  cycleLineHeightLevel,
  cycleLowSaturationLevel,
  cycleSaturationLevel,
  cycleTextAlignLevel,
  cycleTextSpacingLevel,
  DEFAULT_LANDING_A11Y,
  labelForContrastMode,
  labelForLineHeight,
  labelForLowSaturation,
  labelForSaturation,
  labelForTextAlign,
  labelForTextSpacing,
  loadLandingA11yPrefs,
  OPEN_LANDING_A11Y_EVENT,
  saveLandingA11yPrefs,
  toggleColorFilter,
  type LandingA11yPrefs,
  type WidgetPosition,
} from '@/components/landing/landingA11y'

type BoolColorKey = 'smartContrast' | 'monochrome'

type BoolKey =
  | 'screenReader'
  | 'keyboardNavigation'
  | 'pauseAnimations'
  | 'readingGuide'
  | 'highlightLinks'
  | 'hideImages'
  | 'dyslexiaFriendly'
  | 'tooltips'
  | BoolColorKey

type TileDef =
  | {
      id: string
      kind: 'bool'
      key: BoolKey
      label: string
      icon: ComponentType<{ className?: string }>
      monitorVariant?: ContrastMonitorVariant
    }
  | { id: string; kind: 'biggerText'; label: string; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'textSpacing'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'lineHeight'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'textAlign'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'bigCursor'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'saturation'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'lowSaturation'; icon: ComponentType<{ className?: string }> }
  | { id: string; kind: 'legibleFonts'; label: string }
  | { id: string; kind: 'contrastMode' }

const FEATURE_TILES: TileDef[] = [
  { id: 'screenReader', kind: 'bool', key: 'screenReader', label: 'Screen Reader', icon: Volume2 },
  { id: 'keyboardNavigation', kind: 'bool', key: 'keyboardNavigation', label: 'Keyboard Navigation', icon: Keyboard },
  { id: 'pauseAnimations', kind: 'bool', key: 'pauseAnimations', label: 'Pause Animations', icon: PauseCircle },
  { id: 'readingGuide', kind: 'bool', key: 'readingGuide', label: 'Reading Guide', icon: BookOpen },
  { id: 'contrastMode', kind: 'contrastMode' },
  { id: 'highlightLinks', kind: 'bool', key: 'highlightLinks', label: 'Highlight Links', icon: Link2 },
  { id: 'biggerText', kind: 'biggerText', label: 'Bigger Text', icon: Type },
  { id: 'textSpacing', kind: 'textSpacing', icon: MoveHorizontal },
  { id: 'hideImages', kind: 'bool', key: 'hideImages', label: 'Hide Images', icon: ImageOff },
  { id: 'legibleFonts', kind: 'legibleFonts', label: 'Legible Fonts' },
  { id: 'bigCursor', kind: 'bigCursor', icon: MousePointer2 },
  { id: 'tooltips', kind: 'bool', key: 'tooltips', label: 'Tooltips', icon: MessageCircle },
  { id: 'lineHeight', kind: 'lineHeight', icon: AlignVerticalSpaceAround },
  { id: 'textAlign', kind: 'textAlign', icon: AlignLeft },
  { id: 'saturation', kind: 'saturation', icon: Droplets },
  { id: 'monochrome', kind: 'bool', key: 'monochrome', label: 'Monochrome', icon: Contrast, monitorVariant: 'monochrome' },
  { id: 'lowSaturation', kind: 'lowSaturation', icon: Droplets },
  { id: 'smartContrast', kind: 'bool', key: 'smartContrast', label: 'Smart Contrast', icon: Contrast, monitorVariant: 'smart' },
]

function tileMeta(tile: TileDef, prefs: LandingA11yPrefs): { label: string; level: number; maxSteps: number; active: boolean } {
  switch (tile.kind) {
    case 'biggerText':
      return {
        label: 'Bigger Text',
        level: prefs.biggerTextLevel,
        maxSteps: 3,
        active: prefs.biggerTextLevel > 0,
      }
    case 'textSpacing':
      return {
        label: labelForTextSpacing(prefs.textSpacingLevel),
        level: prefs.textSpacingLevel,
        maxSteps: 3,
        active: prefs.textSpacingLevel > 0,
      }
    case 'lineHeight':
      return {
        label: labelForLineHeight(prefs.lineHeightLevel),
        level: prefs.lineHeightLevel,
        maxSteps: 3,
        active: prefs.lineHeightLevel > 0,
      }
    case 'textAlign':
      return {
        label: labelForTextAlign(prefs.textAlignLevel),
        level: prefs.textAlignLevel,
        maxSteps: 4,
        active: prefs.textAlignLevel > 0,
      }
    case 'bigCursor':
      return {
        label: 'Big Cursor',
        level: prefs.bigCursorLevel,
        maxSteps: 3,
        active: prefs.bigCursorLevel > 0,
      }
    case 'saturation':
      return {
        label: labelForSaturation(prefs.saturationLevel),
        level: prefs.saturationLevel,
        maxSteps: 3,
        active: prefs.saturationLevel > 0,
      }
    case 'lowSaturation':
      return {
        label: labelForLowSaturation(prefs.lowSaturationLevel),
        level: prefs.lowSaturationLevel,
        maxSteps: 3,
        active: prefs.lowSaturationLevel > 0,
      }
    case 'legibleFonts':
      return {
        label: tile.label,
        level: prefs.dyslexiaFriendly ? 1 : 0,
        maxSteps: 0,
        active: prefs.dyslexiaFriendly,
      }
    case 'contrastMode':
      return {
        label: labelForContrastMode(prefs.contrastModeLevel),
        level: prefs.contrastModeLevel,
        maxSteps: 4,
        active: prefs.contrastModeLevel > 0,
      }
    case 'bool': {
      const active = Boolean(prefs[tile.key])
      if (tile.monitorVariant) {
        return {
          label: tile.label,
          level: active ? 1 : 0,
          maxSteps: 3,
          active,
        }
      }
      return {
        label: tile.label,
        level: active ? 1 : 0,
        maxSteps: 0,
        active,
      }
    }
    default:
      return { label: '', level: 0, maxSteps: 0, active: false }
  }
}

function A11yUserWayTile({
  label,
  icon,
  active,
  level,
  maxSteps,
  onClick,
  iconNode,
}: {
  label: string
  icon?: ComponentType<{ className?: string }>
  active: boolean
  level: number
  maxSteps: number
  onClick: () => void
  iconNode?: ReactNode
}) {
  const Icon = icon
  return (
    <button
      type="button"
      className={`kiterp-a11y-tile kiterp-a11y-tile--uw${active ? ' kiterp-a11y-tile--uw-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {active ? (
        <span className="kiterp-a11y-tile-check" aria-hidden>
          <Check className="w-3.5 h-3.5" strokeWidth={3} />
        </span>
      ) : null}
      <span className="kiterp-a11y-tile-icon kiterp-a11y-tile-icon--uw" aria-hidden>
        {iconNode ?? (Icon ? <Icon className="w-9 h-9" strokeWidth={1.5} /> : null)}
      </span>
      <span className="kiterp-a11y-tile-label kiterp-a11y-tile-label--uw">{label}</span>
      {maxSteps > 0 ? (
        <span className="kiterp-a11y-tile-steps" aria-hidden>
          {Array.from({ length: maxSteps }, (_, i) => (
            <span key={i} className={`kiterp-a11y-tile-step${i < level ? ' kiterp-a11y-tile-step--on' : ''}`} />
          ))}
        </span>
      ) : null}
    </button>
  )
}

function LegibleFontsIcon() {
  return <span className="kiterp-a11y-legible-icon">Ab</span>
}

function BiggerTextIcon() {
  return (
    <span className="kiterp-a11y-bigger-text-icon" aria-hidden>
      <span className="kiterp-a11y-bigger-text-t kiterp-a11y-bigger-text-t--sm">T</span>
      <span className="kiterp-a11y-bigger-text-t kiterp-a11y-bigger-text-t--lg">T</span>
    </span>
  )
}

function ReadingGuideRail({ enabled }: { enabled: boolean }) {
  const [y, setY] = useState(() => (typeof window !== 'undefined' ? window.innerHeight / 2 : 0))

  useEffect(() => {
    if (!enabled) return
    const onMove = (e: MouseEvent) => setY(e.clientY)
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [enabled])

  if (!enabled) return null
  return <div className="kiterp-a11y-reading-rail" style={{ top: y }} aria-hidden />
}

function ScreenReaderAnnouncer({ enabled }: { enabled: boolean }) {
  const liveRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!enabled) return

    const speak = (el: Element) => {
      const node = liveRef.current
      if (!node) return
      const label =
        (el as HTMLElement).getAttribute('aria-label') ||
        (el as HTMLElement).innerText?.replace(/\s+/g, ' ').trim().slice(0, 240) ||
        (el as HTMLElement).textContent?.replace(/\s+/g, ' ').trim().slice(0, 240) ||
        ''
      if (!label) return
      node.textContent = ''
      window.setTimeout(() => {
        node.textContent = label
      }, 50)
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target
      if (!(target instanceof Element)) return
      if (target.closest('[data-landing-a11y]')) return
      if (!target.closest('.kiterp-landing')) return
      speak(target)
    }

    window.addEventListener('focusin', onFocusIn)
    return () => window.removeEventListener('focusin', onFocusIn)
  }, [enabled])

  return (
    <div ref={liveRef} className="sr-only" role="status" aria-live="polite" aria-atomic="true" />
  )
}

export function LandingAccessibility() {
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState<LandingA11yPrefs>(() => loadLandingA11yPrefs())
  const [moveWidgetOpen, setMoveWidgetOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const commitPrefs = useCallback((next: LandingA11yPrefs) => {
    setPrefs(next)
    saveLandingA11yPrefs(next)
    applyLandingA11yPrefs(next)
  }, [])

  useEffect(() => {
    const sync = () => applyLandingA11yPrefs(prefs)
    sync()
    const raf = requestAnimationFrame(sync)
    return () => cancelAnimationFrame(raf)
  }, [prefs])

  useEffect(() => {
    const onPageShow = () => applyLandingA11yPrefs(loadLandingA11yPrefs())
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_LANDING_A11Y_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_LANDING_A11Y_EVENT, onOpen)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault()
        setOpen((v) => !v)
      }
      if (e.key === 'Escape' && open) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const onTileClick = (tile: TileDef) => {
    switch (tile.kind) {
      case 'biggerText':
        commitPrefs(cycleBiggerTextLevel(prefs))
        break
      case 'textSpacing':
        commitPrefs(cycleTextSpacingLevel(prefs))
        break
      case 'lineHeight':
        commitPrefs(cycleLineHeightLevel(prefs))
        break
      case 'textAlign':
        commitPrefs(cycleTextAlignLevel(prefs))
        break
      case 'bigCursor':
        commitPrefs(cycleBigCursorLevel(prefs))
        break
      case 'saturation':
        commitPrefs(cycleSaturationLevel(prefs))
        break
      case 'lowSaturation':
        commitPrefs(cycleLowSaturationLevel(prefs))
        break
      case 'contrastMode':
        commitPrefs(cycleContrastMode(prefs))
        break
      case 'legibleFonts':
        commitPrefs({ ...prefs, dyslexiaFriendly: !prefs.dyslexiaFriendly })
        break
      case 'bool':
        if (tile.key === 'monochrome' || tile.key === 'smartContrast') {
          commitPrefs(toggleColorFilter(prefs, tile.key))
        } else {
          commitPrefs({ ...prefs, [tile.key]: !prefs[tile.key] })
        }
        break
      default:
        break
    }
  }

  const toggleOversized = () => commitPrefs({ ...prefs, oversizedWidget: !prefs.oversizedWidget })
  const setWidgetPosition = (pos: WidgetPosition) => commitPrefs({ ...prefs, widgetPosition: pos })
  const reset = () => commitPrefs({ ...DEFAULT_LANDING_A11Y })

  const shellClass = [
    'kiterp-a11y',
    prefs.widgetPosition === 'right' ? 'kiterp-a11y--right' : '',
    prefs.oversizedWidget ? 'kiterp-a11y--oversized' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const ui = (
    <>
      <ScreenReaderAnnouncer enabled={prefs.screenReader} />
      <ReadingGuideRail enabled={prefs.readingGuide} />
      <div className={shellClass} data-landing-a11y>
        {open ? (
          <div
            id="kiterp-a11y-panel"
            ref={panelRef}
            className="kiterp-a11y-panel kiterp-a11y-panel--userway"
            role="dialog"
            aria-modal="true"
            aria-label="Accessibility menu"
          >
            <header className="kiterp-a11y-menu-header kiterp-a11y-menu-header--userway">
              <p className="kiterp-a11y-menu-title">Accessibility Menu (CTRL+U)</p>
              <button
                type="button"
                className="kiterp-a11y-menu-close"
                aria-label="Close accessibility menu"
                onClick={() => setOpen(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="kiterp-a11y-menu-body kiterp-a11y-menu-body--userway kiterp-scroll-fade">
              <OversizedWidgetToggle
                label="Oversized Widget"
                on={prefs.oversizedWidget}
                onToggle={toggleOversized}
              />

              <div className="kiterp-a11y-tile-grid kiterp-a11y-tile-grid--2" role="group" aria-label="Accessibility features">
                {FEATURE_TILES.map((tile) => {
                  const meta = tileMeta(tile, prefs)
                  const iconNode =
                    tile.kind === 'legibleFonts' ? (
                      <LegibleFontsIcon />
                    ) : tile.kind === 'biggerText' ? (
                      <BiggerTextIcon />
                    ) : tile.kind === 'contrastMode' ? (
                      <A11yContrastMonitorIcon variant={contrastModeMonitorVariant(prefs.contrastModeLevel)} />
                    ) : tile.kind === 'bool' && tile.monitorVariant ? (
                      <A11yContrastMonitorIcon variant={tile.monitorVariant} />
                    ) : undefined
                  const icon =
                    tile.kind === 'bool'
                      ? tile.monitorVariant
                        ? undefined
                        : tile.icon
                      : tile.kind === 'biggerText'
                        ? undefined
                        : tile.kind === 'legibleFonts'
                          ? undefined
                          : tile.icon

                  return (
                    <A11yUserWayTile
                      key={tile.id}
                      label={meta.label}
                      icon={icon}
                      iconNode={iconNode}
                      active={meta.active}
                      level={meta.level}
                      maxSteps={meta.maxSteps}
                      onClick={() => onTileClick(tile)}
                    />
                  )
                })}
              </div>

              <button type="button" className="kiterp-a11y-reset-bar kiterp-a11y-reset-bar--userway" onClick={reset}>
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden />
                Reset All Accessibility Settings
              </button>

              <MoveWidgetSection
                open={moveWidgetOpen}
                onToggle={() => setMoveWidgetOpen((v) => !v)}
                position={prefs.widgetPosition}
                onPositionChange={setWidgetPosition}
              />
            </div>
          </div>
        ) : null}

        <button
          type="button"
          className="kiterp-a11y-fab"
          aria-expanded={open}
          aria-controls={open ? 'kiterp-a11y-panel' : undefined}
          aria-label={open ? 'Close accessibility menu' : 'Open accessibility menu'}
          title="Accessibility Menu (CTRL+U)"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <X className="w-5 h-5 text-white" aria-hidden />
          ) : (
            <AccessibilityBadgeIcon size={prefs.oversizedWidget ? 56 : 48} />
          )}
        </button>
      </div>
    </>
  )

  if (typeof document === 'undefined') return ui
  return createPortal(ui, document.body)
}

function OversizedWidgetToggle({
  label,
  on,
  onToggle,
}: {
  label: string
  on: boolean
  onToggle: () => void
}) {
  return (
    <div className="kiterp-a11y-toggle-row">
      <span className="kiterp-a11y-toggle-label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className={`kiterp-a11y-switch-track${on ? ' kiterp-a11y-switch-track--on' : ''}`}
        onClick={onToggle}
      >
        <span className="kiterp-a11y-switch-thumb" />
      </button>
    </div>
  )
}

function MoveWidgetSection({
  open,
  onToggle,
  position,
  onPositionChange,
}: {
  open: boolean
  onToggle: () => void
  position: WidgetPosition
  onPositionChange: (p: WidgetPosition) => void
}) {
  return (
    <section className="kiterp-a11y-move">
      <button type="button" className="kiterp-a11y-move-head" onClick={onToggle} aria-expanded={open}>
        <Settings2 className="w-4 h-4 text-[var(--kiterp-primary-deeper)] shrink-0" aria-hidden />
        <span>Move Accessibility Widget</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform${open ? ' rotate-180' : ''}`} aria-hidden />
      </button>
      {open ? (
        <div className="kiterp-a11y-move-body">
          {(['left', 'right'] as const).map((side) => (
            <label key={side} className="kiterp-a11y-move-option">
              <span className="capitalize">{side}</span>
              <input
                type="radio"
                name="kiterp-a11y-widget-side"
                value={side}
                checked={position === side}
                onChange={() => onPositionChange(side)}
              />
            </label>
          ))}
        </div>
      ) : null}
    </section>
  )
}