import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePersistedPageSize } from '@/hooks/usePersistedPageSize'
import { useNavigate } from 'react-router-dom'
import { TableColumnLabel } from '@/components/common/FieldLabel'
import { SalesScopeFilters } from '@/components/common/SalesScopeFilters'
import { onClickableTableRow } from '@/lib/clickableTableRow'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ThemeSelect } from '@/components/common/ThemeSelect'
import { vendorApi } from '@/api/vendor'
import { useOrders, useUpdateOrderStatus, useQuotationSettings, useUpdateInvoice } from '@/hooks/useVendor'
import { InlineEditCell } from '@/components/table/InlineEditCell'
import { useInlineFieldPatch, INLINE_EDIT_HINT } from '@/hooks/useInlineFieldPatch'
import { formatCurrency, formatDate } from '@/lib/utils'
import { TableToolbar } from '@/components/table/TableToolbar'
import { TablePagination } from '@/components/table/TablePagination'
import { ResizableTable } from '@/components/table/ResizableTable'
import { processRows, type SortDir } from '@/lib/tableList'
import { CreateInvoiceModal } from '@/pages/invoices/index'
import { SALES_DOC_COPY_FROM_KEY, salesInvoiceToCopyPrefill } from '@/lib/copyDocument'
import { printInvoice, DEFAULT_QUOTATION_SETTINGS } from '@/lib/invoiceTemplates'
import type { InvoiceSettings } from '@/lib/invoiceTemplates'
import type { Order } from '@/types'
import { toast } from 'sonner'
import { extractApiError } from '@/lib/errorMessages'
import { pickDocNo } from '@/lib/documentToast'
import {
  Plus, Loader2, MessageSquare, FileText, Eye, Check, Settings2,
  ArrowRight, Printer, Send, Clock, CheckCircle2, Ban,
} from 'lucide-react'

type QuotationTypeFilter = 'all' | 'request' | 'estimate'

type QuotationRow = {
  id: string
  kind: 'request' | 'estimate'
  number: string
  customer_name: string
  subject: string
  total: number
  status: string
  created_at: string
  notes?: string
  order?: Order
  estimate?: Record<string, unknown>
}

const requestStatusStyle: Record<string, string> = {
  quote_requested: 'bg-primary/10 text-primary',
  confirmed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  pending: 'bg-yellow-100 text-yellow-700',
}

const requestStatusLabel: Record<string, string> = {
  quote_requested: 'Awaiting Response',
  confirmed: 'Converted',
  cancelled: 'Declined',
}

const estimateStatusStyle: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  partially_paid: 'bg-amber-100 text-amber-700',
  overdue: 'bg-red-100 text-red-700',
  cancelled: 'bg-gray-100 text-gray-500',
}

function orderToRow(order: Order): QuotationRow {
  const firstItem = order.items?.[0] as unknown as Record<string, unknown> | undefined
  return {
    id: `req-${order.id}`,
    kind: 'request',
    number: order.order_number,
    customer_name: order.customer_name || 'Unknown',
    subject: String(firstItem?.name || 'Quote request'),
    total: order.total || 0,
    status: order.status,
    created_at: order.created_at,
    notes: order.notes,
    order,
  }
}

function estimateToRow(inv: Record<string, unknown>): QuotationRow {
  const items = (inv.items as Array<Record<string, unknown>>) || []
  return {
    id: `est-${inv.id}`,
    kind: 'estimate',
    number: String(inv.invoice_number || ''),
    customer_name: String(inv.customer_name || '—'),
    subject: String(items[0]?.name || 'Quotation'),
    total: Number(inv.total || 0),
    status: String(inv.status || 'draft'),
    created_at: String(inv.created_at || ''),
    estimate: inv,
  }
}

function buildEstimatePrefill(order: Order) {
  const items = (order.items || []).map((item) => {
    const row = item as unknown as Record<string, unknown>
    return {
      name: String(row.name || 'Item'),
      hsn_sac: String(row.hsn_sac || row.hsn_code || row.sac_code || ''),
      qty: Number(row.qty || row.quantity || 1),
      rate: Number(row.price || row.rate || 0),
      discount: Number(row.discount || 0),
      tax_rate: Number(row.tax_rate || row.gst_rate || 18),
    }
  })
  return {
    order_id: order.id,
    customer_name: order.customer_name || '',
    customer_email: order.customer_email || '',
    customer_phone: order.customer_phone || '',
    notes: order.notes || '',
    items: items.length ? items : undefined,
  }
}

export default function QuotationsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const updateStatus = useUpdateOrderStatus()
  const updateInvoice = useUpdateInvoice()
  const { savingCellKey, setSavingCellKey, cellKey, patchField: patchOrderField } = useInlineFieldPatch({
    mutateAsync: ({ id, data }) => updateStatus.mutateAsync({ id, data }),
  })
  const { patchField: patchEstimateField } = useInlineFieldPatch({
    mutateAsync: ({ id, data }) => updateInvoice.mutateAsync({ id, data }),
  })
  const isSaving = (id: string, field: string) => savingCellKey === cellKey(id, field)

  const requestStatusOptions = [
    { value: 'quote_requested', label: 'Awaiting Response' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Converted' },
    { value: 'cancelled', label: 'Declined' },
  ]
  const estimateStatusOptions = Object.keys(estimateStatusStyle).map((value) => ({
    value,
    label: value.replace(/_/g, ' '),
  }))

  const patchQuotationStatus = useCallback(async (row: QuotationRow, status: string) => {
    if (row.kind === 'request' && row.order) {
      await patchOrderField(row.order.id, 'status', status)
      return
    }
    if (row.estimate) {
      const id = String(row.estimate.id)
      setSavingCellKey(cellKey(id, 'status'))
      try {
        await patchEstimateField(id, 'status', status)
      } finally {
        setSavingCellKey(null)
      }
    }
  }, [patchOrderField, patchEstimateField, cellKey, setSavingCellKey])

  const { data: quoteSettings } = useQuotationSettings()
  const mergedQuoteSettings = useMemo<Partial<InvoiceSettings>>(
    () => ({ ...DEFAULT_QUOTATION_SETTINGS, ...(quoteSettings as Partial<InvoiceSettings> || {}) }),
    [quoteSettings],
  )

  const [typeFilter, setTypeFilter] = useState<QuotationTypeFilter>('all')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [storeFilter, setStoreFilter] = useState('')
  const [branchFilter, setBranchFilter] = useState('')
  const [salesAreaFilter, setSalesAreaFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = usePersistedPageSize('quotations')
  const [sortKey, setSortKey] = useState('created_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [showCreate, setShowCreate] = useState(false)
  const [createPrefill, setCreatePrefill] = useState<ReturnType<typeof buildEstimatePrefill> | ReturnType<typeof salesInvoiceToCopyPrefill> | undefined>()
  const [actingId, setActingId] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => {
    const raw = sessionStorage.getItem(SALES_DOC_COPY_FROM_KEY)
    if (!raw) return
    sessionStorage.removeItem(SALES_DOC_COPY_FROM_KEY)
    try {
      const parsed = JSON.parse(raw) as { id?: string }
      if (!parsed?.id) return
      vendorApi.getInvoice(parsed.id).then(inv => {
        setCreatePrefill(salesInvoiceToCopyPrefill(inv as Record<string, unknown>))
        setShowCreate(true)
      }).catch(() => toast.error('Could not copy that quotation'))
    } catch { /* ignore */ }
  }, [])

  const { data: ordersData, isLoading: ordersLoading } = useOrders({
    page: 1,
    size: 100,
    source: 'quote',
    search: search || undefined,
    store_id: branchFilter || storeFilter || undefined,
    sales_area_id: salesAreaFilter || undefined,
  })

  const { data: estimatesData, isLoading: estimatesLoading } = useQuery({
    queryKey: ['quotations', 'estimates', statusFilter, page, pageSize, storeFilter, branchFilter, salesAreaFilter, search],
    queryFn: () => vendorApi.listInvoices({
      page,
      size: pageSize,
      invoice_type: 'estimate',
      status: statusFilter || undefined,
      store_id: branchFilter || storeFilter || undefined,
      sales_area_id: salesAreaFilter || undefined,
      search: search || undefined,
    }),
  })

  const quoteOrders = useMemo(
    () => ((ordersData?.items || []) as Order[]).map(orderToRow),
    [ordersData?.items],
  )

  const estimates = useMemo(
    () => ((estimatesData?.items || []) as Record<string, unknown>[]).map(estimateToRow),
    [estimatesData?.items],
  )

  const stats = useMemo(() => ({
    pending: quoteOrders.filter(r => r.status === 'quote_requested').length,
    drafts: estimates.filter(r => r.status === 'draft').length,
    sent: estimates.filter(r => r.status === 'sent').length,
    converted: quoteOrders.filter(r => r.status === 'confirmed').length,
  }), [quoteOrders, estimates])

  const mergedRows = useMemo(() => {
    if (typeFilter === 'request') return quoteOrders
    if (typeFilter === 'estimate') return estimates
    return [...quoteOrders, ...estimates]
  }, [typeFilter, quoteOrders, estimates])

  const displayRows = useMemo(() => {
    const statusKey = statusFilter
      ? (r: QuotationRow) => r.status === statusFilter
      : () => true
    const filtered = mergedRows.filter(statusKey)
    return processRows(
      filtered,
      search,
      (r) => [r.number, r.customer_name, r.subject, r.status, r.notes || ''],
      sortKey,
      sortDir,
      {
        number: (r) => r.number,
        customer_name: (r) => r.customer_name,
        subject: (r) => r.subject,
        total: (r) => r.total,
        status: (r) => r.status,
        created_at: (r) => r.created_at,
        kind: (r) => r.kind,
      },
    )
  }, [mergedRows, search, sortKey, sortDir, statusFilter])

  const isLoading = typeFilter === 'estimate'
    ? estimatesLoading
    : typeFilter === 'request'
      ? ordersLoading
      : ordersLoading || estimatesLoading

  const statusOptions = useMemo(() => {
    if (typeFilter === 'estimate') {
      return [
        { label: 'All statuses', value: '' },
        { label: 'Draft', value: 'draft' },
        { label: 'Sent', value: 'sent' },
        { label: 'Cancelled', value: 'cancelled' },
      ]
    }
    if (typeFilter === 'request') {
      return [
        { label: 'All statuses', value: '' },
        { label: 'Awaiting Response', value: 'quote_requested' },
        { label: 'Converted', value: 'confirmed' },
        { label: 'Declined', value: 'cancelled' },
      ]
    }
    return [
      { label: 'All statuses', value: '' },
      { label: 'Awaiting Response', value: 'quote_requested' },
      { label: 'Draft', value: 'draft' },
      { label: 'Sent', value: 'sent' },
      { label: 'Converted', value: 'confirmed' },
      { label: 'Cancelled', value: 'cancelled' },
    ]
  }, [typeFilter])

  const moreOptionsActiveCount = useMemo(() => {
    let count = 0
    if (typeFilter !== 'all') count++
    if (statusFilter) count++
    if (sortKey !== 'created_at') count++
    if (sortDir !== 'desc') count++
    return count
  }, [typeFilter, statusFilter, sortKey, sortDir])

  const openCreate = useCallback((prefill?: ReturnType<typeof buildEstimatePrefill>) => {
    setCreatePrefill(prefill)
    setShowCreate(true)
  }, [])

  const handleAcceptRequest = useCallback(async (order: Order) => {
    setActingId(order.id)
    try {
      await updateStatus.mutateAsync({ id: order.id, data: { status: 'confirmed' } })
      toast.success('Quote accepted — order confirmed')
      qc.invalidateQueries({ queryKey: ['orders'] })
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Could not accept quote request'))
    } finally {
      setActingId(null)
    }
  }, [updateStatus, qc])

  const handleDeclineRequest = useCallback(async (order: Order) => {
    setActingId(order.id)
    try {
      await updateStatus.mutateAsync({
        id: order.id,
        data: { status: 'cancelled', cancel_reason: 'Quote declined' },
      })
      toast.success('Quote request declined')
      qc.invalidateQueries({ queryKey: ['orders'] })
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Could not decline quote request'))
    } finally {
      setActingId(null)
    }
  }, [updateStatus, qc])

  const handleSendEstimate = useCallback(async (estimateId: string) => {
    setActingId(estimateId)
    try {
      await vendorApi.updateInvoice(estimateId, { status: 'sent' })
      toast.success('Quotation marked as sent')
      qc.invalidateQueries({ queryKey: ['quotations', 'estimates'] })
      qc.invalidateQueries({ queryKey: ['invoices'] })
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Could not update quotation status'))
    } finally {
      setActingId(null)
    }
  }, [qc])

  const handleConvertEstimate = useCallback(async (estimateId: string) => {
    setActingId(estimateId)
    try {
      const invoice = await vendorApi.convertEstimate(estimateId)
      const invoiceNo = pickDocNo(invoice, 'invoice_number')
      toast.success(invoiceNo ? `Quotation converted to invoice ${invoiceNo}` : 'Quotation converted to invoice')
      qc.invalidateQueries({ queryKey: ['quotations', 'estimates'] })
      qc.invalidateQueries({ queryKey: ['invoices'] })
      navigate(`/quotations/${(invoice as { id: string }).id}`)
    } catch (apiErr) {
      toast.error(extractApiError(apiErr, 'Could not convert quotation to invoice'))
    } finally {
      setActingId(null)
    }
  }, [qc, navigate])

  const openQuotationRow = useCallback((row: QuotationRow) => {
    if (row.kind === 'request' && row.order) {
      navigate(`/orders/${row.order.id}`)
      return
    }
    if (row.estimate) {
      navigate(`/quotations/${row.estimate.id}`)
    }
  }, [navigate])

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Quotations</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Create and send quotations. Customer requests appear here until you turn them into a quotation.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => navigate('/quotations/templates')} className="gap-1.5">
            <Settings2 className="w-4 h-4" /> <span className="hidden sm:inline">Templates</span>
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => openCreate()}>
            <Plus className="w-4 h-4" /> New Quotation
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Pending Requests</p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.pending}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Draft Quotations</p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.drafts}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <Send className="w-4 h-4 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Sent</p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.sent}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Converted</p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.converted}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <TableToolbar
            className="xl:flex-nowrap xl:overflow-x-auto xl:pb-0.5"
            search={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Search quotations, customers, services…"
            searchWrapperClassName="min-w-0 w-full basis-full sm:basis-auto sm:w-auto sm:min-w-[11rem] sm:max-w-xs xl:min-w-[14rem] xl:flex-1 xl:max-w-md"
            hideSort
            hint={INLINE_EDIT_HINT}
            moreOptionsActiveCount={moreOptionsActiveCount}
            leading={(
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 xl:flex-nowrap">
                <ThemeSelect
                  value={typeFilter}
                  onChange={(v) => { setTypeFilter(v as QuotationTypeFilter); setStatusFilter(''); setPage(1) }}
                  aria-label="Filter by type"
                  wrapperClassName="w-full min-w-[8.5rem] sm:w-[9.75rem] shrink-0"
                  triggerClassName="h-8 text-xs"
                  options={[
                    { value: 'all', label: 'All types' },
                    { value: 'request', label: 'Customer requests' },
                    { value: 'estimate', label: 'Quotations' },
                  ]}
                />
                <SalesScopeFilters
                  businessUnitId={storeFilter}
                  branchId={branchFilter}
                  salesAreaId={salesAreaFilter}
                  onBusinessUnitChange={(id) => { setStoreFilter(id); setBranchFilter(''); setSalesAreaFilter(''); setPage(1) }}
                  onBranchChange={(id) => { setBranchFilter(id); setSalesAreaFilter(''); setPage(1) }}
                  onSalesAreaChange={(id) => { setSalesAreaFilter(id); setPage(1) }}
                  itemClassName="w-full min-w-[8.25rem] sm:w-[9.25rem] shrink-0"
                />
              </div>
            )}
            moreOptions={(
              <div className="flex flex-wrap items-end gap-3">
                {statusOptions.length > 1 && (
                  <div className="flex min-w-[9rem] flex-col gap-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</label>
                    <ThemeSelect
                      value={statusFilter}
                      onChange={(v) => { setStatusFilter(v); setPage(1) }}
                      placeholder="All statuses"
                      aria-label="Status filter"
                      wrapperClassName="w-full min-w-[9rem]"
                      options={statusOptions.map((o) => ({ value: o.value, label: o.label }))}
                    />
                  </div>
                )}
                <div className="flex min-w-[9rem] flex-col gap-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Sort by</label>
                  <ThemeSelect
                    value={sortKey}
                    onChange={setSortKey}
                    options={[
                      { value: 'created_at', label: 'Date' },
                      { value: 'number', label: 'Reference #' },
                      { value: 'customer_name', label: 'Customer' },
                      { value: 'subject', label: 'Subject' },
                      { value: 'total', label: 'Amount' },
                      { value: 'status', label: 'Status' },
                      { value: 'kind', label: 'Type' },
                    ]}
                    aria-label="Sort by column"
                    wrapperClassName="w-full min-w-[9rem]"
                  />
                </div>
                <div className="flex min-w-[9rem] flex-col gap-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Direction</label>
                  <ThemeSelect
                    value={sortDir}
                    onChange={(v) => setSortDir(v as SortDir)}
                    options={[
                      { value: 'asc', label: 'Low → High' },
                      { value: 'desc', label: 'High → Low' },
                    ]}
                    aria-label="Sort direction"
                    wrapperClassName="w-full min-w-[9rem]"
                  />
                </div>
              </div>
            )}
            sortOptions={[
              { value: 'created_at', label: 'Date' },
              { value: 'number', label: 'Reference #' },
              { value: 'customer_name', label: 'Customer' },
              { value: 'subject', label: 'Subject' },
              { value: 'total', label: 'Amount' },
              { value: 'status', label: 'Status' },
              { value: 'kind', label: 'Type' },
            ]}
            sortKey={sortKey}
            sortDir={sortDir}
            onSortKeyChange={setSortKey}
            onSortDirChange={setSortDir}
          />
          <div className="overflow-x-auto">
          <ResizableTable
            tableId="quotations-v2"
            defaultWidths={[110, 90, 160, 180, 90, 110, 130, 200]}
          >
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="text-left px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Reference</TableColumnLabel></th>
                <th className="text-left px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Type</TableColumnLabel></th>
                <th className="text-left px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Customer</TableColumnLabel></th>
                <th className="text-left px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Subject</TableColumnLabel></th>
                <th className="text-right px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Amount</TableColumnLabel></th>
                <th className="text-center px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Status</TableColumnLabel></th>
                <th className="text-left px-3 sm:px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Date</TableColumnLabel></th>
                <th className="text-center px-2 sm:px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase"><TableColumnLabel>Actions</TableColumnLabel></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </td>
                </tr>
              ) : displayRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-sm text-muted-foreground px-4">
                    {typeFilter === 'request'
                      ? 'No customer requests yet — enable quote requests on your services to receive them.'
                      : typeFilter === 'estimate'
                        ? 'No quotations yet — click New Quotation to create one.'
                        : 'No quotations yet.'}
                  </td>
                </tr>
              ) : displayRows.map((row) => {
                const isRequest = row.kind === 'request'
                const statusClass = isRequest
                  ? (requestStatusStyle[row.status] || 'bg-gray-100 text-gray-700')
                  : (estimateStatusStyle[row.status] || 'bg-gray-100 text-gray-700')
                const statusText = isRequest
                  ? (requestStatusLabel[row.status] || row.status)
                  : row.status.replace(/_/g, ' ')
                const busy = actingId === (isRequest ? row.order?.id : row.estimate?.id as string)

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-muted/40 cursor-pointer transition-colors"
                    onClick={onClickableTableRow(() => openQuotationRow(row))}
                  >
                    <td className="px-3 sm:px-4 py-2.5 text-xs font-medium text-primary font-mono">
                      {row.number}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        isRequest ? 'bg-primary/10 text-primary' : 'bg-accent text-primary'
                      }`}>
                        {isRequest ? <MessageSquare className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                        {isRequest ? 'Request' : 'Quotation'}
                      </span>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-sm text-foreground">{row.customer_name}</td>
                    <td className="px-3 sm:px-4 py-2.5 text-sm text-muted-foreground max-w-[180px] truncate" title={row.subject}>
                      {row.subject}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-sm text-right font-medium">
                      {row.total > 0 ? formatCurrency(row.total) : '—'}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <InlineEditCell
                        type="select"
                        value={row.status}
                        options={isRequest ? requestStatusOptions : estimateStatusOptions}
                        saving={
                          isRequest && row.order
                            ? isSaving(row.order.id, 'status')
                            : row.estimate
                              ? isSaving(String(row.estimate.id), 'status')
                              : false
                        }
                        onSave={(v) => patchQuotationStatus(row, String(v))}
                      >
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusClass}`}>
                          {statusText}
                        </span>
                      </InlineEditCell>
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-sm text-muted-foreground whitespace-nowrap">{formatDate(row.created_at)}</td>
                    <td className="px-2 sm:px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        {isRequest && row.order && (
                          <>
                            <button
                              type="button"
                              title="View request"
                              onClick={() => navigate(`/orders/${row.order!.id}`)}
                              className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600"
                            >
                              <Eye className="w-4 h-4 text-green-600" />
                            </button>
                            {row.status === 'quote_requested' && (
                              <>
                                <button
                                  type="button"
                                  title="Create quotation from request"
                                  onClick={() => openCreate(buildEstimatePrefill(row.order!))}
                                  className="p-1.5 rounded-lg hover:bg-primary/10 text-primary"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Accept & convert to order"
                                  disabled={busy}
                                  onClick={() => handleAcceptRequest(row.order!)}
                                  className="p-1.5 rounded-lg hover:bg-green-50 text-green-600 disabled:opacity-40"
                                >
                                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  title="Decline request"
                                  disabled={busy}
                                  onClick={() => handleDeclineRequest(row.order!)}
                                  className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-40"
                                >
                                  <Ban className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </>
                        )}
                        {!isRequest && row.estimate && (
                          <>
                            <button
                              type="button"
                              title="View quotation"
                              onClick={() => navigate(`/quotations/${row.estimate!.id}`)}
                              className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600"
                            >
                              <Eye className="w-4 h-4 text-green-600" />
                            </button>
                            <button
                              type="button"
                              title="Print / PDF"
                              onClick={() => printInvoice(
                                row.estimate!,
                                mergedQuoteSettings,
                                window.location.origin,
                              )}
                              className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {row.status === 'draft' && (
                              <button
                                type="button"
                                title="Mark as sent"
                                disabled={busy}
                                onClick={() => handleSendEstimate(String(row.estimate!.id))}
                                className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 disabled:opacity-40"
                              >
                                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                              </button>
                            )}
                            {['draft', 'sent'].includes(row.status) && (
                              <button
                                type="button"
                                title="Convert to invoice"
                                disabled={busy}
                                onClick={() => handleConvertEstimate(String(row.estimate!.id))}
                                className="p-1.5 rounded-lg hover:bg-green-50 text-green-600 disabled:opacity-40"
                              >
                                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </ResizableTable>
          </div>

          {typeFilter === 'estimate' && estimatesData && (
            <TablePagination
              page={page}
              pages={estimatesData.pages || 1}
              total={estimatesData.total ?? 0}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="quotations"
            />
          )}
        </CardContent>
      </Card>

      {showCreate && (
        <CreateInvoiceModal
          defaultType="estimate"
          prefill={createPrefill}
          onClose={() => { setShowCreate(false); setCreatePrefill(undefined) }}
          onCreated={(created) => {
            setShowCreate(false)
            setCreatePrefill(undefined)
            qc.invalidateQueries({ queryKey: ['quotations', 'estimates'] })
            qc.invalidateQueries({ queryKey: ['invoices'] })
            if (created?.id) navigate(`/quotations/${created.id}`)
          }}
        />
      )}
    </div>
  )
}
