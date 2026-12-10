import { Link } from 'react-router-dom'
import { t } from '@/lib/i18n'

export function ForbiddenPage() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="eyebrow">ACCESO RESTRINGIDO</p>
      <p className="text-[18px] font-semibold text-ink">{t('common.forbidden')}</p>
      <Link className="text-[13px] font-semibold text-accent-text underline" to="/">
        {t('common.backHome')}
      </Link>
    </div>
  )
}
