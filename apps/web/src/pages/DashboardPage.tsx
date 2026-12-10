import { ROLE_LABELS } from '@storeops/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'

export function DashboardPage() {
  const { profile, role } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="RESUMEN / INICIO"
        title={t('dashboard.title')}
        subtitle={`${t('dashboard.welcome')}${profile?.full_name ? `, ${profile.full_name}` : ''}`}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t('dashboard.role')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[18px] font-bold text-ink">{role ? ROLE_LABELS[role] : '—'}</p>
          <p className="mt-2 text-[13px] text-ink-secondary">{t('dashboard.placeholder')}</p>
        </CardContent>
      </Card>
    </div>
  )
}
