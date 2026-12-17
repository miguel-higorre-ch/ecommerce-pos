import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation } from 'react-router-dom'
import { loginSchema, type LoginInput } from '@storeops/validation'
import markIcon from '@/assets/icons/mark.svg'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/features/auth/AuthProvider'
import { t, type MessageKey } from '@/lib/i18n'

const DEMO_ACCOUNTS = [
  { labelKey: 'login.demoOwner', email: 'owner@example.com', password: 'password123' },
  { labelKey: 'login.demoCashier', email: 'cashier@example.com', password: 'password123' },
] as const satisfies ReadonlyArray<{ labelKey: MessageKey; email: string; password: string }>

export function LoginPage() {
  const { session, isLoading, signIn } = useAuth()
  const location = useLocation()
  // Demo credentials are local/preview only. Keep hidden by default in production.
  const showDemoAccounts = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true'
  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (isLoading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-canvas text-[13px] text-ink-secondary">
        {t('common.loading')}
      </div>
    )
  }

  if (session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/'
    return <Navigate to={from} replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    const result = await signIn(values.email, values.password)
    if (result.error) {
      setError('root', { message: result.error })
    }
  })

  const fillDemoAccount = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setValue('email', account.email, { shouldValidate: true })
    setValue('password', account.password, { shouldValidate: true })
    clearErrors('root')
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex items-center justify-center gap-3">
          <div className="flex size-[42px] items-center justify-center rounded-[9px] bg-brand">
            <img alt="" className="size-[24px]" src={markIcon} />
          </div>
          <div className="leading-tight">
            <p className="text-[18px] font-bold tracking-tight text-ink">{t('app.name')}</p>
            <p className="text-[9px] font-semibold tracking-[0.8px] text-ink-secondary">
              {t('app.tagline')}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <p className="eyebrow">ACCESO AL SISTEMA</p>
            <CardTitle className="text-[22px]">{t('login.title')}</CardTitle>
            <p className="text-[13px] text-ink-secondary">{t('login.subtitle')}</p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmit} noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="email">{t('login.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t('login.emailPlaceholder')}
                  {...register('email')}
                />
                {errors.email ? (
                  <p className="text-[12px] font-medium text-danger-text">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{t('login.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-[12px] font-medium text-danger-text">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              {errors.root ? (
                <div className="rounded-[6px] bg-danger-bg px-3 py-2 text-[12px] font-medium text-danger-text">
                  {errors.root.message}
                </div>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? t('login.submitting') : t('login.submit')}
              </Button>
            </form>

            {showDemoAccounts ? (
              <div className="mt-4 space-y-2 border-t border-line pt-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.8px] text-ink-secondary">
                    {t('login.demoTitle')}
                  </p>
                  <p className="text-[11px] text-ink-secondary">{t('login.demoHint')}</p>
                </div>
                <div className="grid gap-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => fillDemoAccount(account)}
                      className="flex items-center justify-between gap-3 rounded-[7px] border border-line bg-canvas px-3 py-2 text-left transition-colors hover:border-accent-border hover:bg-surface-hover"
                    >
                      <span className="min-w-0">
                        <span className="block text-[12px] font-semibold text-ink">
                          {t(account.labelKey)}
                        </span>
                        <span className="block truncate font-code text-[11px] text-ink-secondary">
                          {account.email} · {account.password}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] font-semibold text-accent-text">
                        {t('login.demoUse')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
