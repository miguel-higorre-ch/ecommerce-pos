import { useMemo } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { can, type Capability } from '@storeops/shared'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t, type MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { AuditLogTab } from './components/AuditLogTab'
import { PaymentSettingsTab } from './components/PaymentSettingsTab'
import { StoreSettingsTab } from './components/StoreSettingsTab'
import { UsersTab } from './components/UsersTab'
import type { AdminTab } from './types'

interface AdminTabConfig {
  id: AdminTab
  labelKey: MessageKey
  capability: Capability
}

const ADMIN_TABS: AdminTabConfig[] = [
  { id: 'users', labelKey: 'admin.tab.users', capability: 'admin.users' },
  { id: 'settings', labelKey: 'admin.tab.settings', capability: 'admin.settings' },
  { id: 'payments', labelKey: 'admin.tab.payments', capability: 'admin.settings' },
  { id: 'audit', labelKey: 'admin.tab.audit', capability: 'admin.audit' },
]

function isAdminTab(value: string | undefined): value is AdminTab {
  return ADMIN_TABS.some((tab) => tab.id === value)
}

export function AdminPage() {
  const { role } = useAuth()
  const { tab: routeTab } = useParams<{ tab?: string }>()
  const navigate = useNavigate()

  const visibleTabs = useMemo(
    () => ADMIN_TABS.filter((tab) => can(role, tab.capability)),
    [role],
  )

  if (routeTab && !isAdminTab(routeTab)) {
    return <Navigate to="/404" replace />
  }

  if (visibleTabs.length === 0) {
    return <Navigate to="/403" replace />
  }

  if (routeTab && !visibleTabs.some((tab) => tab.id === routeTab)) {
    return <Navigate to="/403" replace />
  }

  const activeTab: AdminTab =
    routeTab && isAdminTab(routeTab) ? routeTab : visibleTabs[0].id

  const selectTab = (nextTab: AdminTab) => {
    navigate(nextTab === visibleTabs[0].id && !routeTab ? '/admin' : `/admin/${nextTab}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('admin.eyebrow')}
        title={t('admin.title')}
        subtitle={t('admin.subtitle')}
      />

      <div className="flex flex-wrap gap-1.5 border-b border-line pb-3">
        {visibleTabs.map((tab) => {
          const isActive = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={cn(
                'rounded-[7px] px-3 py-1.5 text-[12px] font-semibold transition-colors',
                isActive
                  ? 'bg-brand text-white'
                  : 'border border-line bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink',
              )}
            >
              {t(tab.labelKey)}
            </button>
          )
        })}
      </div>

      {activeTab === 'users' ? <UsersTab /> : null}
      {activeTab === 'settings' ? <StoreSettingsTab /> : null}
      {activeTab === 'payments' ? <PaymentSettingsTab /> : null}
      {activeTab === 'audit' ? <AuditLogTab /> : null}
    </div>
  )
}
