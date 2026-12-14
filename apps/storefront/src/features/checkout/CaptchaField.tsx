import { useId } from 'react'

interface CaptchaFieldProps {
  token: string
  error?: string
  onChange: (token: string) => void
}

function createCaptchaToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `captcha-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/**
 * Client-side anti-abuse widget. F1-23 replaces the token collection with
 * Turnstile/hCaptcha verification at the Lambda endpoint that calls
 * create_order; until then the token is sent with the payload and the RPC
 * ignores it.
 */
export default function CaptchaField({ token, error, onChange }: CaptchaFieldProps) {
  const inputId = useId()
  const helpId = `${inputId}-help`
  const errorId = `${inputId}-error`

  return (
    <div>
      <div
        className={`flex items-start gap-3 rounded-lg border bg-gray-50 px-4 py-3 ${
          error ? 'border-red-400' : 'border-gray-300'
        }`}
      >
        <input
          id={inputId}
          type="checkbox"
          checked={token.length > 0}
          onChange={(event) => onChange(event.target.checked ? createCaptchaToken() : '')}
          aria-describedby={`${helpId}${error ? ` ${errorId}` : ''}`}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <div>
          <label htmlFor={inputId} className="text-sm font-medium text-gray-900">
            No soy un robot
          </label>
          <p id={helpId} className="text-xs text-gray-500">
            Verificación de seguridad para proteger la tienda de pedidos automatizados.
          </p>
        </div>
      </div>
      {error ? (
        <p id={errorId} className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
