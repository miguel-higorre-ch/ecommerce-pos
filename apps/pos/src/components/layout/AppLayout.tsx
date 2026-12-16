import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ROLE_LABELS, can, type Role } from '@storeops/shared'
import arrowRightIcon from '@/assets/icons/arrow-right.svg'
import boxActiveIcon from '@/assets/icons/box-active.svg'
import boxIcon from '@/assets/icons/box.svg'
import cartActiveIcon from '@/assets/icons/cart-active.svg'
import cartIcon from '@/assets/icons/cart.svg'
import chartIcon from '@/assets/icons/chart.svg'
import globeIcon from '@/assets/icons/globe.svg'
import gridIcon from '@/assets/icons/grid.svg'
import markIcon from '@/assets/icons/mark.svg'
import receiptIcon from '@/assets/icons/receipt.svg'
import settingsIcon from '@/assets/icons/settings.svg'
import truckIcon from '@/assets/icons/truck.svg'
import userIcon from '@/assets/icons/user.svg'
import { Button } from '@/components/ui/button'
import { useAdminStoreSettings } from '@/features/admin/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { t, type MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  labelKey: MessageKey
  icon: string
  activeIcon?: string
  visible: (role: Role) => boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: gridIcon, visible: () => true },
  {
    to: '/pos',
    labelKey: 'nav.pos',
    icon: cartIcon,
    activeIcon: cartActiveIcon,
    visible: (role) => can(role, 'pos.use'),
  },
  {
    to: '/sales',
    labelKey: 'nav.sales',
    icon: receiptIcon,
    visible: (role) => can(role, 'sales.view'),
  },
  {
    to: '/orders',
    labelKey: 'nav.orders',
    icon: receiptIcon,
    visible: (role) => can(role, 'orders.view'),
  },
  {
    to: '/products',
    labelKey: 'nav.products',
    icon: boxIcon,
    activeIcon: boxActiveIcon,
    visible: (role) => can(role, 'products.view'),
  },
  {
    to: '/inventory',
    labelKey: 'nav.inventory',
    icon: boxIcon,
    activeIcon: boxActiveIcon,
    visible: (role) => can(role, 'inventory.view'),
  },
  {
    to: '/purchases',
    labelKey: 'nav.purchases',
    icon: truckIcon,
    visible: (role) => can(role, 'purchases.view'),
  },
  {
    to: '/suppliers',
    labelKey: 'nav.suppliers',
    icon: truckIcon,
    visible: (role) => can(role, 'suppliers.view'),
  },
  {
    to: '/customers',
    labelKey: 'nav.customers',
    icon: userIcon,
    visible: (role) => can(role, 'customers.view'),
  },
  {
    to: '/cash',
    labelKey: 'nav.cash',
    icon: receiptIcon,
    visible: (role) => can(role, 'cash.openClose'),
  },
  {
    to: '/reports',
    labelKey: 'nav.reports',
    icon: chartIcon,
    visible: (role) =>
      can(role, 'reports.sales') ||
      can(role, 'reports.inventory') ||
      can(role, 'reports.purchases') ||
      can(role, 'reports.cash'),
  },
  {
    to: '/admin',
    labelKey: 'nav.admin',
    icon: settingsIcon,
    visible: (role) => can(role, 'admin.users'),
  },
]

function resolveBreadcrumbLabel(pathname: string): string {
  if (pathname === '/') return t('nav.dashboard')
  if (pathname.startsWith('/inventory/counts')) return t('inventory.counts.title')
  if (pathname.startsWith('/products/reference') || pathname.startsWith('/catalog')) {
    return t('catalog.reference.title')
  }
  const match = NAV_ITEMS.filter((item) => item.to !== '/').find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  )
  if (match) return t(match.labelKey)
  return t('nav.dashboard')
}

export function AppLayout() {
  const { profile, role, signOut } = useAuth()
  const { pathname } = useLocation()
  const visibleItems = role ? NAV_ITEMS.filter((item) => item.visible(role)) : []
  const displayName = profile?.full_name ?? profile?.email ?? ''
  const currentSection = resolveBreadcrumbLabel(pathname)
  const isPosRoute = pathname === '/pos'
  const [sidebarHidden, setSidebarHidden] = useState(false)

  const settingsQuery = useAdminStoreSettings()
  const storefrontUrl = settingsQuery.data?.storefront_url ?? import.meta.env.VITE_STOREFRONT_URL ?? ''

  const handleOpenStorefront = () => {
    if (storefrontUrl) {
      window.open(storefrontUrl, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="flex min-h-full bg-canvas text-ink">
      <aside
        id="desktop-sidebar"
        className={cn(
          'w-[216px] shrink-0 flex-col justify-between bg-rail px-4 pt-6 pb-5 print:hidden',
          sidebarHidden ? 'hidden' : 'hidden md:flex',
        )}
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex size-[38px] shrink-0 items-center justify-center rounded-[9px] bg-brand">
              <img alt="" className="size-[23px]" src={markIcon} />
            </div>
            <div className="flex flex-col gap-px leading-none">
              <p className="text-[15px] font-bold text-white">{t('app.name')}</p>
              <p className="text-[8px] font-semibold tracking-[0.55px] text-rail-meta">
                {t('app.tagline')}
              </p>
            </div>
          </div>

          <div className="h-px w-full bg-rail-divider" />

          <div className="flex flex-col gap-[5px]">
            <p className="px-2.5 pb-1 text-[10px] font-bold tracking-wider text-rail-label">
              {t('app.sectionOperation')}
            </p>
            <nav className="flex flex-col gap-[4px]">
              {visibleItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex h-[40px] items-center gap-2.5 rounded-[7px] px-[11px] text-[13px] transition-colors',
                      isActive
                        ? 'bg-rail-active-bg font-semibold text-rail-active-text'
                        : 'font-medium text-rail-text hover:bg-white/5',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <img
                        alt=""
                        className={cn(
                          'size-[18px] shrink-0',
                          !isActive && !item.activeIcon ? 'opacity-80' : undefined,
                        )}
                        src={isActive && item.activeIcon ? item.activeIcon : item.icon}
                      />
                      <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
                      {isActive ? (
                        <span className="size-[6px] shrink-0 rounded-full bg-brand" />
                      ) : null}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-4">
          <div className="px-2.5 text-[11px] leading-snug text-rail-meta">
            <p className="truncate font-semibold text-rail-text">{displayName}</p>
            <p>{role ? ROLE_LABELS[role] : ''}</p>
          </div>
          <div className="h-px w-full bg-rail-divider" />
          <div className="flex h-[34px] items-center gap-2 px-2.5">
            <span className="size-[6px] shrink-0 rounded-full bg-online-dot" />
            <span className="text-[12px] font-medium text-rail-status">
              {t('app.statusOnline')}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-line-topbar bg-surface px-4 md:px-6 print:hidden">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-[7px] bg-brand">
              <img alt="" className="size-[18px]" src={markIcon} />
            </div>
            <div>
              <p className="text-[13px] font-bold leading-tight text-ink">{t('app.name')}</p>
              <p className="text-[9px] font-semibold tracking-wider text-ink-secondary">
                {currentSection}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <Button
              variant="ghost"
              size="icon"
              className="size-[32px]"
              aria-controls="desktop-sidebar"
              aria-expanded={!sidebarHidden}
              aria-label={sidebarHidden ? t('app.sidebar.show') : t('app.sidebar.hide')}
              title={sidebarHidden ? t('app.sidebar.show') : t('app.sidebar.hide')}
              onClick={() => setSidebarHidden((hidden) => !hidden)}
            >
              <img
                alt=""
                className={cn('size-[16px]', sidebarHidden ? undefined : 'rotate-180')}
                src={arrowRightIcon}
              />
            </Button>
            <div className="flex items-center gap-2 text-[13px]">
              <img alt="" className="size-[16px] shrink-0" src={gridIcon} />
              <span className="font-medium text-ink-secondary">Operación</span>
              <span className="text-ink-subtle">/</span>
              <span className="font-semibold text-ink">{currentSection}</span>
            </div>
          </div>

          {storefrontUrl && (
            <Button
              variant="ghost"
              className="flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] text-ink-secondary hover:text-brand hover:bg-brand/5"
              onClick={handleOpenStorefront}
              aria-label={t('nav.storefront')}
            >
              <img alt="" className="size-[18px] shrink-0" src={globeIcon} />
              <span className="hidden sm:inline-block font-medium">{t('nav.storefront')}</span>
            </Button>
          )}

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex size-[32px] items-center justify-center rounded-full bg-surface-muted">
                <img alt="" className="size-[17px]" src={userIcon} />
              </div>
              <span className="text-[12px] font-semibold text-ink">{displayName}</span>
            </div>
            <div className="hidden h-6 w-px bg-line-topbar sm:block" />
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              {t('nav.signOut')}
            </Button>
          </div>
        </header>

        <nav className="flex gap-1.5 overflow-x-auto border-b border-rail-divider bg-rail px-3 py-2 md:hidden print:hidden">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap rounded-[6px] px-2.5 py-1.5 text-[12px] transition-colors',
                  isActive
                    ? 'bg-rail-active-bg font-semibold text-rail-active-text'
                    : 'font-medium text-rail-text hover:bg-white/5',
                )
              }
            >
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>

        <main className={cn('flex-1', isPosRoute ? 'min-h-0' : 'p-4 md:p-6')}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
