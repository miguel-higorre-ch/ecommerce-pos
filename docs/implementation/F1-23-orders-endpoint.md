# F1-23 — Orders endpoint (captcha + rate limiting)

## Purpose

`create_order` must not be callable directly with the public `anon` key: the key
ships in the browser bundle, so captcha and rate limits enforced only in the SPA
can be bypassed. F1-23 makes the Lambda the only entry point for guest orders.

```
Browser checkout
  └─ POST /api/orders   (Amplify /api/* rewrite → API Gateway → Lambda)
       ├─ validate JSON + zod payload            → 400 / 413
       ├─ fixed-window limit per IP (hashed)     → 429
       ├─ verify Turnstile/hCaptcha token        → 403 / 503
       ├─ fixed-window limit per phone (hashed)  → 429
       └─ Supabase RPC create_order (service_role) → 201 / 400 / 502 / 503
```

The browser only receives `order_number`, `public_token`, `total` and
`expires_at`. It never receives the service-role key, the captcha secret, IP
hashes or phone hashes.

## Endpoint contract

`POST /orders` (same-origin `/api/orders` in Amplify).

Request:

```json
{
  "idempotencyKey": "string (8..200)",
  "captchaToken": "string (1..4096)",
  "payload": {
    "customer_name": "Ana Pérez",
    "customer_phone": "71234567",
    "customer_email": "",
    "delivery_method": "pickup",
    "delivery_address": "",
    "doc_type": "",
    "doc_number": "",
    "legal_name": "",
    "payment_method": "manual_qr",
    "items": [{ "product_id": "uuid", "quantity": 2 }]
  }
}
```

Successful response (`201`): the existing `createOrderResultSchema` object
(`order_number`, `public_token`, `total`, `expires_at`).

| Status | When | Body code |
|---|---|---|
| 400 | malformed JSON, schema error, `create_order` validation/stock error | `invalid_json`, `validation_error`, `order_rejected` |
| 403 | captcha token rejected | `captcha_failed` |
| 405 | non-POST | `method_not_allowed` |
| 413 | body > 64 KiB | `payload_too_large` |
| 429 | IP or phone fixed-window exceeded (includes `Retry-After`) | `rate_limited` |
| 502 | `create_order` returned an unexpected shape | `invalid_response` |
| 503 | captcha provider, rate-limit store or database unavailable | `captcha_unavailable`, `service_unavailable` |

## Security decisions

### Service role only in the Lambda

D-14 requires the storefront to carry only the `anon` key. Leaving
`create_order` executable by `anon`/`authenticated` would let anyone bypass the
Lambda with a direct PostgREST call. Migration
`20261215000001_orders_endpoint_security.sql` therefore:

- revokes `EXECUTE` on `public.create_order(jsonb, text)` from `PUBLIC`,
  `anon` and `authenticated`;
- grants it only to `service_role`;
- adds `private.order_rate_limits` and `public.consume_order_rate_limit(...)`,
  also restricted to `service_role`.

The handler uses `SUPABASE_SERVICE_ROLE_KEY` and deliberately has **no fallback
to the anon key** for order creation. `service_role` bypasses RLS, so the
handler surface is kept intentionally small: it calls only
`consume_order_rate_limit` and `create_order`, both controlled RPCs. The handler
never exposes the key and never echoes database internals for unexpected
failures.

Trade-off: a Lambda compromise exposes a key that bypasses RLS. Alternatives
(a restricted login role with grants only on the two RPCs) add credential-rotation
and connection-management work for a single-purpose handler; this is recorded as
an accepted assumption for review. The Lambda role itself should stay limited to
CloudWatch Logs.

### Rate limiting

Limits are stored in Postgres, not in Lambda memory, so every concurrent Lambda
instance shares the same counters. The RPC uses a fixed window and an atomic
`INSERT ... ON CONFLICT DO UPDATE`, so two simultaneous requests cannot both
consume the last slot.

Defaults (overridable per environment):

| Variable | Default | Meaning |
|---|---|---|
| `ORDER_RATE_LIMIT_IP` | `20` | attempts per IP per window |
| `ORDER_RATE_LIMIT_PHONE` | `3` | captcha-valid attempts per phone per window |
| `ORDER_RATE_LIMIT_WINDOW_SECONDS` | `600` | fixed window (10 minutes) |

The IP limit is consumed before captcha verification; the phone limit is
consumed only after a valid captcha. Buckets are
`ip:<HMAC-SHA256>` and `phone:<HMAC-SHA256>`; raw IPs and phones are never
stored. `ORDER_RATE_LIMIT_HASH_SECRET` is optional and defaults to
`CAPTCHA_SECRET`. The limiter fails closed (503) when Postgres is unavailable.

### Captcha

- `CAPTCHA_PROVIDER`: `turnstile` (default) or `hcaptcha`.
- `CAPTCHA_SECRET`: server-only secret, Lambda environment.
- `VITE_CAPTCHA_PROVIDER` / `VITE_CAPTCHA_SITE_KEY`: public widget config,
  Amplify environment. No secret is bundled.
- Tokens are verified with the provider `siteverify` endpoint, with a 5 s
  timeout and the client IP when available.
- A missing site key renders a configuration alert and the checkout cannot
  submit; it never falls back to a fake checkbox.

### Client IP

Behind the Amplify `/api/*` rewrite the immediate API Gateway peer is Amplify,
so the handler uses the first `X-Forwarded-For` entry and falls back to
`requestContext.http.sourceIp`. A forged header only changes which IP bucket is
consumed; it does not bypass captcha or the phone limit. The API stage must stay
non-public so callers cannot pick their own bucket arbitrarily.

## Configuration

Lambda (`serverless/template.yaml` parameters):

- `SupabaseUrl`, `SupabaseServiceRoleKey`
- `CaptchaProvider`, `CaptchaSecret`
- `OrdersRateLimitIp`, `OrdersRateLimitPhone`, `OrdersRateLimitWindowSeconds`

Amplify (storefront):

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `VITE_CAPTCHA_PROVIDER`, `VITE_CAPTCHA_SITE_KEY`
- optional `VITE_API_BASE_URL` only for preview/local stacks without the
  `/api/*` rewrite; it must point to the API stage root and that stage must
  allow the storefront origin via CORS. Production stays same-origin.

Never put `SUPABASE_SERVICE_ROLE_KEY` or `CAPTCHA_SECRET` in Amplify.

## Local verification

```bash
npx supabase db reset
npx supabase test db supabase/tests/order_rate_limit.test.sql
npx vitest run api/orders.test.ts
npm run test --workspace @storeops/storefront

# Real handler + create_order against the local stack (requires local keys):
$env:SUPABASE_URL = 'http://127.0.0.1:54321'
$env:SUPABASE_SERVICE_ROLE_KEY = '<local service role JWT>'
$env:SUPABASE_ANON_KEY = '<local anon JWT>'
npx vitest run api/orders.integration.test.ts
```

The integration test creates real orders, checks idempotency, exercises both
429 paths and confirms the anon key is denied on `create_order`.

## Rollback

The migration's down section (commented at the bottom of the file) restores the
previous grants and drops the limiter. Rolling back the API means redeploying
the previous SAM stack. If the frontend is rolled back while the database
migration stays applied, checkout stops working (the Lambda is the only
`create_order` entry point); roll back both together, or temporarily re-grant
`create_order` to `anon` only during a documented emergency.

## Risks and follow-ups

- **Service-role blast radius** — accepted for this single-purpose handler; a
  restricted DB role remains a possible hardening step.
- **No WAF** — rate limiting is application-level; a distributed attack can
  still create cost before limits apply. The API stage must not be public.
- **Hash secret rotation** — rotating the hash secret resets active counters,
  which is acceptable during a deploy.
- **Captcha dependency** — provider outages return 503 (fail closed). Monitor
  the `storeops-<stage>-orders-errors` alarm.
- **E2E fixture** — `e2e/staff-orders.spec.ts` now creates fixtures with the
  service role because `create_order` is no longer public.
