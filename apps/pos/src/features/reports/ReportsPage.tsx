import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { DEFAULT_CURRENCY, can, type Capability } from '@storeops/shared'
import clockIcon from '@/assets/icons/clock.svg'
import downloadIcon from '@/assets/icons/download.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { TabBar } from '@/components/ui/tab-bar'
import { FilterBar } from '@/components/ui/filter-bar'
import { useAuth } from '@/features/auth/AuthProvider'
import { t, type MessageKey } from '@/lib/i18n'
import { CashReportTab } from './components/CashReportTab'
import { InventoryReportTab } from './components/InventoryReportTab'
import { ProfitabilityReportTab } from './components/ProfitabilityReportTab'
import { PurchasesReportTab } from './components/PurchasesReportTab'
import { SalesReportTab } from './components/SalesReportTab'
import { TaxSimulatorTab } from './components/TaxSimulatorTab'
import { useStoreSettings } from './queries'
import type { CsvExportPayload, DatePreset, ReportDateRange, ReportTab } from './types'
import {
  DEFAULT_STORE_TIMEZONE,
  dateRangeToUtcBounds,
  downloadCsv,
  getDateRangeForPreset,
} from './utils'

interface TabConfig {
  id: ReportTab
  labelKey: MessageKey
  capability: Capability
  hideDateControls?: boolean
}

const REPORT_TABS: TabConfig[] = [
  { id: 'sales', labelKey: 'reports.tab.sales', capability: 'reports.sales' },
  { id: 'profitability', labelKey: 'reports.tab.profitability', capability: 'finance.costMargin' },
  { id: 'tax-simulator', labelKey: 'reports.tab.taxSimulator', capability: 'finance.costMargin' },
  {
    id: 'inventory',
    labelKey: 'reports.tab.inventory',
    capability: 'reports.inventory',
    hideDateControls: true,
  },
  { id: 'purchases', labelKey: 'reports.tab.purchases', capability: 'reports.purchases' },
  { id: 'cash', labelKey: 'reports.tab.cash', capability: 'reports.cash' },
]

const PRESETS: Array<{ id: Exclude<DatePreset, 'custom'>; labelKey: MessageKey }> = [
  { id: 'today', labelKey: 'reports.preset.today' },
  { id: '7d', labelKey: 'reports.preset.7d' },
  { id: 'month', labelKey: 'reports.preset.month' },
  { id: 'prev_month', labelKey: 'reports.preset.prevMonth' },
]

function isReportTab(value: string | undefined): value is ReportTab {
  return REPORT_TABS.some((tab) => tab.id === value)
}

export function ReportsPage() {
  const { role } = useAuth()
  const { tab: routeTab } = useParams<{ tab?: string }>()
  const navigate = useNavigate()
  const settingsQuery = useStoreSettings()

  const timeZone = settingsQuery.data?.timezone ?? DEFAULT_STORE_TIMEZONE
  const currency = settingsQuery.data?.currency ?? DEFAULT_CURRENCY
  const valuationMethod = settingsQuery.data?.metodo_valuacion_inventario ?? 'CPP_MOVIL'
  const billingMode = settingsQuery.data?.billing_mode ?? 'INTERNAL_ONLY'
  const defaultIvaRate = Number(settingsQuery.data?.iva_rate ?? 0.13)

  const [dateRange, setDateRange] = useState<ReportDateRange>(() =>
    getDateRangeForPreset('month', DEFAULT_STORE_TIMEZONE),
  )

  const exporterRef = useRef<(() => CsvExportPayload | null) | null>(null)

  const visibleTabs = useMemo(
    () => REPORT_TABS.filter((tab) => can(role, tab.capability)),
    [role],
  )

  const canExport = can(role, 'reports.export')
  const includeCosts = can(role, 'finance.costMargin')

  const { fromIso, toIso } = useMemo(
    () => dateRangeToUtcBounds(dateRange.from, dateRange.to, timeZone),
    [dateRange.from, dateRange.to, timeZone],
  )

  if (routeTab && !isReportTab(routeTab)) {
    return <Navigate to="/404" replace />
  }

  if (visibleTabs.length === 0) {
    return <Navigate to="/403" replace />
  }

  if (routeTab && !visibleTabs.some((tab) => tab.id === routeTab)) {
    return <Navigate to="/403" replace />
  }

  const activeTab: ReportTab =
    routeTab && isReportTab(routeTab) ? routeTab : visibleTabs[0].id
  const activeConfig = visibleTabs.find((tab) => tab.id === activeTab) ?? visibleTabs[0]

  const selectTab = (nextTab: string) => {
    if (!isReportTab(nextTab)) return
    navigate(nextTab === visibleTabs[0].id && !routeTab ? '/reports' : `/reports/${nextTab}`)
  }

  const applyPreset = (preset: Exclude<DatePreset, 'custom'>) => {
    setDateRange(getDateRangeForPreset(preset, timeZone))
  }

  const handleDateChange = (field: 'from' | 'to', value: string) => {
    setDateRange((prev) => {
      const next = { ...prev, [field]: value, preset: 'custom' as const }
      if (next.from && next.to && next.from > next.to) {
        if (field === 'from') next.to = value
        else next.from = value
      }
      return next
    })
  }

  const handleExportCsv = () => {
    const payload = exporterRef.current?.()
    if (!payload) return
    downloadCsv(payload.filename, payload.headers, payload.rows)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('reports.eyebrow')}
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral" className="gap-1.5">
              <img alt="" className="size-3.5" src={clockIcon} />
              <span>
                {timeZone} · {dateRange.from} → {dateRange.to}
              </span>
            </Badge>
            <Badge variant={billingMode === 'SIAT' ? 'accent' : 'neutral'}>
              {billingMode === 'SIAT' ? 'Modo SIAT' : 'Solo notas internas'}
            </Badge>
            {canExport ? (
              <Button variant="outline" onClick={handleExportCsv}>
                <img alt="" className="size-4" src={downloadIcon} />
                {t('reports.exportCsv')}
              </Button>
            ) : null}
          </div>
        }
      />

      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabBar
            ariaLabel={t('reports.title')}
            items={visibleTabs.map((tab) => ({
              id: tab.id,
              label: t(tab.labelKey),
            }))}
            activeId={activeTab}
            onChange={selectTab}
            variant="default"
            size="sm"
          />

          {!activeConfig.hideDateControls ? (
            <FilterBar className="border-t-0 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      size="sm"
                      variant={dateRange.preset === preset.id ? 'default' : 'outline'}
                      onClick={() => applyPreset(preset.id)}
                    >
                      {t(preset.labelKey)}
                    </Button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <Label htmlFor="reports-from" className="text-[11px] text-ink-secondary">
                      {t('sales.from')}
                    </Label>
                    <Input
                      id="reports-from"
                      type="date"
                      className="h-[34px] w-[138px] text-[12px]"
                      value={dateRange.from}
                      onChange={(e) => handleDateChange('from', e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Label htmlFor="reports-to" className="text-[11px] text-ink-secondary">
                      {t('sales.to')}
                    </Label>
                    <Input
                      id="reports-to"
                      type="date"
                      className="h-[34px] w-[138px] text-[12px]"
                      value={dateRange.to}
                      onChange={(e) => handleDateChange('to', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </FilterBar>
          ) : (
            <div className="flex items-center gap-2 text-[12px] text-ink-secondary">
              <span>Valuación vigente:</span>
              <Badge variant="accent">CPP Móvil ({valuationMethod})</Badge>
            </div>
          )}
        </div>
      </Card>

      {activeTab === 'sales' ? (
        <SalesReportTab
          from={dateRange.from}
          to={dateRange.to}
          fromIso={fromIso}
          toIso={toIso}
          currency={currency}
          timeZone={timeZone}
          exporterRef={exporterRef}
        />
      ) : null}

      {activeTab === 'profitability' ? (
        <ProfitabilityReportTab
          from={dateRange.from}
          to={dateRange.to}
          fromIso={fromIso}
          toIso={toIso}
          currency={currency}
          exporterRef={exporterRef}
        />
      ) : null}

      {activeTab === 'tax-simulator' ? (
        <TaxSimulatorTab
          from={dateRange.from}
          to={dateRange.to}
          fromIso={fromIso}
          toIso={toIso}
          currency={currency}
          defaultIvaRate={defaultIvaRate}
          exporterRef={exporterRef}
        />
      ) : null}

      {activeTab === 'inventory' ? (
        <InventoryReportTab
          currency={currency}
          includeCosts={includeCosts}
          valuationMethod={valuationMethod}
          exporterRef={exporterRef}
        />
      ) : null}

      {activeTab === 'purchases' ? (
        <PurchasesReportTab
          from={dateRange.from}
          to={dateRange.to}
          fromIso={fromIso}
          toIso={toIso}
          currency={currency}
          timeZone={timeZone}
          includeCosts={includeCosts}
          exporterRef={exporterRef}
        />
      ) : null}

      {activeTab === 'cash' ? (
        <CashReportTab
          from={dateRange.from}
          to={dateRange.to}
          fromIso={fromIso}
          toIso={toIso}
          currency={currency}
          timeZone={timeZone}
          exporterRef={exporterRef}
        />
      ) : null}
    </div>
  )
}
