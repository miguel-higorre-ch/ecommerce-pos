import { useEffect, useId, useRef, useState } from 'react'

type CaptchaProvider = 'turnstile' | 'hcaptcha'
type CaptchaStatus = 'loading' | 'ready' | 'error'

interface CaptchaRenderOptions {
  sitekey: string
  theme?: 'light' | 'dark' | 'auto'
  callback: (token: string) => void
  'error-callback'?: () => void
  'expired-callback'?: () => void
}

interface CaptchaWidgetApi {
  render(container: HTMLElement, options: CaptchaRenderOptions): string | number
  remove(widgetId: string | number): void
  reset(widgetId: string | number): void
}

declare global {
  interface Window {
    turnstile?: CaptchaWidgetApi
    hcaptcha?: CaptchaWidgetApi
  }
}

const SCRIPT_URLS: Record<CaptchaProvider, string> = {
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
  hcaptcha: 'https://js.hcaptcha.com/1/api.js?render=explicit',
}

const scriptPromises = new Map<CaptchaProvider, Promise<void>>()

function getProvider(): CaptchaProvider {
  return import.meta.env.VITE_CAPTCHA_PROVIDER === 'hcaptcha' ? 'hcaptcha' : 'turnstile'
}

function getSiteKey(): string {
  return (import.meta.env.VITE_CAPTCHA_SITE_KEY ?? '').trim()
}

function getWidgetApi(provider: CaptchaProvider): CaptchaWidgetApi | undefined {
  return provider === 'turnstile' ? window.turnstile : window.hcaptcha
}

function loadCaptchaScript(provider: CaptchaProvider): Promise<void> {
  const cached = scriptPromises.get(provider)
  if (cached) return cached

  const promise = new Promise<void>((resolve, reject) => {
    if (typeof document === 'undefined') {
      resolve()
      return
    }

    if (getWidgetApi(provider)) {
      resolve()
      return
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-storeops-captcha="${provider}"]`,
    )

    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve()
        return
      }
      existing.addEventListener(
        'load',
        () => {
          existing.dataset.loaded = 'true'
          resolve()
        },
        { once: true },
      )
      existing.addEventListener(
        'error',
        () => {
          // Remove the failed tag so a later mount can retry from scratch.
          existing.remove()
          reject(new Error('No se pudo cargar el captcha'))
        },
        { once: true },
      )
      return
    }

    const script = document.createElement('script')
    script.src = SCRIPT_URLS[provider]
    script.async = true
    script.defer = true
    script.dataset.storeopsCaptcha = provider
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true'
        resolve()
      },
      { once: true },
    )
    script.addEventListener(
      'error',
      () => {
        // Remove the failed tag so a later mount can retry from scratch.
        script.remove()
        reject(new Error('No se pudo cargar el captcha'))
      },
      { once: true },
    )
    document.head.appendChild(script)
  })

  scriptPromises.set(provider, promise)
  promise.catch(() => scriptPromises.delete(provider))
  return promise
}

export interface CaptchaFieldProps {
  token: string
  error?: string
  /** Bump this value to render a fresh widget after a rejected attempt. */
  resetKey?: number
  onChange: (token: string) => void
}

export default function CaptchaField({ token, error, resetKey = 0, onChange }: CaptchaFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const onChangeRef = useRef(onChange)
  const [status, setStatus] = useState<CaptchaStatus>('loading')
  const provider = getProvider()
  const siteKey = getSiteKey()
  const helpId = useId()
  const errorId = useId()

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!siteKey) return

    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let widgetId: string | number | null = null

    setStatus('loading')
    onChangeRef.current('')

    loadCaptchaScript(provider)
      .then(() => {
        if (cancelled) return

        const api = getWidgetApi(provider)
        if (!api) throw new Error('Captcha no disponible')

        container.replaceChildren()
        widgetId = api.render(container, {
          sitekey: siteKey,
          theme: 'light',
          callback: (value) => onChangeRef.current(value),
          'error-callback': () => onChangeRef.current(''),
          'expired-callback': () => onChangeRef.current(''),
        })
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('error')
        onChangeRef.current('')
      })

    return () => {
      cancelled = true
      if (widgetId === null) return

      try {
        getWidgetApi(provider)?.remove(widgetId)
      } catch {
        // The widget may already be gone after a reload or navigation.
      }
    }
  }, [provider, resetKey, siteKey])

  if (!siteKey) {
    return (
      <div
        className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        role="alert"
      >
        La verificación de seguridad no está configurada. No se pueden crear pedidos en este
        momento.
      </div>
    )
  }

  return (
    <div>
      <div
        ref={containerRef}
        role="group"
        aria-label="Verificación de seguridad"
        aria-describedby={`${helpId}${error ? ` ${errorId}` : ''}`}
        className="min-h-[65px]"
      />
      {status === 'loading' ? (
        <p className="mt-1 text-xs text-gray-500" role="status">
          Cargando verificación…
        </p>
      ) : null}
      {status === 'error' ? (
        <p className="mt-1 text-sm text-red-600" role="alert">
          No pudimos cargar la verificación. Recarga la página e inténtalo de nuevo.
        </p>
      ) : null}
      <p id={helpId} className="mt-1 text-xs text-gray-500">
        Verificación de seguridad para proteger la tienda de pedidos automatizados.
      </p>
      {token ? (
        <span className="sr-only" role="status">
          Verificación completada.
        </span>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
