import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { SectionLabel } from '@/components/common/FieldLabel'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  useInvoiceSettings, useUpdateInvoiceSettings,
  useQuotationSettings, useUpdateQuotationSettings,
  usePosReceiptSettings, useSavePosReceiptSettings, useUploadDocumentAsset,
  useProducts, useServices,
} from '@/hooks/useVendor'
import { useQuery } from '@tanstack/react-query'
import { vendorApi } from '@/api/vendor'
import { toast } from 'sonner'
import {
  ArrowLeft, Loader2, Upload, X, Check, RefreshCw,
  ChevronDown, ChevronUp, Building2, Pen, Eye, Eraser, RotateCcw,
  ShoppingCart, GripVertical, EyeOff, Type, Palette,
  FileOutput, ToggleLeft, QrCode, Package, FileSearch,
} from 'lucide-react'
import { resolveServiceDisplayAmount } from '@/lib/servicePricing'
import { CopyFromDocumentField } from '@/components/procurement/CopyFromDocumentField'
import { extractApiError } from '@/lib/errorMessages'
import { InvoiceAccentColorPicker } from '@/components/invoices/InvoiceAccentColorPicker'
import {
  generateInvoiceHtml, mergeInvoiceTemplatePages, createBlankInvoiceContinuationPage,
  buildInvoicePreviewHtml,
  DEFAULT_INVOICE_SETTINGS, DEFAULT_QUOTATION_SETTINGS, PAPER_SIZES,
  DEFAULT_LAYOUT_SECTIONS, resolveInvoiceTemplateLogoPath,
  applyAllInvoiceComponentsPreset,
  alignLayoutSectionsWithDisplayOptions,
  applyReferenceInvoicePreset,
  applyProfessionalInvoicePreset,
  REFERENCE_GST_TEMPLATE_ID,
  REFERENCE_GST_PREVIEW_SAMPLE,
  LOGO_SHAPES, URL_POSITION_OPTIONS,
  INVOICE_TEMPLATE_LABELS, normalizeInvoiceTemplateId, panFromGstin,
  previewDocumentNumber,
} from '@/lib/invoiceTemplates'
import type { InvoiceSettings, PaperSize, LayoutSection, LogoShape, InvoiceTemplateId } from '@/lib/invoiceTemplates'
import { DocumentLivePreview } from '@/components/common/DocumentLivePreview'
import { countOfferPages } from '@/lib/offerPages'
import { buildCustomerStoreLink } from '@/lib/liveStorefrontUrl'
import type { Vendor } from '@/types'
import { ImageSourcePicker } from '@/components/common/ImageSourcePicker'
import { SingleImagePreview } from '@/components/common/CatalogMediaLightbox'
import { DOCUMENT_LAYOUT_THUMBNAILS as TEMPLATES } from '@/lib/documentLayoutThumbnails'
import { Select } from '@/components/ui/select'

function resolveOriginPath(url: string) {
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url
  return `${window.location.origin}${url}`
}

/** Turn a canvas data URL into a File so it can go through the normal image upload. */
function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, b64 = ''] = dataUrl.split(',')
  const mime = /data:([^;]+)/.exec(meta)?.[1] || 'image/png'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new File([bytes], filename, { type: mime })
}

function templateLabelFor(id: InvoiceTemplateId | undefined): string {
  if (!id) return 'Classic'
  return TEMPLATES.find(t => t.id === id)?.name ?? INVOICE_TEMPLATE_LABELS[id] ?? id
}

function resolveVendorWebsiteFallback(vendor?: Vendor | null): string {
  if (!vendor) return 'www.example.com'
  if (vendor.external_domain_enabled && vendor.external_domain_access_status === 'active' && vendor.external_domain_name) {
    return vendor.external_domain_name.trim().replace(/^https?:\/\//i, '')
  }
  const store = buildCustomerStoreLink(vendor.slug)
  if (store) return store.replace(/^https?:\/\//i, '')
  return 'www.example.com'
}

const LOGO_SHAPE_PREVIEW_CLASS: Record<LogoShape, string> = {
  square: 'rounded object-contain !w-12 !h-12',
  rounded: 'rounded-lg object-contain !w-12 !h-12',
  squircle: 'object-cover !w-12 !h-12 [border-radius:28%]',
  circle: 'rounded-full object-cover aspect-square !w-12 !h-12 !max-w-[3rem]',
  oval: 'rounded-full object-cover !w-14 !h-10 !max-w-[3.5rem]',
  pill: 'rounded-full object-contain !w-16 !h-10 !max-w-[4rem]',
  sharp: 'rounded-none object-contain !w-12 !h-12',
  diamond: 'object-cover !w-12 !h-12 [clip-path:polygon(50%_0%,100%_50%,50%_100%,0%_50%)]',
  hexagon: 'object-cover !w-12 !h-12 [clip-path:polygon(25%_0%,75%_0%,100%_50%,75%_100%,25%_100%,0%_50%)]',
  arch: 'object-cover !w-12 !h-12 [border-radius:50%_50%_6px_6px]',
  shield: 'object-cover !w-12 !h-[3.25rem] [clip-path:polygon(50%_0%,92%_12%,92%_58%,50%_100%,8%_58%,8%_12%)]',
}

function LogoShapeIcon({ shape, selected }: { shape: LogoShape; selected?: boolean }) {
  const fill = selected ? '#3b82f6' : '#cbd5e1'
  const stroke = selected ? '#2563eb' : '#9ca3af'
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden className="mx-auto">
      {shape === 'square' && (
        <rect x="6" y="6" width="20" height="20" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'rounded' && (
        <rect x="6" y="6" width="20" height="20" rx="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'squircle' && (
        <rect x="6" y="6" width="20" height="20" rx="7" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'circle' && (
        <circle cx="16" cy="16" r="10" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'oval' && (
        <ellipse cx="16" cy="16" rx="12" ry="8" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'pill' && (
        <rect x="4" y="11" width="24" height="10" rx="5" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'sharp' && (
        <rect x="6" y="6" width="20" height="20" rx="0" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'diamond' && (
        <polygon points="16,5 27,16 16,27 5,16" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'hexagon' && (
        <polygon points="16,4 26,9 26,23 16,28 6,23 6,9" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'arch' && (
        <path d="M8 24 V14 Q8 6 16 6 Q24 6 24 14 V24 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {shape === 'shield' && (
        <path d="M16 4 L26 8 L26 18 Q26 24 16 28 Q6 24 6 18 L6 8 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
    </svg>
  )
}

// ── Template theme grid ───────────────────────────────────────────────────────

function TemplateThemeGrid({
  selectedId,
  accentColor,
  onSelect,
}: {
  selectedId: InvoiceTemplateId
  accentColor: string
  onSelect: (id: InvoiceTemplateId) => void
}) {
  const selectedRef = useRef<HTMLButtonElement>(null)
  const orderedTemplates = useMemo(() => {
    const featured = TEMPLATES.find(t => t.id === REFERENCE_GST_TEMPLATE_ID)
    const rest = TEMPLATES.filter(t => t.id !== REFERENCE_GST_TEMPLATE_ID)
    return featured ? [featured, ...rest] : TEMPLATES
  }, [])

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selectedId])

  return (
    <div className="grid grid-cols-2 gap-2 flex-1 min-w-0 max-h-[480px] overflow-y-auto pr-1">
      {orderedTemplates.map(tmpl => {
        const active = selectedId === tmpl.id
        const isReferenceGst = tmpl.id === REFERENCE_GST_TEMPLATE_ID
        return (
          <button
            key={tmpl.id}
            ref={active ? selectedRef : undefined}
            onClick={() => onSelect(tmpl.id)}
            className={`relative rounded-lg border-2 p-1.5 transition-all text-left ${
              active ? 'border-blue-500 bg-blue-50 shadow-sm ring-1 ring-blue-200' : isReferenceGst ? 'border-blue-200 hover:border-blue-400 bg-blue-50/30' : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            {isReferenceGst && !active ? (
              <div className="absolute top-1 left-1 z-10 text-[8px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                Reference
              </div>
            ) : null}
            {active && (
              <>
                <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center z-10">
                  <Check className="w-2.5 h-2.5 text-white" />
                </div>
                <div className="absolute top-1 left-1 z-10 text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-blue-600 text-white">
                  In use
                </div>
              </>
            )}
            <div
              className="w-full rounded overflow-hidden border border-gray-100"
              dangerouslySetInnerHTML={{ __html: tmpl.svg(accentColor) }}
            />
            <p className={`mt-1 text-xs font-medium truncate ${active ? 'text-blue-800' : 'text-gray-800'}`}>
              {tmpl.name}
            </p>
          </button>
        )
      })}
    </div>
  )
}

// ── Live document preview (invoice / quotation / POS) ─────────────────────────

function templateSelectControl(
  templateId: InvoiceTemplateId,
  onTemplateChange: ((id: InvoiceTemplateId) => void) | undefined,
) {
  if (!onTemplateChange) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
        <Check className="w-3 h-3" />
        {templateLabelFor(templateId)}
      </span>
    )
  }
  const inGrid = new Set(TEMPLATES.map(t => t.id))
  const opts = TEMPLATES.map(t => ({ id: t.id, name: t.name }))
  if (templateId && !inGrid.has(templateId)) {
    opts.unshift({ id: templateId, name: templateLabelFor(templateId) })
  }
  return (
    <label className="flex items-center gap-2 min-w-0 text-xs">
      <span className="text-gray-500 shrink-0 font-medium">Layout</span>
      <Select
        value={templateId}
        onChange={v => onTemplateChange(v as InvoiceTemplateId)}
        options={opts.map(t => ({ value: t.id, label: t.name }))}
        className="h-8 min-w-[120px] max-w-[180px] text-xs font-medium"
        wrapperClassName="min-w-[120px] max-w-[180px]"
        aria-label="Select template layout"
      />
    </label>
  )
}

function InvoiceDocumentPreview({
  html,
  title,
  paperSize,
  templateId,
  onTemplateChange,
  pageCount,
  onPagesChange,
  createBlankPage,
  emptyMessage = 'Generating preview…',
  loading,
}: {
  html: string
  title: string
  paperSize: PaperSize
  templateId: InvoiceTemplateId
  onTemplateChange?: (id: InvoiceTemplateId) => void
  pageCount: number
  onPagesChange: (html: string) => void
  createBlankPage: (nextPageNumber: number) => string
  emptyMessage?: string
  loading?: boolean
}) {
  const containerWidth = paperSize === '2inch' ? '220px'
    : paperSize === '3inch' ? '302px'
    : paperSize === '4inch' ? '393px'
    : undefined
  const documentWidth = paperSize === '2inch' ? 220
    : paperSize === '3inch' ? 302
    : paperSize === '4inch' ? 393
    : 794

  return (
    <DocumentLivePreview
      html={html}
      title={title}
      loading={loading}
      editable
      onBodyChange={onPagesChange}
      pageCount={pageCount}
      hint="Click anywhere in the preview to edit text and tables. Use Add page for extra sheets (terms, annexures, etc.)."
      documentWidth={documentWidth}
      containerWidth={containerWidth}
      paperSize={paperSize}
      headerExtra={templateSelectControl(templateId, onTemplateChange)}
      createBlankPage={createBlankPage}
      emptyMessage={emptyMessage}
      iframeTitle={title}
    />
  )
}

// ── PDF Margin visual preview ─────────────────────────────────────────────────
// Shows a scaled A4 page with the margin zone (blue tint) and content area
// (white) so the user instantly sees the effect of the slider value.

// ── Layout Section Drag-and-Drop Editor ───────────────────────────────────────

function LayoutEditor({
  sections,
  onChange,
}: {
  sections: LayoutSection[]
  onChange: (s: LayoutSection[]) => void
}) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const dragNode = useRef<HTMLDivElement | null>(null)

  const handleDragStart = (id: string, el: HTMLDivElement) => {
    setDragging(id)
    dragNode.current = el
    setTimeout(() => el.classList.add('opacity-40'), 0)
  }

  const handleDragEnd = () => {
    dragNode.current?.classList.remove('opacity-40')
    setDragging(null)
    setDragOver(null)
    dragNode.current = null
  }

  const handleDrop = (targetId: string) => {
    if (!dragging || dragging === targetId) return
    const from = sections.findIndex(s => s.id === dragging)
    const to   = sections.findIndex(s => s.id === targetId)
    const next = [...sections]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
    handleDragEnd()
  }

  const toggleVisible = (id: string) => {
    onChange(sections.map(s => s.id === id ? { ...s, visible: !s.visible } : s))
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs text-gray-500 leading-relaxed mb-2">
        Drag sections to reorder them. Toggle the eye icon to show / hide a section.
        Changes are reflected instantly in the preview.
      </p>
      {sections.map(s => (
        <div
          key={s.id}
          draggable
          onDragStart={e => handleDragStart(s.id, e.currentTarget as HTMLDivElement)}
          onDragEnd={handleDragEnd}
          onDragOver={e => { e.preventDefault(); setDragOver(s.id) }}
          onDragLeave={() => setDragOver(null)}
          onDrop={() => handleDrop(s.id)}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-grab active:cursor-grabbing select-none transition-colors ${
            dragOver === s.id ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'
          } ${!s.visible ? 'opacity-50' : ''}`}
        >
          <GripVertical className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className={`flex-1 text-xs font-medium ${s.visible ? 'text-gray-700' : 'text-gray-400 line-through'}`}>
            {s.label}
          </span>
          <button
            onClick={() => toggleVisible(s.id)}
            title={s.visible ? 'Hide section' : 'Show section'}
            className={`p-1 rounded transition-colors ${s.visible ? 'text-blue-600 hover:bg-blue-50' : 'text-gray-400 hover:bg-gray-100'}`}
          >
            {s.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
        </div>
      ))}
      <button
        onClick={() => onChange(DEFAULT_LAYOUT_SECTIONS.map(d => ({ ...d })))}
        className="text-xs text-gray-400 hover:text-gray-600 mt-1 flex items-center gap-1"
      >
        <RotateCcw className="w-3 h-3" /> Reset to default order
      </button>
    </div>
  )
}

// ── Font Size Selector ────────────────────────────────────────────────────────

function FontSizeSelector({
  value,
  onChange,
}: {
  value: 'sm' | 'md' | 'lg'
  onChange: (v: 'sm' | 'md' | 'lg') => void
}) {
  return (
    <div className="flex gap-2">
      {([
        { id: 'sm', label: 'Small', hint: '~88%' },
        { id: 'md', label: 'Medium', hint: '100%' },
        { id: 'lg', label: 'Large',  hint: '~112%' },
      ] as { id: 'sm' | 'md' | 'lg'; label: string; hint: string }[]).map(o => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`flex-1 flex flex-col items-center py-2 rounded-lg border-2 transition-all ${
            value === o.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <Type className={`mb-0.5 ${o.id === 'sm' ? 'w-3 h-3' : o.id === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} ${value === o.id ? 'text-blue-600' : 'text-gray-500'}`} />
          <span className={`text-xs font-medium ${value === o.id ? 'text-blue-700' : 'text-gray-600'}`}>{o.label}</span>
          <span className="text-xs text-gray-400">{o.hint}</span>
        </button>
      ))}
    </div>
  )
}

function MarginPreview({ margin, orientation = 'portrait' }: { margin: number; orientation?: 'portrait' | 'landscape' }) {
  const isLandscape = orientation === 'landscape'
  const W     = isLandscape ? 112 : 80            // preview pixel width
  const H     = isLandscape ? Math.round((210 / 297) * W) : Math.round((297 / 210) * W)
  const scale = W / (isLandscape ? 297 : 210)     // 1 mm → px in preview
  const mPx   = Math.max(1, Math.round(margin * scale))

  const LINES = [55, 30, 70, 40, 55, 35, 65, 28, 50, 38, 62]

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div
        style={{ width: W, height: H, position: 'relative', backgroundColor: '#e0e7ff', borderRadius: 2, boxShadow: '0 1px 4px rgba(0,0,0,.18)' }}
        title={margin === 0 ? 'Full bleed — no margin' : `${margin} mm margin on each side`}
      >
        {/* Content area (white inset) */}
        <div style={{
          position: 'absolute',
          top: mPx, left: mPx, right: mPx, bottom: mPx,
          backgroundColor: '#fff',
          borderRadius: 1,
          overflow: 'hidden',
          padding: '3px 4px',
        }}>
          {LINES.map((w, i) => (
            <div key={i} style={{
              height: 2.5, width: `${w}%`,
              backgroundColor: i === 0 ? '#6366f1' : '#cbd5e1',
              borderRadius: 1, marginBottom: 2,
            }} />
          ))}
        </div>

        {/* Top margin tick */}
        {margin > 0 && (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: mPx,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: 7, color: '#3730a3', fontWeight: 700, lineHeight: 1 }}>
              {margin}mm
            </span>
          </div>
        )}
      </div>

      {/* Caption */}
      <p style={{ fontSize: 9, color: '#6b7280', textAlign: 'center', lineHeight: 1.4 }}>
        {margin === 0 ? 'Full bleed' : `${margin} mm`}
        <br />
        <span style={{ color: '#9ca3af', fontSize: 8 }}>{orientation}</span>
      </p>
    </div>
  )
}

// ── Accordion section ─────────────────────────────────────────────────────────

function AccordionSection({ title, badge, children, defaultOpen = false }: {
  title: string; badge?: string; children: React.ReactNode; defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-sm font-semibold text-gray-700"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          {title}
          {badge && <span className="text-xs font-medium px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-600">{badge}</span>}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>
      {open && <div className="px-4 py-4 space-y-3 bg-white">{children}</div>}
    </div>
  )
}

function ToggleRow({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-start justify-between py-1.5 cursor-pointer gap-3">
      <div>
        <span className="text-sm text-gray-700">{label}</span>
        {hint && <p className="text-xs text-gray-400 mt-0.5 leading-tight">{hint}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border-2 transition-colors mt-0.5 ${checked ? 'border-transparent bg-primary' : 'border-gray-300 bg-gray-200 dark:border-gray-500 dark:bg-gray-600'}`}
      >
        <span className="inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform" style={{ transform: checked ? 'translateX(18px)' : 'translateX(2px)' }} />
      </button>
    </label>
  )
}

function WebsiteUrlSettings({
  settings,
  set,
  vendorWebsiteFallback,
}: {
  settings: InvoiceSettings
  set: <K extends keyof InvoiceSettings>(key: K, value: InvoiceSettings[K]) => void
  vendorWebsiteFallback: string
}) {
  const showUrl = settings.show_url ?? false
  const effectiveUrl = settings.website_url?.trim() || vendorWebsiteFallback

  return (
    <AccordionSection title="Website URL" badge={showUrl ? 'On' : 'Off'} defaultOpen={showUrl}>
      <ToggleRow
        label="Show website URL"
        hint="Print your store or website link on the invoice"
        checked={showUrl}
        onChange={v => set('show_url', v)}
      />
      {showUrl && (
        <div className="space-y-3 pt-1">
          <div>
            <Label className="text-xs text-gray-500 mb-1.5 block">Website URL</Label>
            <Input
              value={settings.website_url ?? ''}
              onChange={e => set('website_url', e.target.value)}
              placeholder={vendorWebsiteFallback}
              className="h-9 text-sm"
            />
            <p className="text-xs text-gray-400 mt-1">
              Leave blank to use your store link ({vendorWebsiteFallback})
            </p>
          </div>
          <div>
            <Label className="text-xs text-gray-500 mb-1.5 block">URL position</Label>
            <div className="grid grid-cols-1 gap-1.5 max-h-[220px] overflow-y-auto pr-1">
              {URL_POSITION_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => set('url_position', opt.id)}
                  className={`rounded-lg border-2 px-3 py-2 text-left transition-all ${
                    (settings.url_position ?? 'auto') === opt.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="text-xs font-medium text-gray-800">{opt.label}</div>
                  <div className="text-[10px] text-gray-400 leading-tight mt-0.5">{opt.hint}</div>
                </button>
              ))}
            </div>
            {(settings.url_position ?? 'auto') === 'auto' && (
              <p className="text-xs text-blue-600 mt-2">
                Auto uses the best spot for <strong>{templateLabelFor(settings.template)}</strong> (e.g. logo-left themes → header left).
              </p>
            )}
          </div>
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500">
            Preview: <span className="font-medium text-gray-700">{effectiveUrl}</span>
          </div>
        </div>
      )}
    </AccordionSection>
  )
}

function DocumentNumberingSettings({
  settings,
  set,
  defaultPrefix,
  documentLabel,
}: {
  settings: InvoiceSettings
  set: <K extends keyof InvoiceSettings>(key: K, value: InvoiceSettings[K]) => void
  defaultPrefix: string
  documentLabel: string
}) {
  const sample = previewDocumentNumber(settings.number_prefix, settings.number_suffix, defaultPrefix)
  return (
    <AccordionSection title="Document numbering" defaultOpen>
      <p className="text-xs text-gray-500 leading-relaxed mb-2">
        New {documentLabel}s use <span className="font-mono text-gray-700">prefix / financial year / sequence</span>
        {settings.number_suffix?.trim() ? ' plus your suffix' : ''}. Existing numbers are not changed.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs text-gray-500">Number prefix</Label>
          <Input
            className="mt-0.5 text-sm h-8 font-mono"
            placeholder={defaultPrefix}
            value={settings.number_prefix || ''}
            onChange={e => set('number_prefix', e.target.value)}
          />
          <p className="text-[10px] text-gray-400 mt-0.5">Default: {defaultPrefix}</p>
        </div>
        <div>
          <Label className="text-xs text-gray-500">Number suffix (optional)</Label>
          <Input
            className="mt-0.5 text-sm h-8 font-mono"
            placeholder="e.g. BR01"
            value={settings.number_suffix || ''}
            onChange={e => set('number_suffix', e.target.value)}
          />
          <p className="text-[10px] text-gray-400 mt-0.5">Appended after the sequence</p>
        </div>
      </div>
      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500 mt-2">
        Next number preview: <span className="font-mono font-medium text-gray-800">{sample}</span>
      </div>
    </AccordionSection>
  )
}

// ── Signature drawing canvas ──────────────────────────────────────────────────

function SignaturePad({ onSave, onClear }: { onSave: (dataUrl: string) => void; onClear: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing   = useRef(false)
  const lastPos   = useRef<{ x: number; y: number } | null>(null)

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect()
    const src  = 'touches' in e ? e.touches[0] : e
    return { x: src.clientX - rect.left, y: src.clientY - rect.top }
  }

  const startDraw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    drawing.current = true
    const canvas = canvasRef.current
    if (!canvas) return
    lastPos.current = getPos(e, canvas)
  }, [])

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (!drawing.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pos = getPos(e, canvas)
    if (lastPos.current) {
      ctx.beginPath()
      ctx.moveTo(lastPos.current.x, lastPos.current.y)
      ctx.lineTo(pos.x, pos.y)
      ctx.strokeStyle = '#1f2937'
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    lastPos.current = pos
  }, [])

  const stopDraw = useCallback(() => {
    drawing.current = false
    lastPos.current = null
  }, [])

  const handleClear = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    onClear()
  }, [onClear])

  const handleSave = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    onSave(canvas.toDataURL('image/png'))
  }, [onSave])

  return (
    <div className="space-y-2">
      <div className="border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-white" style={{ touchAction: 'none' }}>
        <canvas
          ref={canvasRef}
          width={320}
          height={110}
          className="w-full cursor-crosshair"
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
        />
      </div>
      <p className="text-xs text-gray-400 text-center">Draw your signature above using mouse or touch</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={handleClear}>
          <Eraser className="w-3.5 h-3.5" /> Clear
        </Button>
        <Button size="sm" className="flex-1 gap-1.5 bg-primary hover:bg-primary/90" onClick={handleSave}>
          <Check className="w-3.5 h-3.5" /> Use Signature
        </Button>
      </div>
    </div>
  )
}

// ── Sample invoice data for preview ──────────────────────────────────────────

const SAMPLE_INVOICE = {
  invoice_number: 'INV/2025-26/001',
  invoice_type: 'invoice',
  status: 'paid',
  created_at: new Date().toISOString(),
  due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  financial_year: '2025-26',
  order_number: 'PO/2025-26/0042',
  vendor_name: 'Your Business Name',
  vendor_gstin: '29ABCDE1234F1Z5',
  vendor_pan: 'ABCDE1234F',
  vendor_phone: '+91 94417 57900',
  vendor_address: { street: 'Block A, Industrial Area', city: 'Hyderabad', state: 'Telangana', postal_code: '500001' },
  customer_name: 'Sample Customer',
  customer_email: 'customer@example.com',
  customer_phone: '+91 98765 43210',
  customer_gstin: '27XYZAB9876C1Z3',
  customer_pan: 'XYZAB9876C',
  billing_address: { street: 'Block A, Industrial Area', city: 'Hyderabad', state: 'Telangana', postal_code: '500001' },
  shipping_address: { label: 'Warehouse', street: 'Plot 45, APIIC Layout', city: 'Pune', state: 'Maharashtra', postal_code: '411001' },
  place_of_supply: 'Telangana (36)',
  is_inter_state: false,
  payment_terms: 'Net 30 Days',
  items: [
    { name: 'Service Booking', description: 'Jul 5 to 4 Aug 2026', hsn_sac: '998314', qty: 1, rate: 5000, discount: 250, cgst_rate: 9, sgst_rate: 9, cgst_amt: 427.5, sgst_amt: 427.5, igst_amt: 0, total: 5605 },
    { name: 'Consultation Fee', description: '', hsn_sac: '', qty: 2, rate: 750, discount: 0, cgst_rate: 9, sgst_rate: 9, cgst_amt: 67.5, sgst_amt: 67.5, igst_amt: 0, total: 1635 },
  ],
  subtotal: 6500,
  discount_amount: 250,
  taxable_amount: 6250,
  cgst_amount: 495,
  sgst_amount: 495,
  igst_amount: 0,
  total_tax: 990,
  round_off: -0.5,
  total: 7239.5,
  amount_paid: 7239.5,
  balance_due: 0,
  is_gst: true,
  notes: 'Thank you for your business!',
  terms_and_conditions: '',
  booking_number: 'BK-00007',
}

const SAMPLE_QUOTATION = {
  ...SAMPLE_INVOICE,
  invoice_number: 'EST/2026-27/0001',
  invoice_type: 'estimate',
  status: 'draft',
  due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  amount_paid: 0,
  balance_due: 0,
  payment_terms: '',
  notes: '',
  terms_and_conditions: DEFAULT_QUOTATION_SETTINGS.default_terms,
  booking_number: undefined,
}

type PreviewCatalogRow = {
  name: string
  hsn_sac: string
  price: number
  tax_rate: number
}

function previewLinesFromCatalog(catalog: PreviewCatalogRow[], max = 6) {
  const picked = catalog.slice(0, max)
  let subtotal = 0
  let totalTax = 0
  const items = picked.map(p => {
    const rate = Number(p.price) || 0
    const qty = 1
    const line = rate * qty
    const taxRate = Number(p.tax_rate) || 0
    const half = taxRate / 2
    const cgst_amt = Math.round(line * half) / 100
    const sgst_amt = cgst_amt
    const total = line + cgst_amt + sgst_amt
    subtotal += line
    totalTax += cgst_amt + sgst_amt
    return {
      name: p.name,
      description: '',
      hsn_sac: p.hsn_sac,
      qty,
      rate,
      discount: 0,
      cgst_rate: half,
      sgst_rate: half,
      cgst_amt,
      sgst_amt,
      igst_amt: 0,
      total,
    }
  })
  const total = Math.round((subtotal + totalTax) * 100) / 100
  return {
    items,
    subtotal,
    discount_amount: 0,
    taxable_amount: subtotal,
    cgst_amount: Math.round(totalTax * 50) / 100,
    sgst_amount: Math.round(totalTax * 50) / 100,
    igst_amount: 0,
    total_tax: totalTax,
    round_off: 0,
    total,
    amount_paid: total,
    balance_due: 0,
  }
}

function previewOverridesFromInvoice(inv: Record<string, unknown>): Record<string, unknown> {
  return {
    invoice_number: inv.invoice_number,
    items: inv.items,
    customer_name: inv.customer_name,
    customer_phone: inv.customer_phone,
    customer_email: inv.customer_email,
    customer_gstin: inv.customer_gstin,
    customer_pan: inv.customer_pan,
    billing_address: inv.billing_address,
    shipping_address: inv.shipping_address,
    place_of_supply: inv.place_of_supply,
    is_inter_state: inv.is_inter_state,
    subtotal: inv.subtotal,
    discount_amount: inv.discount_amount,
    taxable_amount: inv.taxable_amount,
    cgst_amount: inv.cgst_amount,
    sgst_amount: inv.sgst_amount,
    igst_amount: inv.igst_amount,
    total_tax: inv.total_tax,
    round_off: inv.round_off,
    total: inv.total,
    amount_paid: inv.amount_paid,
    balance_due: inv.balance_due,
    notes: inv.notes,
    payment_terms: inv.payment_terms,
    booking_number: inv.booking_number,
  }
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function InvoiceSettingsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const isQuotationMode = location.pathname.startsWith('/quotations/templates')

  const { data: rawInvoiceSettings, isLoading: invoiceSettingsLoading } = useInvoiceSettings()
  const { data: rawQuotationSettings, isLoading: quotationSettingsLoading } = useQuotationSettings()
  const rawSettings = isQuotationMode ? rawQuotationSettings : rawInvoiceSettings
  const isLoading = isQuotationMode ? quotationSettingsLoading : invoiceSettingsLoading

  const { data: vendor } = useQuery({ queryKey: ['myVendor'], queryFn: vendorApi.getMyVendor })
  const updateInvoiceSettings = useUpdateInvoiceSettings()
  const updateQuotationSettings = useUpdateQuotationSettings()
  const updateSettings = isQuotationMode ? updateQuotationSettings : updateInvoiceSettings
  const uploadAsset = useUploadDocumentAsset()

  // Tab: 'invoice' = standard customer invoice (API-backed), 'pos' = POS receipt (localStorage)
  const [activeTab, setActiveTab] = useState<'invoice' | 'pos'>('invoice')
  // Settings panel tabs
  const [settingsTab, setSettingsTab] = useState<'design' | 'branding' | 'content' | 'export'>('design')
  // POS settings panel tabs
  const [posTab, setPosTab] = useState<'design' | 'content' | 'export'>('design')

  const [settings, setSettings] = useState<InvoiceSettings>(
    isQuotationMode ? { ...DEFAULT_QUOTATION_SETTINGS } : { ...DEFAULT_INVOICE_SETTINGS },
  )
  const [previewHtml, setPreviewHtml] = useState('')
  const [previewPagesHtml, setPreviewPagesHtml] = useState('')
  const previewPagesHtmlRef = useRef('')
  previewPagesHtmlRef.current = previewPagesHtml
  const [previewAssetsLoading, setPreviewAssetsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [sigMode, setSigMode] = useState<'upload' | 'draw'>('upload')
  const [previewSampleOverrides, setPreviewSampleOverrides] = useState<Record<string, unknown> | null>(null)
  const [previewCopyLoading, setPreviewCopyLoading] = useState(false)
  const [previewCopiedFrom, setPreviewCopiedFrom] = useState<string | null>(null)

  const { data: productsData } = useProducts({ size: 120 })
  const { data: servicesData } = useServices({ size: 120 })
  const previewCatalog = useMemo<PreviewCatalogRow[]>(() => {
    const prods = (productsData?.items ?? []).map((p: Record<string, unknown>) => ({
      name: String(p.name || ''),
      hsn_sac: String(p.hsn_code || ''),
      price: Number(p.price ?? p.selling_price ?? 0),
      tax_rate: Number(p.tax_rate ?? p.gst_rate ?? 18),
    }))
    const svcs = (servicesData?.items ?? []).map((s: Record<string, unknown>) => ({
      name: String(s.name || ''),
      hsn_sac: String(s.sac_code || s.hsn_sac || ''),
      price: resolveServiceDisplayAmount(s),
      tax_rate: Number(s.tax_rate ?? s.gst_rate ?? 18),
    }))
    return [...prods, ...svcs].filter(r => r.name)
  }, [productsData, servicesData])

  const { data: previewDocSuggestions, isLoading: previewDocsLoading } = useQuery({
    queryKey: ['invoice-template-preview-docs', isQuotationMode],
    queryFn: () => vendorApi.listInvoices({
      invoice_type: isQuotationMode ? 'estimate' : 'invoice',
      size: 80,
    }),
    staleTime: 60_000,
  })
  const previewCopySuggestions = useMemo(
    () => ((previewDocSuggestions?.items ?? []) as Array<Record<string, unknown>>)
      .map(inv => ({
        number: String(inv.invoice_number || ''),
        title: String(inv.customer_name || '') || undefined,
        hint: String(inv.status || '').replace(/_/g, ' ') || undefined,
      }))
      .filter(s => s.number),
    [previewDocSuggestions],
  )

  // POS-specific settings (stored per vendor on the server; shared by every terminal)
  const { data: serverPosSettings } = usePosReceiptSettings()
  const savePosReceiptSettings = useSavePosReceiptSettings()
  const [posSettings, setPosSettings] = useState<Partial<InvoiceSettings>>({})
  // Copy server values into the editor when they arrive / after a save (never on focus: refetch is off).
  useEffect(() => {
    if (!serverPosSettings) return
    const next = { ...serverPosSettings }
    if (next.template) next.template = normalizeInvoiceTemplateId(next.template)
    const pages = (next.template_pages_html || '').trim()
    if (pages && countOfferPages(pages) <= 1) next.template_pages_html = ''
    setPosSettings(next)
  }, [serverPosSettings])
  const [posPreviewHtml, setPosPreviewHtml] = useState('')
  const [posPreviewPagesHtml, setPosPreviewPagesHtml] = useState('')
  const posPreviewPagesHtmlRef = useRef('')
  posPreviewPagesHtmlRef.current = posPreviewPagesHtml
  const posMerged = (): InvoiceSettings => ({ ...DEFAULT_INVOICE_SETTINGS, ...settings, ...posSettings })

  const setPos = <K extends keyof InvoiceSettings>(k: K, v: InvoiceSettings[K]) => {
    setPosSettings(prev => {
      const next = { ...prev, [k]: v }
      if (k !== 'template_pages_html' && prev.template_pages_html) next.template_pages_html = ''
      return next
    })
    if (k !== 'template_pages_html') setPosPreviewPagesHtml('')
  }

  const selectPosTemplate = useCallback((id: InvoiceTemplateId) => {
    setPosPreviewPagesHtml('')
    setPosSettings(prev => ({ ...prev, template: id, template_pages_html: '' }))
  }, [])

  // Load settings from API
  useEffect(() => {
    const base = isQuotationMode ? DEFAULT_QUOTATION_SETTINGS : DEFAULT_INVOICE_SETTINGS
    if (rawSettings && Object.keys(rawSettings).length > 0) {
      const merged = { ...base, ...(rawSettings as Partial<InvoiceSettings>) }
      merged.template = normalizeInvoiceTemplateId(merged.template)
      if (merged.show_amount_in_words !== false
        && merged.template === REFERENCE_GST_TEMPLATE_ID
        && !merged.amount_in_words_position) {
        merged.amount_in_words_position = 'footer'
        merged.amount_in_words_label = merged.amount_in_words_label || 'Total Amount (in words)'
      }
      // Single-page editor snapshots freeze outdated generator HTML (wrong columns,
      // wrong template). Drop them on load so the live template always applies.
      const pages = (merged.template_pages_html || '').trim()
      if (pages && countOfferPages(pages) <= 1) {
        merged.template_pages_html = ''
      }
      setSettings(merged)
      setPreviewPagesHtml(merged.template_pages_html || '')
    } else {
      // Nothing saved yet for this document type: always fall back to *its* defaults so
      // switching between /invoices/templates and /quotations/templates never leaks state.
      setSettings({ ...base })
      setPreviewPagesHtml('')
    }
  }, [rawSettings, isQuotationMode])

  useEffect(() => {
    setPosPreviewPagesHtml(posSettings.template_pages_html || '')
  }, [posSettings.template_pages_html])

  const vendorLogo = vendor?.logo_url || ''
  const vendorWebsiteFallback = resolveVendorWebsiteFallback(vendor)
  const logoUrl = resolveInvoiceTemplateLogoPath(settings, vendorLogo, vendor?.slug ?? null)
  const logoShape = settings.logo_shape ?? 'rounded'
  const logoPreviewClass = LOGO_SHAPE_PREVIEW_CLASS[logoShape]

  const enrichSampleDoc = useCallback((base: typeof SAMPLE_INVOICE) => {
    const useReferenceSample =
      !isQuotationMode
      && settings.template === REFERENCE_GST_TEMPLATE_ID
      && !previewSampleOverrides
    const merged = {
      ...base,
      ...(useReferenceSample ? REFERENCE_GST_PREVIEW_SAMPLE : {}),
      ...(previewSampleOverrides || {}),
    }
    const useLiveVendor = Boolean(vendor)
    const vendorGstin = String(vendor?.gstin || '').trim()
    const vendorPan =
      String(vendor?.pan_number || '').trim().toUpperCase()
      || panFromGstin(vendorGstin)
      || (useLiveVendor ? '' : String(merged.vendor_pan || ''))
    return {
      ...merged,
      vendor_name: vendor?.business_name || merged.vendor_name,
      vendor_gstin: vendorGstin || (useLiveVendor ? '' : merged.vendor_gstin),
      vendor_pan: vendorPan,
      vendor_phone: vendor?.primary_phone || (useLiveVendor ? '' : merged.vendor_phone),
      vendor_email: vendor?.primary_email || (useLiveVendor ? '' : merged.vendor_email),
      vendor_address: vendor?.street_address
        ? { street: vendor.street_address, city: vendor.city || '', state: vendor.state || '', postal_code: vendor.postal_code || '' }
        : merged.vendor_address,
      vendor_logo_url: vendorLogo,
      vendor_slug: vendor?.slug,
      vendor_website_url: settings.website_url?.trim() || vendorWebsiteFallback,
      terms_and_conditions: settings.default_terms || merged.terms_and_conditions,
    }
  }, [previewSampleOverrides, vendor, vendorLogo, vendorWebsiteFallback, settings.default_terms, settings.website_url, settings.template, isQuotationMode])

  const importCatalogIntoPreview = useCallback(() => {
    if (!previewCatalog.length) {
      toast.error('Add products or services in your catalog first')
      return
    }
    setPreviewPagesHtml('')
    setPreviewSampleOverrides(previewLinesFromCatalog(previewCatalog))
    setPreviewCopiedFrom(null)
    toast.success(`Preview shows ${Math.min(previewCatalog.length, 6)} catalog line(s)`)
  }, [previewCatalog])

  const applyGstReferenceWithCatalog = useCallback(() => {
    setPreviewPagesHtml('')
    setPreviewSampleOverrides(null)
    setSettings(prev => applyProfessionalInvoicePreset(prev))
    if (previewCatalog.length) {
      setPreviewSampleOverrides(previewLinesFromCatalog(previewCatalog))
      setPreviewCopiedFrom(null)
      toast.success('Professional template applied with your catalog lines — review and Save Template')
    } else {
      toast.success('Professional template applied — use Import products or copy an invoice # for sample lines')
    }
  }, [previewCatalog])

  const copyExistingDocIntoPreview = useCallback(async (number: string) => {
    setPreviewCopyLoading(true)
    try {
      const inv = await vendorApi.lookupSalesInvoice(
        number,
        isQuotationMode ? 'estimate' : 'invoice',
      )
      setPreviewPagesHtml('')
      setPreviewSampleOverrides(previewOverridesFromInvoice(inv as Record<string, unknown>))
      setPreviewCopiedFrom(number)
      toast.success(`Preview copied from ${number}`)
    } catch (err) {
      toast.error(extractApiError(err, 'Could not load that document'))
    } finally {
      setPreviewCopyLoading(false)
    }
  }, [isQuotationMode])

  const resetPreviewSample = useCallback(() => {
    setPreviewSampleOverrides(null)
    setPreviewCopiedFrom(null)
    setPreviewPagesHtml('')
    toast.success('Preview sample reset')
  }, [])

  // Regenerate document preview whenever settings change (embed logo/sig/QR with auth fetch).
  useEffect(() => {
    let cancelled = false
    const sampleBase = isQuotationMode ? SAMPLE_QUOTATION : SAMPLE_INVOICE
    const sampleData = enrichSampleDoc(sampleBase)
    const run = async () => {
      setPreviewAssetsLoading(true)
      try {
        const stored = (previewPagesHtmlRef.current || settings.template_pages_html || '').trim()
        const generated = await buildInvoicePreviewHtml(sampleData, settings, window.location.origin, {
          mergeEditable: true,
          templatePagesHtmlOverride: stored || undefined,
        })
        if (cancelled) return
        setPreviewHtml(generated)
      } catch {
        if (cancelled) return
        try {
          const stored = (previewPagesHtmlRef.current || settings.template_pages_html || '').trim()
          const fallback = await buildInvoicePreviewHtml(sampleData, settings, window.location.origin, {
            mergeEditable: true,
            templatePagesHtmlOverride: stored || undefined,
          })
          setPreviewHtml(fallback)
        } catch {
          /* keep last good previewHtml on transient fetch/generate errors */
        }
      } finally {
        if (!cancelled) setPreviewAssetsLoading(false)
      }
    }
    void run()
    return () => { cancelled = true }
  }, [settings, enrichSampleDoc, isQuotationMode])

  // Regenerate POS preview whenever posSettings change
  useEffect(() => {
    let cancelled = false
    const pm = posMerged()
    const sampleData = {
      ...enrichSampleDoc(SAMPLE_INVOICE),
      invoice_number: 'POS-000042',
      vendor_website_url: pm.website_url?.trim() || vendorWebsiteFallback,
      customer_name: 'Walk-in Customer',
      notes: 'POS Transaction: POS-000042',
    }
    const run = async () => {
      try {
        const stored = (posPreviewPagesHtmlRef.current || pm.template_pages_html || '').trim()
        const generated = await buildInvoicePreviewHtml(sampleData, pm, window.location.origin, {
          mergeEditable: true,
          templatePagesHtmlOverride: stored || undefined,
        })
        if (cancelled) return
        setPosPreviewHtml(generated)
      } catch {
        /* keep last good posPreviewHtml */
      }
    }
    void run()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posSettings, settings, enrichSampleDoc, vendorWebsiteFallback])

  const set = useCallback(<K extends keyof InvoiceSettings>(key: K, value: InvoiceSettings[K]) => {
    // Any Design/Content change must drop a frozen single-page snapshot, otherwise
    // the editable preview keeps showing the old generated HTML.
    setSettings(prev => {
      let next: InvoiceSettings = { ...prev, [key]: value }
      if (key !== 'template_pages_html' && key !== 'layout_sections') {
        next = alignLayoutSectionsWithDisplayOptions(next)
      }
      if (key !== 'template_pages_html' && prev.template_pages_html) {
        next.template_pages_html = ''
      }
      return next
    })
    if (key !== 'template_pages_html') setPreviewPagesHtml('')
  }, [])

  const setAmountInWords = useCallback((enabled: boolean) => {
    setSettings(prev => {
      let next: InvoiceSettings = { ...prev, show_amount_in_words: enabled }
      if (enabled) {
        if (prev.template === REFERENCE_GST_TEMPLATE_ID) {
          next.amount_in_words_position = 'footer'
          next.amount_in_words_label = prev.amount_in_words_label || 'Total Amount (in words)'
          next.amount_in_words_trailing_only = false
        } else if (!prev.amount_in_words_position) {
          next.amount_in_words_position = 'totals'
        }
      }
      next = alignLayoutSectionsWithDisplayOptions(next)
      if (prev.template_pages_html) next.template_pages_html = ''
      return next
    })
    setPreviewPagesHtml('')
  }, [])

  /** Switching layout must drop the editable preview snapshot or the old HTML stays frozen. */
  const selectTemplate = useCallback((id: InvoiceTemplateId) => {
    setPreviewPagesHtml('')
    setSettings(prev => ({ ...prev, template: id, template_pages_html: '' }))
  }, [])

  const handlePreviewPagesChange = useCallback((html: string, commit?: boolean) => {
    if (!commit) return
    setPreviewPagesHtml(html)
    setSettings(prev => ({ ...prev, template_pages_html: html }))
  }, [])

  const handlePosPreviewPagesChange = useCallback((html: string, commit?: boolean) => {
    if (!commit) return
    setPosPreviewPagesHtml(html)
    setPosSettings(prev => ({ ...prev, template_pages_html: html }))
  }, [])

  const invoicePageCount = countOfferPages(previewPagesHtml || settings.template_pages_html || '')
  const posPageCount = countOfferPages(posPreviewPagesHtml || posMerged().template_pages_html || '')

  const vendorAddressStr = vendor?.street_address
    ? [vendor.street_address, vendor.city, vendor.state, vendor.postal_code].filter(Boolean).join(', ')
    : ''

  const createInvoiceBlankPage = useCallback((nextPage: number) => {
    return createBlankInvoiceContinuationPage({
      pageNumber: nextPage,
      settings,
      vendorName: vendor?.business_name,
      vendorGstin: vendor?.gstin ?? undefined,
      vendorAddress: vendorAddressStr,
      logoUrl,
      docKind: isQuotationMode ? 'quotation' : 'invoice',
      paperSize: settings.paper_size,
    })
  }, [settings, vendor, vendorAddressStr, logoUrl, isQuotationMode])

  const createPosBlankPage = useCallback((nextPage: number) => {
    const pm = { ...DEFAULT_INVOICE_SETTINGS, ...settings, ...posSettings }
    return createBlankInvoiceContinuationPage({
      pageNumber: nextPage,
      settings: pm,
      vendorName: vendor?.business_name,
      vendorGstin: vendor?.gstin ?? undefined,
      vendorAddress: vendorAddressStr,
      logoUrl: resolveInvoiceTemplateLogoPath(pm, vendorLogo, vendor?.slug ?? null),
      docKind: 'receipt',
      paperSize: pm.paper_size,
    })
  }, [settings, posSettings, vendor, vendorAddressStr, vendorLogo])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await updateSettings.mutateAsync(settings as unknown as Record<string, unknown>)
    } finally {
      setIsSaving(false)
    }
  }

  const handlePosSave = async () => {
    try {
      await savePosReceiptSettings.mutateAsync(posSettings)
      toast.success('POS receipt template saved!')
    } catch { /* error toast shown by the mutation */ }
  }

  const handlePosReset = async () => {
    try {
      await savePosReceiptSettings.mutateAsync({})
      setPosSettings({})
      toast.success('POS template reset to match invoice settings')
    } catch { /* error toast shown by the mutation */ }
  }

  const removeLogo = () => {
    set('logo_url', '')
    toast.success('Logo removed from invoice template')
  }

  // Template images are uploaded as files (never inlined as base64 in the settings) and only become
  // part of the saved template when the user presses Save. The company logo is not touched.
  const uploadLogo = async (file: File) => {
    try {
      const { url } = await uploadAsset.mutateAsync({ kind: 'logo', file })
      // Fresh canvas: drop inline preview edits / copied sample so the layout + new logo show again.
      setPreviewSampleOverrides(null)
      setPreviewCopiedFrom(null)
      setPreviewPagesHtml('')
      setSettings(prev => ({
        ...prev,
        logo_url: url,
        template_pages_html: '',
      }))
      toast.success('Logo uploaded — preview reset to a clean template. Save when finished.')
    } catch { /* error toast shown by the mutation */ }
  }

  const applySignatureUpload = async (file: File) => {
    const { url } = await uploadAsset.mutateAsync({ kind: 'signature', file })
    set('signature_url', url)
    toast.success('Signature added — click Save to apply')
  }

  // A drawn signature arrives as a PNG file from the canvas, so it takes the same upload path.
  const applyDrawnSignatureSave = applySignatureUpload

  const applyQrDataUrl = async (file: File) => {
    const { url } = await uploadAsset.mutateAsync({ kind: 'qr', file })
    set('qr_code_url', url)
  }

  const applyPosQrDataUrl = async (file: File) => {
    const { url } = await uploadAsset.mutateAsync({ kind: 'qr', file })
    setPos('qr_code_url', url)
  }

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-gray-300" /></div>
  }

  return (
    <div className="space-y-0">
      {/* Top bar */}
      <div className="flex items-center justify-between pb-4 border-b mb-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(isQuotationMode ? '/quotations' : '/invoices')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">{isQuotationMode ? 'Quotation Templates' : 'Invoice Settings'}</h1>
            <p className="text-xs text-gray-500">
              {isQuotationMode
                ? 'Customise quotation print and PDF templates — layout, branding, and content'
                : 'Customise how your invoices look and what they include'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!isQuotationMode ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!window.confirm(activeTab === 'pos'
                    ? 'Reset the POS receipt template to match your invoice settings?'
                    : 'Reset all invoice settings to defaults? Unsaved changes will be lost.')) return
                  if (activeTab === 'pos') handlePosReset()
                  else setSettings({ ...DEFAULT_INVOICE_SETTINGS })
                }}
                className="h-9 min-w-[5.5rem] gap-1.5 text-xs text-gray-600"
                title={activeTab === 'pos' ? 'Reset POS template to match invoice settings' : 'Reset all settings to defaults'}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                Reset
              </Button>
            <div className="flex rounded-lg border bg-gray-50 p-0.5 gap-0.5">
              <button
                onClick={() => setActiveTab('invoice')}
                  className={`flex h-9 items-center gap-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'invoice' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> Customer Invoice
              </button>
              <button
                onClick={() => setActiveTab('pos')}
                  className={`flex h-9 items-center gap-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'pos' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" /> POS Receipt
              </button>
            </div>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!window.confirm('Reset all quotation settings to defaults? Unsaved changes will be lost.')) return
                setSettings({ ...DEFAULT_QUOTATION_SETTINGS })
              }}
              className="gap-1.5 text-xs text-gray-600"
              title="Reset all settings to defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          )}

          <Button
            onClick={!isQuotationMode && activeTab === 'pos' ? handlePosSave : handleSave}
            disabled={(isSaving && (isQuotationMode || activeTab === 'invoice')) || (!isQuotationMode && activeTab === 'pos' && savePosReceiptSettings.isPending)}
            className="h-9 min-w-[9.5rem] gap-2 bg-primary hover:bg-primary/90"
            title={!isQuotationMode && activeTab === 'pos' ? 'Save POS receipt template' : undefined}
          >
            {(isSaving && (isQuotationMode || activeTab === 'invoice')) || (!isQuotationMode && activeTab === 'pos' && savePosReceiptSettings.isPending) ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4 shrink-0" />
            )}
            {isQuotationMode ? 'Save Templates' : 'Save Template'}
              </Button>
        </div>
      </div>

      {/* ── POS Receipt Tab ─────────────────────────────────────── */}
      {!isQuotationMode && activeTab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6">
          <InvoiceDocumentPreview
            html={posPreviewHtml}
            title="POS Preview"
            paperSize={posMerged().paper_size}
            templateId={posMerged().template}
            onTemplateChange={selectPosTemplate}
            pageCount={posPageCount}
            onPagesChange={handlePosPreviewPagesChange}
            createBlankPage={createPosBlankPage}
          />

          {/* Right: POS-specific controls */}
          <div className="space-y-3">
            <div className="rounded-xl border bg-blue-50 border-blue-100 px-4 py-2.5 text-xs text-blue-700 leading-relaxed">
              <strong>POS Receipt</strong> settings override the Customer Invoice template only for POS transactions.
            </div>

            {/* ── POS Tab bar ── */}
            <div className="flex gap-0.5 bg-gray-100 rounded-xl p-1">
              {([
                { id: 'design',  label: 'Design',  icon: Palette },
                { id: 'content', label: 'Content', icon: ToggleLeft },
                { id: 'export',  label: 'Export',  icon: FileOutput },
              ] as { id: typeof posTab; label: string; icon: React.ElementType }[]).map(t => (
                <button
                  key={t.id}
                  onClick={() => setPosTab(t.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-all ${
                    posTab === t.id
                      ? 'bg-white shadow text-blue-700 border border-blue-100'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* ── POS DESIGN tab ── */}
            {posTab === 'design' && <>
            {/* ── Template + Layout Editor side-by-side ── */}
            <AccordionSection title="Template" badge={templateLabelFor(posMerged().template)} defaultOpen>
              <div className="flex gap-3">
                <TemplateThemeGrid
                  selectedId={posMerged().template}
                  accentColor={posMerged().color}
                  onSelect={selectPosTemplate}
                />

                {/* Layout Editor - right panel within Template */}
                <div className="w-44 shrink-0 border-l pl-3 space-y-3">
                  <div>
                    <SectionLabel className="mb-1.5">Font Size</SectionLabel>
                    <div className="flex gap-1">
                      {([{ id: 'sm', label: 'S' }, { id: 'md', label: 'M' }, { id: 'lg', label: 'L' }] as { id: 'sm' | 'md' | 'lg'; label: string }[]).map(o => (
                        <button key={o.id} onClick={() => setPos('font_size_scale', o.id)}
                          className={`flex-1 py-1.5 text-xs font-bold rounded border-2 transition-all ${(posMerged().font_size_scale ?? 'md') === o.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <SectionLabel className="mb-1">Section Order</SectionLabel>
                    <p className="text-xs text-gray-400 mb-1.5 leading-tight">Drag to reorder · eye to hide</p>
                    {(posMerged().layout_sections ?? DEFAULT_LAYOUT_SECTIONS.map(s => ({ ...s }))).map((s, idx, arr) => (
                      <div key={s.id}
                        draggable
                        onDragStart={e => { e.dataTransfer.setData('text/plain', s.id); (e.currentTarget as HTMLDivElement).classList.add('opacity-40') }}
                        onDragEnd={e => (e.currentTarget as HTMLDivElement).classList.remove('opacity-40')}
                        onDragOver={e => e.preventDefault()}
                        onDrop={e => {
                          e.preventDefault()
                          const fromId = e.dataTransfer.getData('text/plain')
                          const sections = arr.slice()
                          const from = sections.findIndex(x => x.id === fromId)
                          const to   = sections.findIndex(x => x.id === s.id)
                          const [moved] = sections.splice(from, 1)
                          sections.splice(to, 0, moved)
                          setPos('layout_sections', sections)
                        }}
                        className={`flex items-center gap-1 py-1 px-1.5 rounded mb-0.5 cursor-grab border transition-colors ${s.visible ? 'border-gray-100 hover:border-gray-200 bg-white' : 'border-transparent opacity-40'}`}
                      >
                        <GripVertical className="w-3 h-3 text-gray-300 shrink-0" />
                        <span className={`flex-1 text-xs truncate ${s.visible ? 'text-gray-700' : 'text-gray-400 line-through'}`}>{s.label}</span>
                        <button onClick={() => setPos('layout_sections', arr.map(x => x.id === s.id ? { ...x, visible: !x.visible } : x))}
                          className="shrink-0 text-gray-300 hover:text-blue-500 transition-colors">
                          {s.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      </div>
                    ))}
                    <button onClick={() => setPos('layout_sections', DEFAULT_LAYOUT_SECTIONS.map(d => ({ ...d })))}
                      className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5 mt-1">
                      <RotateCcw className="w-2.5 h-2.5" /> Reset order
                    </button>
                  </div>
                </div>
              </div>
            </AccordionSection>

            {/* ── Paper Size + Colour side-by-side ── */}
            <div className="grid grid-cols-2 gap-3">
              <AccordionSection title="Paper Size" defaultOpen>
                <div className="space-y-1.5">
                  {PAPER_SIZES.map(ps => (
                    <button key={ps.id} onClick={() => setPos('paper_size', ps.id as PaperSize)}
                      className={`w-full flex items-center gap-2 rounded-lg border-2 px-2 py-1.5 text-left transition-all ${posMerged().paper_size === ps.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <div className={`w-5 shrink-0 rounded border ${ps.id === 'A4' ? 'h-7' : 'h-3.5'} ${posMerged().paper_size === ps.id ? 'border-blue-400 bg-blue-100' : 'border-gray-300 bg-gray-50'}`} />
                      <div className="min-w-0">
                        <p className="text-xs font-medium leading-tight text-gray-800">{ps.label}</p>
                        <p className="text-xs text-gray-400 leading-tight truncate">{ps.sub}</p>
                      </div>
                      {posMerged().paper_size === ps.id && <Check className="w-3 h-3 text-blue-500 ml-auto shrink-0" />}
                    </button>
                  ))}
                </div>
              </AccordionSection>

              <AccordionSection title="Colour">
                <InvoiceAccentColorPicker
                  value={posMerged().color}
                  onChange={c => setPos('color', c)}
                />
              </AccordionSection>
            </div>

            </>}

            {/* ── POS CONTENT tab ── */}
            {posTab === 'content' && <>
            <WebsiteUrlSettings
              settings={posMerged()}
              set={(k, v) => setPos(k, v)}
              vendorWebsiteFallback={vendorWebsiteFallback}
            />
            <DocumentNumberingSettings
              settings={posMerged()}
              set={(k, v) => setPos(k, v)}
              defaultPrefix="RCT"
              documentLabel="receipt"
            />
            {/* ── POS: Discounts ── */}
            <AccordionSection title="Discounts" defaultOpen>
              <ToggleRow
                label="Show discount on receipt"
                hint="Adds a discount column in line items and/or a summary row in totals"
                checked={posMerged().show_discount ?? false}
                onChange={v => setPos('show_discount', v)}
              />
              {(posMerged().show_discount ?? false) && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div>
                    <Label className="text-xs text-gray-500 mb-1.5 block">Discount Display</Label>
                    <div className="flex gap-1.5">
                      {([
                        { id: 'column',  label: 'Column' },
                        { id: 'summary', label: 'Summary' },
                        { id: 'both',    label: 'Both' },
                      ] as { id: 'column' | 'summary' | 'both'; label: string }[]).map(o => (
                        <button key={o.id} onClick={() => setPos('discount_display', o.id)}
                          className={`flex-1 text-xs py-1.5 rounded border-2 transition-colors ${(posMerged().discount_display ?? 'both') === o.id ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold' : 'border-gray-200 text-gray-500'}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Discount Label</Label>
                    <Input className="mt-0.5 text-sm h-8" placeholder="Discount"
                      value={posMerged().discount_label || ''}
                      onChange={e => setPos('discount_label', e.target.value)} />
                  </div>
                </div>
              )}
            </AccordionSection>

            {/* ── POS: Tax ── */}
            <AccordionSection title="Tax">
              <ToggleRow label="Show tax breakdown (CGST / SGST / IGST)" hint="When off, shows a single combined tax row"
                checked={posMerged().show_tax_breakdown} onChange={v => setPos('show_tax_breakdown', v)} />
              <ToggleRow label="Show taxable amount row" hint="Displays subtotal-after-discount before tax"
                checked={posMerged().show_taxable_amount ?? false} onChange={v => setPos('show_taxable_amount', v)} />
              <ToggleRow label="Show round-off" hint="Displays the rounding adjustment row in totals"
                checked={posMerged().show_round_off ?? true} onChange={v => setPos('show_round_off', v)} />
              <ToggleRow
                label="Show amount in words"
                hint="Prints total in Indian English words on the receipt"
                checked={posMerged().show_amount_in_words ?? false}
                onChange={v => setPos('show_amount_in_words', v)}
              />
              <ToggleRow label="Show tax-inclusive note" hint='Adds "All prices inclusive of taxes" note'
                checked={posMerged().show_tax_inclusive_note ?? false} onChange={v => setPos('show_tax_inclusive_note', v)} />
              <div className="pt-3 border-t border-gray-100 space-y-2">
                <SectionLabel>Custom Tax Labels</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'tax_label',  label: 'Combined Tax', placeholder: 'Tax'  },
                    { key: 'cgst_label', label: 'CGST Label',   placeholder: 'CGST' },
                    { key: 'sgst_label', label: 'SGST Label',   placeholder: 'SGST' },
                    { key: 'igst_label', label: 'IGST Label',   placeholder: 'IGST' },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <Label className="text-xs text-gray-500">{label}</Label>
                      <Input className="mt-0.5 text-sm h-8" placeholder={placeholder}
                        value={(posMerged()[key as keyof InvoiceSettings] as string) || ''}
                        onChange={e => setPos(key as keyof InvoiceSettings, e.target.value as never)} />
                    </div>
                  ))}
                </div>
              </div>
            </AccordionSection>

            {/* ── Watermark ── */}
            <AccordionSection title="Document Stamp / Watermark">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['', 'ORIGINAL', 'DUPLICATE', 'COPY', 'DRAFT', 'CANCELLED'].map(w => (
                  <button key={w} onClick={() => setPos('watermark', w)}
                    className={`text-xs px-2 py-0.5 rounded border transition-colors ${(posMerged().watermark ?? '') === w ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                    {w === '' ? 'None' : w}
                  </button>
                ))}
              </div>
              <Input className="text-sm h-8 mb-3" placeholder="Custom text (e.g. CONFIDENTIAL)"
                value={posMerged().watermark || ''} onChange={e => setPos('watermark', e.target.value.toUpperCase())} maxLength={20} />

              {posMerged().watermark && (
                <div className="space-y-2.5 pt-2.5 border-t border-gray-100">
                  <div>
                    <Label className="text-xs text-gray-500 mb-1.5 block">Position</Label>
                    <div className="flex gap-1.5">
                      {([
                        { id: 'top',      label: '▲ Top' },
                        { id: 'bottom',   label: '▼ Bottom' },
                        { id: 'diagonal', label: '⤢ Diagonal' },
                      ] as { id: 'top' | 'bottom' | 'diagonal'; label: string }[]).map(p => (
                        <button key={p.id} onClick={() => setPos('watermark_position', p.id)}
                          className={`flex-1 text-xs py-1.5 rounded border transition-colors ${(posMerged().watermark_position ?? 'diagonal') === p.id ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1.5 block">Font Size</Label>
                    <div className="flex gap-1.5">
                      {([{ id: 'sm', label: 'Small' }, { id: 'md', label: 'Medium' }, { id: 'lg', label: 'Large' }] as { id: 'sm' | 'md' | 'lg'; label: string }[]).map(s => (
                        <button key={s.id} onClick={() => setPos('watermark_size', s.id)}
                          className={`flex-1 text-xs py-1.5 rounded border transition-colors ${(posMerged().watermark_size ?? 'md') === s.id ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <Label className="text-xs text-gray-500">Opacity</Label>
                      <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {Math.round((posMerged().watermark_opacity ?? ((posMerged().watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18)) * 100)}%
                      </span>
                    </div>
                    <div className="flex gap-1.5 mb-1.5">
                      {[{ label: 'Subtle', val: (posMerged().watermark_position ?? 'diagonal') === 'diagonal' ? 0.05 : 0.1 },
                        { label: 'Normal', val: (posMerged().watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18 },
                        { label: 'Bold',   val: (posMerged().watermark_position ?? 'diagonal') === 'diagonal' ? 0.15 : 0.35 }].map(o => (
                        <button key={o.label} onClick={() => setPos('watermark_opacity', o.val)}
                          className={`flex-1 text-xs py-0.5 rounded border transition-colors ${(posMerged().watermark_opacity ?? -1) === o.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                    <input type="range" min={0.02} max={0.6} step={0.01}
                      value={posMerged().watermark_opacity ?? ((posMerged().watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18)}
                      onChange={e => setPos('watermark_opacity', Number(e.target.value))}
                      className="w-full accent-blue-600" />
                  </div>
                </div>
              )}
            </AccordionSection>

            {/* ── POS: QR Code ── */}
            <AccordionSection title="QR Code" badge="Print on receipt">
              <ToggleRow
                label="Print QR code on receipt"
                hint="The QR code appears in the footer next to the signature"
                checked={posMerged().show_qr_code ?? false}
                onChange={v => setPos('show_qr_code', v)}
              />
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  {posMerged().qr_code_url ? (
                    <SingleImagePreview
                      url={posMerged().qr_code_url!}
                      alt="QR Code"
                      className="shrink-0 rounded-lg"
                      imgClassName="w-20 h-20 object-contain border rounded-lg p-1 bg-white"
                      editable
                      onSave={applyPosQrDataUrl}
                    >
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setPos('qr_code_url', '') }}
                        className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </SingleImagePreview>
                  ) : (
                    <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center gap-1 shrink-0 bg-gray-50">
                      <QrCode className="w-6 h-6 text-gray-300" />
                      <span className="text-xs text-gray-400">QR Code</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      id="pos-qr-upload"
                      onChange={e => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        applyPosQrDataUrl(file).catch(() => { /* toast shown by mutation */ })
                        e.target.value = ''
                      }}
                    />
                    <label htmlFor="pos-qr-upload">
                      <Button variant="outline" size="sm" className="gap-1.5 w-full cursor-pointer text-xs" asChild>
                        <span><Upload className="w-3 h-3" /> {posMerged().qr_code_url ? 'Change QR Code' : 'Upload QR Code'}</span>
                      </Button>
                    </label>
                    <p className="text-xs text-gray-400 leading-snug">
                      PNG, JPG, SVG, WebP · Max 2 MB<br />
                      Generate via any UPI / payment app
                    </p>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Label below QR code</Label>
                  <Input
                    className="mt-0.5 text-sm h-8"
                    placeholder="e.g. Scan to Pay, Scan to Verify"
                    value={posMerged().qr_code_label || ''}
                    onChange={e => setPos('qr_code_label', e.target.value)}
                  />
                </div>
                <div>
                  <Label className="text-xs text-gray-500 mb-1.5 block">Position on receipt</Label>
                  <div className="flex gap-1.5">
                    {([
                      { id: 'footer', label: '▼ Footer', hint: 'Next to signature at bottom' },
                      { id: 'header', label: '▲ Header', hint: 'Next to logo at top' },
                    ] as { id: 'footer' | 'header'; label: string; hint: string }[]).map(p => (
                      <button
                        key={p.id}
                        title={p.hint}
                        onClick={() => setPos('qr_code_position', p.id)}
                        className={`flex-1 text-xs py-1.5 rounded border transition-colors ${
                          (posMerged().qr_code_position ?? 'footer') === p.id
                            ? 'bg-primary text-white border-blue-600'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </AccordionSection>

            {/* ── POS: Display Options ── */}
            <div className="border rounded-xl overflow-hidden">
              <div className="px-3 py-2 bg-gray-50 border-b">
                <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">Display Options</span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-gray-100 p-px">
                {([
                  { label: 'Logo',                  key: 'show_logo',             val: posMerged().show_logo },
                  { label: 'Copy Label (Original…)', key: 'show_copy_label',       val: posMerged().show_copy_label ?? true },
                  { label: 'Vendor Address',         key: 'show_vendor_address',   val: posMerged().show_vendor_address ?? true },
                  { label: 'Website URL',            key: 'show_url',              val: posMerged().show_url ?? false },
                  { label: 'GSTIN (vendor + customer)', key: 'show_gstin',         val: posMerged().show_gstin },
                  { label: 'Financial Year (F.Y.)',  key: 'show_financial_year',   val: posMerged().show_financial_year ?? true },
                  { label: 'Due Date',               key: 'show_due_date',         val: posMerged().show_due_date ?? true },
                  { label: 'Booking / Ref. No.',     key: 'show_booking_number',   val: posMerged().show_booking_number ?? true },
                  { label: 'Customer / Bill To',     key: 'show_customer_address', val: posMerged().show_customer_address ?? true },
                  { label: 'Customer Phone',         key: 'show_phone',            val: posMerged().show_phone },
                  { label: 'Customer Email',         key: 'show_customer_email',   val: posMerged().show_customer_email ?? true },
                  { label: 'Item Description',       key: 'show_description',      val: posMerged().show_description },
                  { label: 'Item Number (#)',         key: 'show_item_numbers',     val: posMerged().show_item_numbers ?? false },
                  { label: 'HSN / SAC Code',         key: 'show_hsn',              val: posMerged().show_hsn },
                  { label: 'Discount Column',        key: 'show_discount',         val: posMerged().show_discount ?? false },
                  { label: 'Product Images',         key: 'show_product_images',   val: posMerged().show_product_images ?? false },
                  { label: 'Tax Breakdown',          key: 'show_tax_breakdown',    val: posMerged().show_tax_breakdown },
                  { label: 'Amount Paid',            key: 'show_amount_paid',      val: posMerged().show_amount_paid ?? true },
                  { label: 'Balance Due',            key: 'show_balance_due',      val: posMerged().show_balance_due ?? true },
                  { label: 'Signature',              key: 'show_signature',        val: posMerged().show_signature },
                  { label: 'Bank Details',           key: 'show_bank_details',     val: posMerged().show_bank_details },
                  { label: 'Shipping Address',       key: 'show_shipping_address', val: posMerged().show_shipping_address },
                  { label: 'Place of Supply',        key: 'show_place_of_supply',  val: posMerged().show_place_of_supply },
                  { label: 'Payment Terms',          key: 'show_payment_terms',    val: posMerged().show_payment_terms ?? true },
                  { label: 'Notes',                  key: 'show_notes',            val: posMerged().show_notes },
                  { label: 'Legal Footer Line',      key: 'show_legal_note',       val: posMerged().show_legal_note ?? true },
                ] as { label: string; key: string; val: boolean }[]).map(({ label, key, val }) => (
                  <button
                    key={key}
                    onClick={() => setPos(key as keyof InvoiceSettings, !val as never)}
                    className={`flex items-center justify-between px-3 py-2 text-left transition-colors bg-white hover:bg-gray-50 ${val ? '' : 'opacity-60'}`}
                  >
                    <span className="text-xs text-gray-700 leading-tight">{label}</span>
                    <span className={`ml-2 shrink-0 w-8 h-4 rounded-full relative border transition-colors ${val ? 'border-transparent bg-primary' : 'border-gray-300 bg-gray-200 dark:border-gray-500 dark:bg-gray-600'}`}>
                      <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${val ? 'left-4' : 'left-0.5'}`} />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            </>}

            {/* ── POS EXPORT tab ── */}
            {posTab === 'export' && <>
            {/* ── PDF Layout (POS) ── */}
            <AccordionSection title="PDF Download Layout" defaultOpen>
              <div className="space-y-4">
                <div className="flex gap-3 items-start">
                  <MarginPreview margin={posMerged().pdf_margin ?? 5} orientation={posMerged().pdf_orientation ?? 'portrait'} />
                  <div className="flex-1 space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-gray-600 font-medium">Page Margin</Label>
                      <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{posMerged().pdf_margin ?? 5} mm</span>
                    </div>
                    <div className="flex gap-1 flex-wrap">
                      {[{ label: 'None', val: 0 }, { label: 'Compact', val: 3 }, { label: 'Standard', val: 5 }, { label: 'Relaxed', val: 10 }, { label: 'Wide', val: 15 }].map(p => (
                        <button key={p.val} onClick={() => setPos('pdf_margin', p.val)}
                          className={`text-xs px-2 py-0.5 rounded border transition-colors ${(posMerged().pdf_margin ?? 5) === p.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <input type="range" min={0} max={20} step={1} value={posMerged().pdf_margin ?? 5}
                      onChange={e => setPos('pdf_margin', Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Label className="text-xs text-gray-600 font-medium w-20 shrink-0">Orientation</Label>
                  <div className="flex gap-2">
                    {(['portrait', 'landscape'] as const).map(o => (
                      <button key={o} onClick={() => setPos('pdf_orientation', o)}
                        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${(posMerged().pdf_orientation ?? 'portrait') === o ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        <span>{o === 'portrait' ? '📄' : '📋'}</span>
                        <span className="capitalize">{o}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-gray-600 font-medium">Image Quality</Label>
                    <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{Math.round((posMerged().pdf_image_quality ?? 0.98) * 100)}%</span>
                  </div>
                  <div className="flex gap-1">
                    {[{ label: 'Low', val: 0.7 }, { label: 'Medium', val: 0.85 }, { label: 'High', val: 0.98 }].map(q => (
                      <button key={q.val} onClick={() => setPos('pdf_image_quality', q.val)}
                        className={`text-xs px-2 py-0.5 rounded border transition-colors ${(posMerged().pdf_image_quality ?? 0.98) === q.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <input type="range" min={0.5} max={1} step={0.01} value={posMerged().pdf_image_quality ?? 0.98}
                    onChange={e => setPos('pdf_image_quality', Number(e.target.value))} className="w-full accent-blue-600" />
                </div>
              </div>
            </AccordionSection>

            </>}

          </div>
        </div>
      )}

      {/* ── Customer Invoice Tab ─────────────────────────────────── */}
      {(isQuotationMode || activeTab === 'invoice') && (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6">
        <InvoiceDocumentPreview
          html={previewHtml}
          loading={previewAssetsLoading}
          title={isQuotationMode ? 'Quotation Preview' : (
            settings.template === REFERENCE_GST_TEMPLATE_ID ? 'Professional Invoice Preview' : 'Invoice Preview'
          )}
          paperSize={settings.paper_size}
          templateId={settings.template}
          onTemplateChange={selectTemplate}
          pageCount={invoicePageCount}
          onPagesChange={handlePreviewPagesChange}
          createBlankPage={createInvoiceBlankPage}
        />

        {/* Right: Settings Panel */}
        <div className="space-y-3">

          {/* ── Tab bar ── */}
          <div className="flex gap-0.5 bg-gray-100 rounded-xl p-1">
            {([
              { id: 'design',   label: 'Design',   icon: Palette },
              { id: 'branding', label: 'Branding',  icon: Building2 },
              { id: 'content',  label: 'Content',   icon: ToggleLeft },
              { id: 'export',   label: 'Export',    icon: FileOutput },
            ] as { id: typeof settingsTab; label: string; icon: React.ElementType }[]).map(t => (
              <button
                key={t.id}
                onClick={() => setSettingsTab(t.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-all ${
                  settingsTab === t.id
                    ? 'bg-white shadow text-blue-700 border border-blue-100'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <t.icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>

          {/* ── DESIGN tab ── */}
          {settingsTab === 'design' && <>
          {/* ── Themes + Layout Editor (side-by-side) ── */}
          <AccordionSection title="Themes" badge={templateLabelFor(settings.template)} defaultOpen>
            {!isQuotationMode ? (
              <div className="mb-3 rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-white p-3 space-y-2">
                <div>
                  <p className="text-xs font-semibold text-blue-900">Reference GST invoice (like your Infocomx / CAREATOR PDF)</p>
                  <p className="text-[10px] text-gray-600 mt-1 leading-snug">
                    Tax Compliance layout — logo, invoice meta bar, SERVICES table, bank details, CGST/SGST totals, amount in words, signature.
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1.5 border-blue-300 text-blue-800 hover:bg-blue-100" onClick={applyGstReferenceWithCatalog}>
                  <Package className="w-3.5 h-3.5" />
                  Apply layout + import products
                </Button>
              </div>
            ) : null}
            <div className="flex gap-3">
              <TemplateThemeGrid
                selectedId={settings.template}
                accentColor={settings.color}
                onSelect={selectTemplate}
              />

              {/* Layout Editor - right panel within Themes */}
              <div className="w-44 shrink-0 border-l pl-3 space-y-3">
                <div>
                  <SectionLabel className="mb-1.5">Font Size</SectionLabel>
                  <div className="flex gap-1">
                    {([{ id: 'sm', label: 'S' }, { id: 'md', label: 'M' }, { id: 'lg', label: 'L' }] as { id: 'sm' | 'md' | 'lg'; label: string }[]).map(o => (
                      <button key={o.id} onClick={() => set('font_size_scale', o.id)}
                        className={`flex-1 py-1.5 text-xs font-bold rounded border-2 transition-all ${(settings.font_size_scale ?? 'md') === o.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <SectionLabel className="mb-1">Section Order</SectionLabel>
                  <p className="text-xs text-gray-400 mb-1.5 leading-tight">Drag to reorder · eye to hide</p>
                  {(settings.layout_sections ?? DEFAULT_LAYOUT_SECTIONS.map(s => ({ ...s }))).map((s, idx, arr) => (
                    <div key={s.id}
                      draggable
                      onDragStart={e => { e.dataTransfer.setData('text/plain', s.id); (e.currentTarget as HTMLDivElement).classList.add('opacity-40') }}
                      onDragEnd={e => (e.currentTarget as HTMLDivElement).classList.remove('opacity-40')}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => {
                        e.preventDefault()
                        const fromId = e.dataTransfer.getData('text/plain')
                        const sections = arr.slice()
                        const from = sections.findIndex(x => x.id === fromId)
                        const to   = sections.findIndex(x => x.id === s.id)
                        const [moved] = sections.splice(from, 1)
                        sections.splice(to, 0, moved)
                        set('layout_sections', sections)
                      }}
                      className={`flex items-center gap-1 py-1 px-1.5 rounded mb-0.5 cursor-grab border transition-colors ${s.visible ? 'border-gray-100 hover:border-gray-200 bg-white' : 'border-transparent opacity-40'}`}
                    >
                      <GripVertical className="w-3 h-3 text-gray-300 shrink-0" />
                      <span className={`flex-1 text-xs truncate ${s.visible ? 'text-gray-700' : 'text-gray-400 line-through'}`}>{s.label}</span>
                      <button onClick={() => set('layout_sections', arr.map(x => x.id === s.id ? { ...x, visible: !x.visible } : x))}
                        className="shrink-0 text-gray-300 hover:text-blue-500 transition-colors">
                        {s.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                    </div>
                  ))}
                  <div className="mt-1 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => set('layout_sections', DEFAULT_LAYOUT_SECTIONS.map(d => ({ ...d })))}
                      className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5"
                    >
                      <RotateCcw className="w-2.5 h-2.5" /> Reset order
                    </button>
                    {!isQuotationMode && (
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          title="Recommended professional GST invoice — logo, meta bar, SERVICES, totals, amount in words."
                          onClick={() => {
                            setPreviewPagesHtml('')
                            setPreviewSampleOverrides(null)
                            setSettings(prev => applyProfessionalInvoicePreset(prev))
                            toast.success('Professional invoice template applied — add logo & bank, then Save Template')
                          }}
                          className="text-xs font-medium text-blue-700 hover:text-blue-900 flex items-center gap-0.5 text-left"
                        >
                          Use professional GST template (recommended)
                        </button>
                        <button
                          type="button"
                          title="Turns on every optional block on the current theme."
                          onClick={() => setSettings(prev => applyAllInvoiceComponentsPreset(prev))}
                          className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-0.5 text-left"
                        >
                          Enable all components (keep theme)
                        </button>
                      </div>
                    )}
                    <div className="mt-2 border-t border-gray-100 pt-2 space-y-1.5">
                      <SectionLabel className="text-[10px]">Preview data</SectionLabel>
                      <p className="text-[10px] text-gray-400 leading-snug">
                        Sample lines for the live preview only — not saved with the template.
                      </p>
                      <button
                        type="button"
                        onClick={importCatalogIntoPreview}
                        className="text-xs text-gray-700 hover:text-blue-700 flex items-center gap-1 text-left w-full"
                      >
                        <Package className="w-3 h-3 shrink-0" /> Import products
                      </button>
                      <CopyFromDocumentField
                        placeholder={isQuotationMode ? 'Copy quotation #' : 'Copy invoice #'}
                        onCopy={copyExistingDocIntoPreview}
                        loading={previewCopyLoading}
                        copiedFrom={previewCopiedFrom}
                        suggestions={previewCopySuggestions}
                        suggestionsLoading={previewDocsLoading}
                        triggerClassName="w-full justify-start h-8 text-xs gap-1 px-0 text-gray-700 hover:text-blue-700"
                      />
                      {previewSampleOverrides ? (
                        <button
                          type="button"
                          onClick={resetPreviewSample}
                          className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5"
                        >
                          <RotateCcw className="w-2.5 h-2.5" /> Reset sample
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </AccordionSection>

          {/* ── Paper Size + Theme Colour (side-by-side accordions) ── */}
          <div className="grid grid-cols-2 gap-3">
            <AccordionSection title="Paper Size" defaultOpen>
              <div className="space-y-1.5">
                {PAPER_SIZES.map(ps => (
                  <button key={ps.id} onClick={() => set('paper_size', ps.id)}
                    className={`w-full flex items-center gap-2 rounded-lg border-2 px-2 py-1.5 text-left transition-all ${settings.paper_size === ps.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <div className={`w-5 shrink-0 rounded border ${ps.id === 'A4' ? 'h-7' : 'h-3.5'} ${settings.paper_size === ps.id ? 'border-blue-400 bg-blue-100' : 'border-gray-300 bg-gray-50'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-medium leading-tight text-gray-800">{ps.label}</p>
                      <p className="text-xs text-gray-400 leading-tight truncate">{ps.sub}</p>
                    </div>
                    {settings.paper_size === ps.id && <Check className="w-3 h-3 text-blue-500 ml-auto shrink-0" />}
                  </button>
                ))}
              </div>
            </AccordionSection>

            <AccordionSection title="Colour" defaultOpen>
              <InvoiceAccentColorPicker
                value={settings.color}
                onChange={c => set('color', c)}
              />
            </AccordionSection>
          </div>

          </>}

          {/* ── BRANDING tab ── */}
          {settingsTab === 'branding' && <>
          {/* ── Company Logo ── */}
          <AccordionSection title="Company Logo" defaultOpen>
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <SingleImagePreview
                  url={logoUrl}
                  alt="Logo"
                  resolveUrl={resolveOriginPath}
                  className="shrink-0"
                  imgClassName={`h-12 w-12 max-w-[100px] border p-1 ${logoPreviewClass}`}
                  editable
                  onSave={uploadLogo}
                >
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removeLogo() }}
                    className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </SingleImagePreview>
              ) : (
                <div className={`h-12 w-12 border-2 border-dashed border-gray-300 flex items-center justify-center shrink-0 ${logoPreviewClass}`}>
                  <Building2 className="w-5 h-5 text-gray-300" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <ImageSourcePicker
                  title="Logo"
                  onFile={uploadLogo}
                  buttonLabel={logoUrl ? 'Change logo' : 'Upload logo'}
                  buttonVariant="outline"
                  buttonSize="sm"
                  buttonClassName="gap-1.5 w-full cursor-pointer text-xs"
                />
                <p className="text-xs text-gray-400 mt-1">PNG, JPG, SVG • Max 2 MB</p>
              </div>
            </div>
            <div className="mt-3">
              <SectionLabel className="mb-1.5">Logo shape</SectionLabel>
              <div className="flex flex-wrap gap-2">
                {LOGO_SHAPES.map(shape => (
                  <button
                    key={shape.id}
                    type="button"
                    title={shape.label}
                    aria-label={shape.label}
                    onClick={() => set('logo_shape', shape.id)}
                    className={`p-2 rounded-xl border-2 transition-all ${
                      logoShape === shape.id
                        ? 'border-blue-500 bg-blue-50 shadow-sm'
                        : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <LogoShapeIcon shape={shape.id} selected={logoShape === shape.id} />
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-1.5">
                Shape applies in preview and print. Uploading a new logo clears custom preview edits and shows a fresh template with your logo.
              </p>
            </div>
          </AccordionSection>

          <WebsiteUrlSettings
            settings={settings}
            set={set}
            vendorWebsiteFallback={vendorWebsiteFallback}
          />

          {/* ── Authorised Signature ── */}
          <AccordionSection title="Authorised Signature" badge="Draw or Upload">
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1 mb-2">
              {(['upload', 'draw'] as const).map(m => (
                <button key={m} onClick={() => setSigMode(m)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${sigMode === m ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
                  {m === 'upload' ? '⬆ Upload' : '✏ Draw'}
                </button>
              ))}
            </div>

            {sigMode === 'upload' ? (
              <div className="flex items-center gap-3">
                {settings.signature_url && !settings.signature_url.startsWith('data:') ? (
                  <SingleImagePreview
                    url={settings.signature_url}
                    alt="Signature"
                    resolveUrl={resolveOriginPath}
                    className="shrink-0 rounded-lg"
                    imgClassName="h-12 max-w-[120px] object-contain border rounded-lg p-1 bg-white"
                    editable
                    onSave={applySignatureUpload}
                  >
                    <button onClick={() => set('signature_url', '')}
                      className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </SingleImagePreview>
                ) : (
                  <div className="h-12 w-24 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center gap-0.5 shrink-0">
                    <Pen className="w-4 h-4 text-gray-300" />
                    <span className="text-xs text-gray-400">Signature</span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <ImageSourcePicker
                    title="Signature"
                    onFile={applySignatureUpload}
                    disabled={uploadAsset.isPending}
                    uploading={uploadAsset.isPending}
                    buttonLabel={settings.signature_url ? 'Change signature' : 'Upload signature'}
                    buttonVariant="outline"
                    buttonSize="sm"
                    buttonClassName="gap-1.5 w-full text-xs"
                  />
                  <p className="text-xs text-gray-400 mt-1">PNG, JPG or WebP, up to 2 MB</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {settings.signature_url && (
                  <SingleImagePreview
                    url={settings.signature_url}
                    alt="Current signature"
                    className="rounded-lg w-full"
                    imgClassName="h-14 border rounded-lg p-2 bg-white object-contain w-full"
                    editable
                    onSave={applyDrawnSignatureSave}
                  >
                    <button onClick={() => set('signature_url', '')}
                      className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </SingleImagePreview>
                )}
                <SignaturePad
                  onSave={dataUrl => {
                    // Upload the drawing as a PNG file instead of inlining base64 into the settings.
                    applyDrawnSignatureSave(dataUrlToFile(dataUrl, 'signature.png')).catch(() => { /* toast shown by mutation */ })
                  }}
                  // Clearing the canvas only resets the drawing; use the red × on the preview to remove the saved signature.
                  onClear={() => {}}
                />
              </div>
            )}

            <div className="pt-2 border-t border-gray-100 space-y-2 mt-2">
              <ToggleRow label="Show signature on invoice" checked={settings.show_signature} onChange={v => set('show_signature', v)} />
              {settings.show_signature && (
                <div>
                  <Label className="text-xs text-gray-500">Signatory Name (override)</Label>
                  <Input className="mt-0.5 text-sm h-8" placeholder="Leave blank to use your business name"
                    value={settings.signatory_name || ''} onChange={e => set('signatory_name', e.target.value)} />
                </div>
              )}
            </div>
          </AccordionSection>

          {/* ── QR Code ── */}
          <AccordionSection title="QR Code" badge="Print on document">
            <ToggleRow
              label="Print QR code on invoice"
              hint="The QR code appears in the footer next to the signature"
              checked={settings.show_qr_code ?? false}
              onChange={v => set('show_qr_code', v)}
            />

            <div className="space-y-3 pt-2">
              {/* Upload area */}
              <div className="flex items-center gap-3">
                {settings.qr_code_url ? (
                  <SingleImagePreview
                    url={settings.qr_code_url}
                    alt="QR Code"
                    className="shrink-0 rounded-lg"
                    imgClassName="w-20 h-20 object-contain border rounded-lg p-1 bg-white"
                    editable
                    onSave={applyQrDataUrl}
                  >
                    <button
                      onClick={() => set('qr_code_url', '')}
                      className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </SingleImagePreview>
                ) : (
                  <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center gap-1 shrink-0 bg-gray-50">
                    <QrCode className="w-6 h-6 text-gray-300" />
                    <span className="text-xs text-gray-400">QR Code</span>
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    id="qr-upload"
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      applyQrDataUrl(file).catch(() => { /* toast shown by mutation */ })
                      e.target.value = ''
                    }}
                  />
                  <label htmlFor="qr-upload">
                    <Button variant="outline" size="sm" className="gap-1.5 w-full cursor-pointer text-xs" asChild>
                      <span><Upload className="w-3 h-3" /> {settings.qr_code_url ? 'Change QR Code' : 'Upload QR Code'}</span>
                    </Button>
                  </label>
                  <p className="text-xs text-gray-400 leading-snug">
                    PNG, JPG, SVG, WebP · Max 2 MB<br />
                    Generate a QR via any UPI / payment app
                  </p>
                </div>
              </div>

              {/* Label */}
              <div>
                <Label className="text-xs text-gray-500">Label below QR code</Label>
                <Input
                  className="mt-0.5 text-sm h-8"
                  placeholder="e.g. Scan to Pay, Scan to Verify"
                  value={settings.qr_code_label || ''}
                  onChange={e => set('qr_code_label', e.target.value)}
                />
              </div>

              {/* Position */}
              <div>
                <Label className="text-xs text-gray-500 mb-1.5 block">Position on document</Label>
                <div className="flex gap-1.5">
                  {([
                    { id: 'footer', label: '▼ Footer', hint: 'Next to signature at the bottom' },
                    { id: 'header', label: '▲ Header', hint: 'Next to logo at the top' },
                  ] as { id: 'footer' | 'header'; label: string; hint: string }[]).map(p => (
                    <button
                      key={p.id}
                      title={p.hint}
                      onClick={() => set('qr_code_position', p.id)}
                      className={`flex-1 text-xs py-1.5 rounded border transition-colors ${
                        (settings.qr_code_position ?? 'footer') === p.id
                          ? 'bg-primary text-white border-blue-600'
                          : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </AccordionSection>

          </>}

          {/* ── CONTENT tab ── */}
          {settingsTab === 'content' && <>
          {/* ── Document Watermark ── */}
          <AccordionSection title="Document Stamp / Watermark" defaultOpen>
            {/* Presets */}
            <div className="flex flex-wrap gap-1.5 mb-2">
              {['', 'ORIGINAL', 'DUPLICATE', 'COPY', 'DRAFT', 'CANCELLED'].map(w => (
                <button key={w} onClick={() => set('watermark', w)}
                  className={`text-xs px-2 py-0.5 rounded border transition-colors ${(settings.watermark ?? '') === w ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                  {w === '' ? 'None' : w}
                </button>
              ))}
            </div>
            <Input className="text-sm h-8 mb-3" placeholder="Custom text (e.g. CONFIDENTIAL)"
              value={settings.watermark || ''} onChange={e => set('watermark', e.target.value.toUpperCase())} maxLength={20} />

            {settings.watermark && (
              <div className="space-y-2.5 pt-2.5 border-t border-gray-100">
                {/* Position */}
                <div>
                  <Label className="text-xs text-gray-500 mb-1.5 block">Position</Label>
                  <div className="flex gap-1.5">
                    {([
                      { id: 'top',      label: '▲ Top',      hint: 'Banner at top' },
                      { id: 'bottom',   label: '▼ Bottom',   hint: 'Banner at bottom' },
                      { id: 'diagonal', label: '⤢ Diagonal', hint: 'Full-page stamp' },
                    ] as { id: 'top' | 'bottom' | 'diagonal'; label: string; hint: string }[]).map(p => (
                      <button key={p.id} title={p.hint}
                        onClick={() => set('watermark_position', p.id)}
                        className={`flex-1 text-xs py-1.5 rounded border transition-colors ${(settings.watermark_position ?? 'diagonal') === p.id ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size */}
                <div>
                  <Label className="text-xs text-gray-500 mb-1.5 block">Font Size</Label>
                  <div className="flex gap-1.5">
                    {([{ id: 'sm', label: 'Small' }, { id: 'md', label: 'Medium' }, { id: 'lg', label: 'Large' }] as { id: 'sm' | 'md' | 'lg'; label: string }[]).map(s => (
                      <button key={s.id} onClick={() => set('watermark_size', s.id)}
                        className={`flex-1 text-xs py-1.5 rounded border transition-colors ${(settings.watermark_size ?? 'md') === s.id ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opacity */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label className="text-xs text-gray-500">Opacity</Label>
                    <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                      {Math.round((settings.watermark_opacity ?? ((settings.watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18)) * 100)}%
                    </span>
                  </div>
                  <div className="flex gap-1.5 mb-1.5">
                    {[{ label: 'Subtle', val: (settings.watermark_position ?? 'diagonal') === 'diagonal' ? 0.05 : 0.1 },
                      { label: 'Normal', val: (settings.watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18 },
                      { label: 'Bold',   val: (settings.watermark_position ?? 'diagonal') === 'diagonal' ? 0.15 : 0.35 }].map(o => (
                      <button key={o.label} onClick={() => set('watermark_opacity', o.val)}
                        className={`flex-1 text-xs py-0.5 rounded border transition-colors ${(settings.watermark_opacity ?? -1) === o.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                  <input type="range" min={0.02} max={0.6} step={0.01}
                    value={settings.watermark_opacity ?? ((settings.watermark_position ?? 'diagonal') === 'diagonal' ? 0.07 : 0.18)}
                    onChange={e => set('watermark_opacity', Number(e.target.value))}
                    className="w-full accent-blue-600" />
                </div>
              </div>
            )}
          </AccordionSection>

          {/* ── Discounts ── */}
          <AccordionSection title="Discounts">
            <ToggleRow
              label="Show discount on invoice"
              hint="Adds a discount column in line items and/or a summary row in totals"
              checked={settings.show_discount ?? false}
              onChange={v => set('show_discount', v)}
            />
            {(settings.show_discount ?? false) && (
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <div>
                  <Label className="text-xs text-gray-500 mb-1.5 block">Discount Display</Label>
                  <div className="flex gap-1.5">
                    {([
                      { id: 'column',  label: 'Column only',  hint: 'Per-item column in table' },
                      { id: 'summary', label: 'Summary only', hint: 'Row in totals block' },
                      { id: 'both',    label: 'Both',         hint: 'Column + summary row' },
                    ] as { id: 'column' | 'summary' | 'both'; label: string; hint: string }[]).map(o => (
                      <button
                        key={o.id}
                        title={o.hint}
                        onClick={() => set('discount_display', o.id)}
                        className={`flex-1 text-xs py-1.5 px-1 rounded border-2 transition-colors leading-tight ${
                          (settings.discount_display ?? 'both') === o.id
                            ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold'
                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Discount Label</Label>
                  <Input
                    className="mt-0.5 text-sm h-8"
                    placeholder="Discount"
                    value={settings.discount_label || ''}
                    onChange={e => set('discount_label', e.target.value)}
                  />
                  <p className="text-xs text-gray-400 mt-0.5">Label shown in the totals summary row (e.g. "Discount", "Offer", "Coupon Savings")</p>
                </div>
              </div>
            )}
          </AccordionSection>

          {/* ── Tax ── */}
          <AccordionSection title="Tax">
            <ToggleRow
              label="Show tax breakdown (CGST / SGST / IGST)"
              hint="When off, shows a single combined tax row"
              checked={settings.show_tax_breakdown}
              onChange={v => set('show_tax_breakdown', v)}
            />
            <ToggleRow
              label="Show taxable amount row"
              hint="Displays subtotal-after-discount before adding tax"
              checked={settings.show_taxable_amount ?? false}
              onChange={v => set('show_taxable_amount', v)}
            />
            <ToggleRow
              label="Show round-off"
              hint="Displays the rounding adjustment row in totals"
              checked={settings.show_round_off ?? true}
              onChange={v => set('show_round_off', v)}
            />
            <ToggleRow
              label="Show amount in words"
              hint='Prints “Total Amount (in words)” in Indian format (e.g. Three Lakh Twenty Four Thousand Five Hundred Rupees)'
              checked={settings.show_amount_in_words !== false}
              onChange={setAmountInWords}
            />
            <ToggleRow
              label="Show tax-inclusive note"
              hint='Adds "All prices are inclusive of applicable taxes" at the bottom of totals'
              checked={settings.show_tax_inclusive_note ?? false}
              onChange={v => set('show_tax_inclusive_note', v)}
            />

            <div className="pt-3 border-t border-gray-100 space-y-2">
              <SectionLabel>Custom Tax Labels</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'tax_label',  label: 'Combined Tax Label', placeholder: 'Tax' },
                  { key: 'cgst_label', label: 'CGST Label',         placeholder: 'CGST' },
                  { key: 'sgst_label', label: 'SGST Label',         placeholder: 'SGST' },
                  { key: 'igst_label', label: 'IGST Label',         placeholder: 'IGST' },
                ].map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <Label className="text-xs text-gray-500">{label}</Label>
                    <Input
                      className="mt-0.5 text-sm h-8"
                      placeholder={placeholder}
                      value={(settings[key as keyof InvoiceSettings] as string) || ''}
                      onChange={e => set(key as keyof InvoiceSettings, e.target.value as never)}
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">Useful for non-GST businesses (VAT, Service Tax, etc.) or custom display preferences.</p>
            </div>
          </AccordionSection>

          <DocumentNumberingSettings
            settings={settings}
            set={set}
            defaultPrefix={isQuotationMode ? 'EST' : 'INV'}
            documentLabel={isQuotationMode ? 'quotation' : 'invoice'}
          />

          {!isQuotationMode && (
            <div className="border rounded-xl px-3 py-2.5 space-y-2">
              <SectionLabel>PO label on printed invoice</SectionLabel>
              <Input
                className="h-8 text-sm"
                placeholder="PO No."
                value={settings.order_number_label || ''}
                onChange={e => set('order_number_label', e.target.value)}
              />
              <p className="text-xs text-gray-400">Used in the meta box next to invoice date and due date (e.g. PO No., Order No., SO No.).</p>
            </div>
          )}

          {/* ── Payment & Bank Details ── */}
          <AccordionSection title="Payment & Bank Details">
            <div className="mb-2">
              <Label className="text-xs text-gray-500">Default Payment Terms</Label>
              <Input className="mt-0.5 text-sm h-8" placeholder="e.g. Net 30 Days, Due on Receipt"
                value={settings.default_payment_terms || ''} onChange={e => set('default_payment_terms', e.target.value)} />
            </div>
            <ToggleRow label="Show bank details on invoice" checked={settings.show_bank_details} onChange={v => set('show_bank_details', v)} />
            {settings.show_bank_details && (
              <div className="space-y-2 pt-2 border-t border-gray-100 mt-1">
                {[
                  { key: 'bank_name', label: 'Bank Name', placeholder: 'State Bank of India' },
                  { key: 'account_holder_name', label: 'Account Holder', placeholder: 'Business Legal Name' },
                  { key: 'account_number', label: 'Account Number', placeholder: '1234567890' },
                  { key: 'ifsc_code', label: 'IFSC Code', placeholder: 'SBIN0001234' },
                  { key: 'upi_id', label: 'UPI ID', placeholder: 'business@upi' },
                ].map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <Label className="text-xs text-gray-500">{label}</Label>
                    <Input className="mt-0.5 text-sm h-8" placeholder={placeholder}
                      value={(settings[key as keyof InvoiceSettings] as string) || ''}
                      onChange={e => set(key as keyof InvoiceSettings, e.target.value as never)} />
                  </div>
                ))}
              </div>
            )}
          </AccordionSection>

          {/* ── Notes & Terms ── */}
          <AccordionSection title="Notes & Terms">
            <ToggleRow label="Show notes" checked={settings.show_notes} onChange={v => set('show_notes', v)} />
            {settings.show_notes && (
              <textarea className="w-full mt-1 text-sm border rounded-lg px-3 py-2 min-h-[56px] resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Thank you for your business!" value={settings.default_notes || ''}
                onChange={e => set('default_notes', e.target.value)} />
            )}
            <ToggleRow label="Show terms & conditions" checked={settings.show_terms} onChange={v => set('show_terms', v)} />
            {settings.show_terms && (
              <textarea className="w-full mt-1 text-sm border rounded-lg px-3 py-2 min-h-[56px] resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Goods once sold will not be taken back." value={settings.default_terms || ''}
                onChange={e => set('default_terms', e.target.value)} />
            )}
          </AccordionSection>

          {/* ── Display Options (2-col grid) ── */}
          <div className="border rounded-xl overflow-hidden">
            <div className="px-3 py-2 bg-gray-50 border-b flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">Display Options</span>
              <button
                type="button"
                className="text-[10px] font-medium text-primary hover:underline shrink-0"
                onClick={() => {
                  setPreviewPagesHtml('')
                  setSettings(prev => {
                    const next = applyAllInvoiceComponentsPreset(prev)
                    next.template = prev.template
                    next.color = prev.color
                    next.logo_url = prev.logo_url
                    next.logo_shape = prev.logo_shape
                    next.website_url = prev.website_url
                    next.bank_details = prev.bank_details
                    next.signature_url = prev.signature_url
                    next.signature_text = prev.signature_text
                    next.default_payment_terms = prev.default_payment_terms
                    if (prev.template_pages_html) next.template_pages_html = ''
                    return next
                  })
                  toast.success('All display options enabled — check the preview')
                }}
              >
                Enable all
              </button>
            </div>
            <div className="grid grid-cols-2 gap-px bg-gray-100 p-px">
              {([
                // ── Header ──
                { label: 'Logo',                   key: 'show_logo',             val: settings.show_logo },
                { label: 'Copy Label (Original…)',  key: 'show_copy_label',       val: settings.show_copy_label ?? true },
                { label: 'Vendor Address',          key: 'show_vendor_address',   val: settings.show_vendor_address ?? true },
                { label: 'Website URL',             key: 'show_url',              val: settings.show_url ?? false },
                { label: 'GSTIN (vendor + customer)', key: 'show_gstin',          val: settings.show_gstin },
                { label: 'PAN (vendor + customer)', key: 'show_pan',             val: settings.show_pan ?? true },
                { label: 'Vendor mobile (header)',   key: 'show_vendor_phone',    val: settings.show_vendor_phone ?? false },
                { label: 'Vendor email (header)',  key: 'show_vendor_email',    val: settings.show_vendor_email ?? false },
                // ── Invoice Meta ──
                { label: 'Financial Year (F.Y.)',   key: 'show_financial_year',   val: settings.show_financial_year ?? true },
                { label: isQuotationMode ? 'Valid Until' : 'Due Date', key: 'show_due_date', val: settings.show_due_date ?? true },
                { label: 'PO / order no. (meta)',   key: 'show_order_number',     val: settings.show_order_number ?? true },
                { label: 'Booking / Ref. No.',      key: 'show_booking_number',   val: settings.show_booking_number ?? true },
                // ── Bill To ──
                { label: 'Customer / Bill To',      key: 'show_customer_address', val: settings.show_customer_address ?? true },
                { label: 'Customer Phone',          key: 'show_phone',            val: settings.show_phone },
                { label: 'Customer Email',          key: 'show_customer_email',   val: settings.show_customer_email ?? true },
                // ── Line Items ──
                { label: 'Item Description',        key: 'show_description',      val: settings.show_description },
                { label: 'Item Number (#)',          key: 'show_item_numbers',     val: settings.show_item_numbers ?? false },
                { label: 'HSN / SAC Code',          key: 'show_hsn',              val: settings.show_hsn },
                { label: 'Discount Column',         key: 'show_discount',         val: settings.show_discount ?? false },
                { label: 'Product Images',          key: 'show_product_images',   val: settings.show_product_images ?? false },
                // ── Totals ──
                { label: 'Tax Breakdown',           key: 'show_tax_breakdown',    val: settings.show_tax_breakdown },
                { label: 'Amount Paid',             key: 'show_amount_paid',      val: settings.show_amount_paid ?? true },
                { label: 'Balance Due',             key: 'show_balance_due',      val: settings.show_balance_due ?? true },
                { label: 'Amount in Words',         key: 'show_amount_in_words',  val: settings.show_amount_in_words !== false },
                // ── Footer ──
                { label: 'Signature',               key: 'show_signature',        val: settings.show_signature },
                { label: 'Bank Details',            key: 'show_bank_details',     val: settings.show_bank_details },
                { label: 'Shipping Address',        key: 'show_shipping_address', val: settings.show_shipping_address },
                { label: 'Place of Supply',         key: 'show_place_of_supply',  val: settings.show_place_of_supply },
                { label: 'Payment Terms',           key: 'show_payment_terms',    val: settings.show_payment_terms ?? true },
                { label: 'Legal Footer Line',       key: 'show_legal_note',       val: settings.show_legal_note ?? true },
              ] as { label: string; key: keyof InvoiceSettings; val: boolean }[])
                .filter(row => !(isQuotationMode && ['show_amount_paid', 'show_balance_due', 'show_payment_terms'].includes(row.key)))
                .map(({ label, key, val }) => (
                <button
                  key={key}
                  onClick={() => {
                    if (key === 'show_amount_in_words') setAmountInWords(!val)
                    else set(key, !val as never)
                  }}
                  className={`flex items-center justify-between px-3 py-2 text-left transition-colors bg-white hover:bg-gray-50 ${val ? '' : 'opacity-60'}`}
                >
                  <span className="text-xs text-gray-700 leading-tight">{label}</span>
                  <span className={`ml-2 shrink-0 w-8 h-4 rounded-full relative border transition-colors ${val ? 'border-transparent bg-primary' : 'border-gray-300 bg-gray-200 dark:border-gray-500 dark:bg-gray-600'}`}>
                    <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${val ? 'left-4' : 'left-0.5'}`} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          </>}

          {/* ── EXPORT tab ── */}
          {settingsTab === 'export' && <>
          {/* ── PDF Download Layout ── */}
          <AccordionSection title="PDF Download Layout" defaultOpen>
            <div className="space-y-4">
              <div className="flex gap-3 items-start">
                <MarginPreview margin={settings.pdf_margin ?? 5} orientation={settings.pdf_orientation ?? 'portrait'} />
                <div className="flex-1 space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-gray-600 font-medium">Page Margin</Label>
                    <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{settings.pdf_margin ?? 5} mm</span>
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {[{ label: 'None', val: 0 }, { label: 'Compact', val: 3 }, { label: 'Standard', val: 5 }, { label: 'Relaxed', val: 10 }, { label: 'Wide', val: 15 }].map(p => (
                      <button key={p.val} onClick={() => set('pdf_margin', p.val)}
                        className={`text-xs px-2 py-0.5 rounded border transition-colors ${(settings.pdf_margin ?? 5) === p.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <input type="range" min={0} max={20} step={1} value={settings.pdf_margin ?? 5}
                    onChange={e => set('pdf_margin', Number(e.target.value))} className="w-full accent-blue-600" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Label className="text-xs text-gray-600 font-medium w-20 shrink-0">Orientation</Label>
                <div className="flex gap-2">
                  {(['portrait', 'landscape'] as const).map(o => (
                    <button key={o} onClick={() => set('pdf_orientation', o)}
                      className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${(settings.pdf_orientation ?? 'portrait') === o ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                      <span>{o === 'portrait' ? '📄' : '📋'}</span>
                      <span className="capitalize">{o}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-gray-600 font-medium">Image Quality</Label>
                  <span className="text-xs font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{Math.round((settings.pdf_image_quality ?? 0.98) * 100)}%</span>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {[{ label: 'Low', val: 0.7 }, { label: 'Medium', val: 0.85 }, { label: 'High', val: 0.98 }].map(q => (
                    <button key={q.val} onClick={() => set('pdf_image_quality', q.val)}
                      className={`text-xs px-2 py-0.5 rounded border transition-colors ${(settings.pdf_image_quality ?? 0.98) === q.val ? 'bg-primary text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'}`}>
                      {q.label}
                    </button>
                  ))}
                </div>
                <input type="range" min={0.5} max={1} step={0.01} value={settings.pdf_image_quality ?? 0.98}
                  onChange={e => set('pdf_image_quality', Number(e.target.value))} className="w-full accent-blue-600" />
              </div>
            </div>
          </AccordionSection>

          </>}

        </div>
      </div>
      )}
    </div>
  )
}
