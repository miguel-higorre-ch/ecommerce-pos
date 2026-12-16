# Starts the local orders API bridge (real Lambda handler in api/orders.ts)
# on http://127.0.0.1:3001 for storefront development.
#
# Manual start:
#   pwsh -File scripts/start-local-api.ps1
#
# Optional overrides (set before running):
#   $env:LOCAL_API_PORT = '3001'
#   $env:SUPABASE_URL = 'http://127.0.0.1:54321'
#   $env:SUPABASE_SERVICE_ROLE_KEY = '<local service_role key>'
#   $env:CAPTCHA_PROVIDER = 'turnstile'
#   $env:CAPTCHA_SECRET = '<turnstile/hcaptcha secret>'
#
# LOCAL DEVELOPMENT ONLY. Defaults use the local Supabase demo keys and the
# Cloudflare Turnstile always-pass test secret. Never use production keys.

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

node scripts/local-api-bridge.mjs
exit $LASTEXITCODE
