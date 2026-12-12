import { Fragment, useMemo, useState } from 'react'
import { ROLE_LABELS } from '@storeops/shared'
import searchIcon from '@/assets/icons/search.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { useAuditLogs } from '../queries'
import type { AuditLogFilters } from '../types'

const initialFilters: AuditLogFilters = {
  from: '',
  to: '',
  entityType: '',
  action: '',
  search: '',
}

const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'short',
  timeStyle: 'medium',
})

const ENTITY_OPTIONS = [
  'store_settings',
  'siat_settings',
  'products',
  'sales',
  'cash_sessions',
  'purchase_orders',
  'inventory_movements',
  'profiles',
]

export function AuditLogTab() {
  const [filters, setFilters] = useState<AuditLogFilters>(initialFilters)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const logsQuery = useAuditLogs(filters)

  const filteredLogs = useMemo(() => {
    const query = filters.search.trim().toLowerCase()
    const rows = logsQuery.data ?? []
    if (!query) return rows
    return rows.filter((row) =>
      [row.actor_label, row.action, row.entity_type, row.entity_id ?? ''].some((value) =>
        value.toLowerCase().includes(query),
      ),
    )
  }, [logsQuery.data, filters.search])

  const update = (patch: Partial<AuditLogFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }))
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-ink">{t('admin.audit.title')}</h2>
              <Badge variant="neutral">{filteredLogs.length} eventos</Badge>
            </div>
            <p className="text-[12px] text-ink-secondary">{t('admin.audit.subtitle')}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFilters(initialFilters)}
          >
            {t('admin.audit.clear')}
          </Button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="audit-search">{t('admin.audit.search')}</Label>
            <div className="relative flex items-center">
              <img alt="" className="pointer-events-none absolute left-2.5 size-[14px]" src={searchIcon} />
              <Input
                id="audit-search"
                className="pl-8"
                placeholder={t('admin.audit.search')}
                value={filters.search}
                onChange={(event) => update({ search: event.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="audit-entity">{t('admin.audit.entity')}</Label>
            <Select
              id="audit-entity"
              value={filters.entityType}
              onChange={(event) => update({ entityType: event.target.value })}
            >
              <option value="">{t('admin.audit.allEntities')}</option>
              {ENTITY_OPTIONS.map((entity) => (
                <option key={entity} value={entity}>
                  {entity}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="audit-action">{t('admin.audit.action')}</Label>
            <Input
              id="audit-action"
              placeholder="STORE_SETTINGS_UPDATED…"
              value={filters.action}
              onChange={(event) => update({ action: event.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="audit-from">{t('admin.audit.from')}</Label>
            <Input
              id="audit-from"
              type="date"
              value={filters.from}
              onChange={(event) => update({ from: event.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="audit-to">{t('admin.audit.to')}</Label>
            <Input
              id="audit-to"
              type="date"
              value={filters.to}
              onChange={(event) => update({ to: event.target.value })}
            />
          </div>
        </div>
      </div>

      {logsQuery.isLoading ? (
        <TableSkeleton headerLabel="AUDITORÍA" rows={5} className="rounded-none border-0" />
      ) : logsQuery.error ? (
        <p className="p-4 text-[13px] text-danger-text">{t('admin.audit.error.load')}</p>
      ) : filteredLogs.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-ink-secondary">{t('admin.audit.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-line bg-surface-table-head text-[10px] font-bold uppercase text-ink-secondary">
              <tr>
                <th className="px-3 py-2.5">{t('admin.audit.date')}</th>
                <th className="px-3 py-2.5">{t('admin.audit.actor')}</th>
                <th className="px-3 py-2.5">{t('admin.audit.action')}</th>
                <th className="px-3 py-2.5">{t('admin.audit.entity')}</th>
                <th className="px-3 py-2.5">{t('admin.audit.record')}</th>
                <th className="px-3 py-2.5 text-right">{t('admin.audit.detail')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredLogs.map((log) => {
                const isExpanded = expandedId === log.id
                const hasPayload = Boolean(log.before_data || log.after_data || log.metadata)

                return (
                  <Fragment key={log.id}>
                    <tr className="hover:bg-surface-hover">
                      <td className="font-numeric px-3 py-2.5 whitespace-nowrap text-ink-secondary">
                        {dateFormatter.format(new Date(log.created_at))}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-ink">{log.actor_label}</div>
                        {log.actor_role ? (
                          <div className="text-[11px] text-ink-secondary">
                            {ROLE_LABELS[log.actor_role]}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="neutral" className="font-numeric">
                          {log.action}
                        </Badge>
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-ink">{log.entity_type}</td>
                      <td className="font-numeric px-3 py-2.5 text-ink-secondary">
                        {log.entity_id ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {hasPayload ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          >
                            {isExpanded ? t('admin.audit.hideDetail') : t('admin.audit.detail')}
                          </Button>
                        ) : (
                          <span className="text-ink-subtle">—</span>
                        )}
                      </td>
                    </tr>
                    {isExpanded ? (
                      <tr className="bg-surface-subtle">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="grid gap-3 md:grid-cols-2">
                            {log.before_data ? (
                              <div>
                                <p className="mb-1 text-[10px] font-bold uppercase text-ink-secondary">
                                  {t('admin.audit.before')}
                                </p>
                                <pre className="max-h-56 overflow-auto rounded-[6px] border border-line bg-surface p-2.5 font-numeric text-[11px] text-ink">
                                  {JSON.stringify(log.before_data, null, 2)}
                                </pre>
                              </div>
                            ) : null}
                            {log.after_data ? (
                              <div>
                                <p className="mb-1 text-[10px] font-bold uppercase text-ink-secondary">
                                  {t('admin.audit.after')}
                                </p>
                                <pre className="max-h-56 overflow-auto rounded-[6px] border border-line bg-surface p-2.5 font-numeric text-[11px] text-ink">
                                  {JSON.stringify(log.after_data, null, 2)}
                                </pre>
                              </div>
                            ) : null}
                            {log.metadata ? (
                              <div className="md:col-span-2">
                                <p className="mb-1 text-[10px] font-bold uppercase text-ink-secondary">
                                  {t('admin.audit.metadata')}
                                </p>
                                <pre className="max-h-40 overflow-auto rounded-[6px] border border-line bg-surface p-2.5 font-numeric text-[11px] text-ink">
                                  {JSON.stringify(log.metadata, null, 2)}
                                </pre>
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
