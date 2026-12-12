import { useMemo, useState } from 'react'
import { ROLE_LABELS, ROLES, type Role } from '@storeops/shared'
import searchIcon from '@/assets/icons/search.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useProfiles, useUpdateProfile } from '../queries'
import type { ProfileRow } from '../types'

const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function UsersTab() {
  const { profile } = useAuth()
  const profilesQuery = useProfiles()
  const updateProfile = useUpdateProfile()

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | 'ALL'>('ALL')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return (profilesQuery.data ?? []).filter((p) => {
      if (roleFilter !== 'ALL' && p.role !== roleFilter) return false
      if (!query) return true
      return [p.full_name ?? '', p.email ?? ''].some((val) =>
        val.toLowerCase().includes(query),
      )
    })
  }, [profilesQuery.data, roleFilter, search])

  const handleRoleChange = async (target: ProfileRow, nextRole: Role) => {
    if (target.id === profile?.id) {
      setFeedback({ type: 'error', message: t('admin.users.selfGuard') })
      return
    }
    if (nextRole === target.role) return
    setFeedback(null)
    setPendingUserId(target.id)
    try {
      await updateProfile.mutateAsync({
        id: target.id,
        role: nextRole,
        isActive: target.is_active,
      })
      setFeedback({ type: 'success', message: t('admin.users.saved') })
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : t('admin.users.error.save'),
      })
    } finally {
      setPendingUserId(null)
    }
  }

  const handleToggleActive = async (target: ProfileRow) => {
    if (target.id === profile?.id) {
      setFeedback({ type: 'error', message: t('admin.users.selfGuard') })
      return
    }
    setFeedback(null)
    setPendingUserId(target.id)
    try {
      await updateProfile.mutateAsync({
        id: target.id,
        role: target.role,
        isActive: !target.is_active,
      })
      setFeedback({ type: 'success', message: t('admin.users.saved') })
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : t('admin.users.error.save'),
      })
    } finally {
      setPendingUserId(null)
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-ink">{t('admin.users.title')}</h2>
            <Badge variant="neutral">{filtered.length} cuentas</Badge>
          </div>
          <p className="text-[12px] text-ink-secondary">{t('admin.users.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <img alt="" className="pointer-events-none absolute left-2.5 size-[14px]" src={searchIcon} />
            <Input
              aria-label={t('admin.users.search')}
              className="h-[34px] w-full bg-canvas pl-8 text-[12px] sm:w-[230px]"
              placeholder={t('admin.users.search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select
            aria-label={t('admin.users.role')}
            className="h-[34px] w-[170px] text-[12px]"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as Role | 'ALL')}
          >
            <option value="ALL">{t('admin.users.allRoles')}</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="border-b border-line bg-surface-subtle px-4 py-2 text-[11px] text-ink-secondary">
        {t('admin.users.hint')}
      </div>

      {feedback ? (
        <div
          className={
            feedback.type === 'error'
              ? 'border-b border-line bg-danger-bg px-4 py-2 text-[12px] font-medium text-danger-text'
              : 'border-b border-line bg-success-bg px-4 py-2 text-[12px] font-medium text-success-text'
          }
        >
          {feedback.message}
        </div>
      ) : null}

      {profilesQuery.isLoading ? (
        <TableSkeleton headerLabel="USUARIOS" rows={4} className="rounded-none border-0" />
      ) : profilesQuery.error ? (
        <p className="p-4 text-[13px] text-danger-text">{t('admin.users.error.load')}</p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-ink-secondary">{t('admin.users.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-line bg-surface-table-head text-[10px] font-bold uppercase text-ink-secondary">
              <tr>
                <th className="px-3 py-2.5">{t('admin.users.name')}</th>
                <th className="px-3 py-2.5">{t('admin.users.email')}</th>
                <th className="px-3 py-2.5">{t('admin.users.role')}</th>
                <th className="px-3 py-2.5">{t('admin.users.status')}</th>
                <th className="hidden px-3 py-2.5 md:table-cell">{t('admin.users.lastLogin')}</th>
                <th className="px-3 py-2.5 text-right">{t('admin.users.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((item) => {
                const isSelf = item.id === profile?.id
                const isBusy = pendingUserId === item.id

                return (
                  <tr key={item.id} className="hover:bg-surface-hover">
                    <td className="px-3 py-2.5 font-semibold text-ink">
                      <div className="flex items-center gap-2">
                        <span>{item.full_name || item.email || item.id.slice(0, 8)}</span>
                        {isSelf ? <Badge variant="accent">{t('admin.users.selfBadge')}</Badge> : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-ink-secondary">{item.email ?? '—'}</td>
                    <td className="px-3 py-2.5">
                      <Select
                        aria-label={`${t('admin.users.role')} ${item.full_name ?? item.email ?? ''}`}
                        className="h-[32px] w-[180px] text-[12px]"
                        disabled={isSelf || isBusy}
                        value={item.role}
                        onChange={(event) => void handleRoleChange(item, event.target.value as Role)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={item.is_active ? 'success' : 'neutral'}>
                        {item.is_active ? t('catalog.status.active') : t('catalog.status.inactive')}
                      </Badge>
                    </td>
                    <td className="hidden px-3 py-2.5 text-ink-secondary md:table-cell">
                      {item.last_login ? dateFormatter.format(new Date(item.last_login)) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSelf || isBusy}
                        onClick={() => void handleToggleActive(item)}
                      >
                        {item.is_active ? t('admin.users.deactivate') : t('admin.users.activate')}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
