import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { t, type MessageKey } from '@/lib/i18n'

/** Styled placeholder view for modules scheduled in upcoming phases. */
export function PlaceholderPage({ titleKey }: { titleKey: MessageKey }) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="PRÓXIMAMENTE" title={t(titleKey)} />
      <Card>
        <CardContent>
          <p className="text-[13px] text-ink-secondary">{t('common.moduleWip')}</p>
        </CardContent>
      </Card>
    </div>
  )
}
