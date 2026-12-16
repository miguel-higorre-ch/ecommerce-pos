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
import { DEFAULT_STORE_TIMEZONE } from '@/features/reports/utils'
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
  timeZone: DEFAULT_STORE_TIMEZONE,
})

const ENTITY_OPTIONS = [
  { value: 'store_settings', label: 'Configuración de tienda' },
  { value: 'storefront_settings', label: 'Configuración de tienda online' },
  { value: 'profiles', label: 'Usuarios y perfiles' },
  { value: 'products', label: 'Productos' },
  { value: 'sales', label: 'Ventas' },
  { value: 'cash_sessions', label: 'Sesiones de caja' },
  { value: 'purchase_orders', label: 'Órdenes de compra' },
  { value: 'inventory_movements', label: 'Movimientos de inventario' },
  { value: 'orders', label: 'Pedidos online' },
  { value: 'siat_settings', label: 'Configuración SIAT' },
] as const

const ENTITY_LABELS: Record<string, string> = Object.fromEntries(
  ENTITY_OPTIONS.map((option) => [option.value, option.label]),
)

const ACTION_LABELS: Record<string, string> = {
  STORE_SETTINGS_UPDATED: 'Configuración de tienda actualizada',
  SIAT_SETTINGS_UPDATED: 'Configuración SIAT actualizada',
  STOREFRONT_SETTING_CREATED: 'Ajuste de tienda online creado',
  STOREFRONT_SETTING_UPDATED: 'Ajuste de tienda online actualizado',
  STOREFRONT_SETTING_DELETED: 'Ajuste de tienda online eliminado',
  PROFILE_CREATED: 'Perfil de usuario creado',
  PROFILE_UPDATED: 'Perfil de usuario actualizado',
  PRODUCT_CREATED: 'Producto creado',
  PRODUCT_UPDATED: 'Producto actualizado',
  PRODUCT_PRICE_UPDATED: 'Precio de producto actualizado',
  PRODUCT_DELETED: 'Producto eliminado',
  SALE_CREATED: 'Venta registrada',
  SALE_UPDATED: 'Venta actualizada',
  SALE_VOIDED: 'Venta anulada',
  CASH_SESSION_OPENED: 'Caja abierta',
  CASH_SESSION_CLOSED: 'Caja cerrada',
  CASH_SESSION_UPDATED: 'Sesión de caja actualizada',
  PURCHASE_ORDER_CREATED: 'Orden de compra creada',
  PURCHASE_ORDER_SUBMITTED: 'Orden de compra enviada',
  PURCHASE_ORDER_RECEIVED: 'Mercadería recibida',
  PURCHASE_ORDER_CANCELLED: 'Orden de compra cancelada',
  PURCHASE_ORDER_UPDATED: 'Orden de compra actualizada',
  INVENTORY_OPENING: 'Inventario inicial',
  INVENTORY_PURCHASE: 'Ingreso por compra',
  INVENTORY_SALE: 'Salida por venta',
  INVENTORY_RETURN: 'Devolución de inventario',
  INVENTORY_ADJUSTMENT: 'Ajuste de inventario',
  INVENTORY_DAMAGE: 'Baja por daño o merma',
  INVENTORY_REVERSAL: 'Reversión de inventario',
  ORDER_PAYMENT_APPROVED: 'Pago de pedido aprobado',
  ORDER_PAYMENT_REJECTED: 'Pago de pedido rechazado',
  ORDER_PAID_AT_STORE: 'Pedido cobrado en tienda',
  ORDER_FULFILLMENT_UPDATED: 'Estado de entrega actualizado',
  ORDER_CANCELLED: 'Pedido cancelado',
}

function getEntityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? entityType
}

function getActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

function getRecordLabel(entityId: string | null): string {
  if (!entityId) return '—'
  if (entityId === 'singleton') return 'Configuración única'
  return entityId
}

export function AuditLogTab() {
  const [filters, setFilters] = useState<AuditLogFilters>(initialFilters)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const logsQuery = useAuditLogs(filters)

  const filteredLogs = useMemo(() => {
    const query = filters.search.trim().toLowerCase()
    const rows = logsQuery.data ?? []
    if (!query) return rows
    return rows.filter((row) =>
      [
        row.actor_label,
        row.action,
        getActionLabel(row.action),
        row.entity_type,
        getEntityLabel(row.entity_type),
        row.entity_id ?? '',
        getRecordLabel(row.entity_id),
      ].some((value) => value.toLowerCase().includes(query)),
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

        <div className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-2">
            <Label htmlFor="audit-search">{t('admin.audit.search')}</Label>
            <div className="relative flex items-center">
              <img alt="" className="pointer-events-none absolute left-2.5 size-[14px]" src={searchIcon} />
              <Input
                id="audit-search"
                className="pl-8"
                placeholder={t('admin.audit.searchPlaceholder')}
                value={filters.search}
                onChange={(event) => update({ search: event.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="audit-entity">{t('admin.audit.entity')}</Label>
            <Select
              id="audit-entity"
              value={filters.entityType}
              onChange={(event) => update({ entityType: event.target.value })}
            >
              <option value="">{t('admin.audit.allEntities')}</option>
              {ENTITY_OPTIONS.map((entity) => (
                <option key={entity.value} value={entity.value}>
                  {entity.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="audit-action">{t('admin.audit.action')}</Label>
            <Input
              id="audit-action"
              placeholder={t('admin.audit.actionPlaceholder')}
              value={filters.action}
              onChange={(event) => update({ action: event.target.value })}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="audit-from">{t('admin.audit.from')}</Label>
            <Input
              id="audit-from"
              type="date"
              value={filters.from}
              onChange={(event) => update({ from: event.target.value })}
            />
          </div>

          <div className="flex flex-col gap-1">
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
                const actionLabel = getActionLabel(log.action)
                const entityLabel = getEntityLabel(log.entity_type)
                const recordLabel = getRecordLabel(log.entity_id)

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
                        <Badge variant="neutral" title={log.action}>
                          {actionLabel}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-ink" title={log.entity_type}>
                        {entityLabel}
                      </td>
                      <td
                        className="font-numeric px-3 py-2.5 text-ink-secondary"
                        title={log.entity_id ?? undefined}
                      >
                        {recordLabel}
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
