#!/usr/bin/env node
// Local HTTP bridge for storefront development.
//
// Runs the real Lambda handler from api/orders.ts on http://127.0.0.1:3001.
// The storefront Vite dev server proxies /api/* to this port, or
// VITE_API_BASE_URL=http://127.0.0.1:3001 can call it directly.
//
// LOCAL DEVELOPMENT ONLY. It uses the local Supabase demo keys and the
// Cloudflare Turnstile always-pass test secret by default. Override any value
// with environment variables; never point this bridge at production.
//
// Manual start:
//   node scripts/local-api-bridge.mjs
//   pwsh -File scripts/start-local-api.ps1
//   npm run api:local

import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Local Supabase CLI defaults (well-known demo keys, local stack only).
const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321'
const LOCAL_SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'
// Cloudflare Turnstile test secret ("always passes"), matching the test site
// key configured in apps/storefront/.env.local.
const LOCAL_TURNSTILE_SECRET = '1x0000000000000000000000000000000AA'

function setDefault(name, value) {
  if (!process.env[name]?.trim()) process.env[name] = value
}

const usesDefaultServiceRoleKey = !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
setDefault('SUPABASE_URL', LOCAL_SUPABASE_URL)
setDefault('SUPABASE_SERVICE_ROLE_KEY', LOCAL_SERVICE_ROLE_KEY)
setDefault('CAPTCHA_PROVIDER', 'turnstile')
setDefault('CAPTCHA_SECRET', LOCAL_TURNSTILE_SECRET)
setDefault('ORDER_RATE_LIMIT_HASH_SECRET', 'local-dev-order-rate-limit-secret')

const host = process.env.LOCAL_API_HOST?.trim() || '127.0.0.1'
const port = Number(process.env.LOCAL_API_PORT || process.env.PORT || 3001)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`[local-api] Puerto inválido: ${process.env.LOCAL_API_PORT ?? process.env.PORT}`)
  process.exit(1)
}

// Bundle the TypeScript Lambda handler so plain Node can execute it with the
// same code path used in production (no duplicated handler logic).
const bundleDir = path.join(repoRoot, 'node_modules', '.cache', 'storeops-local-api')
const bundlePath = path.join(bundleDir, 'orders.cjs')
mkdirSync(bundleDir, { recursive: true })

try {
  await build({
    entryPoints: [path.join(repoRoot, 'api', 'orders.ts')],
    outfile: bundlePath,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    logLevel: 'silent',
  })
} catch (error) {
  console.error('[local-api] No se pudo compilar api/orders.ts:', error)
  process.exit(1)
}

const require = createRequire(import.meta.url)
const { handler } = require(bundlePath)

function allowedOrigin(origin) {
  if (!origin) return null
  try {
    const url = new URL(origin)
    if (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    ) {
      return origin
    }
  } catch {
    // Ignore malformed Origin headers.
  }
  return null
}

function normalizeIp(address) {
  if (!address) return '127.0.0.1'
  return address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res, statusCode, body, headers) {
  const payload = JSON.stringify(body)
  res.writeHead(statusCode, {
    ...headers,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  })
  res.end(payload)
}

const server = createServer(async (req, res) => {
  const startedAt = Date.now()
  const method = req.method ?? 'GET'
  const url = new URL(req.url ?? '/', `http://${host}:${port}`)
  const pathname = url.pathname.replace(/\/+$/, '') || '/'
  const origin = allowedOrigin(req.headers.origin)

  const baseHeaders = {
    'Cache-Control': 'no-store',
    ...(origin
      ? {
          'Access-Control-Allow-Origin': origin,
          Vary: 'Origin',
        }
      : {}),
  }

  const log = (statusCode) => {
    console.log(`[local-api] ${method} ${pathname} -> ${statusCode} (${Date.now() - startedAt} ms)`)
  }

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      ...baseHeaders,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600',
    })
    res.end()
    log(204)
    return
  }

  if (pathname === '/health' && method === 'GET') {
    sendJson(res, 200, { ok: true, service: 'storeops-local-api-bridge' }, baseHeaders)
    log(200)
    return
  }

  if (pathname !== '/orders' && pathname !== '/api/orders') {
    sendJson(res, 404, { error: 'Ruta no encontrada', code: 'not_found' }, baseHeaders)
    log(404)
    return
  }

  try {
    const rawBody = await readBody(req)
    const headers = {}
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue
      headers[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value
    }

    const event = {
      version: '2.0',
      routeKey: 'POST /orders',
      rawPath: '/orders',
      rawQueryString: url.searchParams.toString(),
      headers,
      requestContext: {
        accountId: 'local',
        apiId: 'local',
        domainName: host,
        domainPrefix: 'local',
        http: {
          method,
          path: '/orders',
          protocol: 'HTTP/1.1',
          sourceIp: normalizeIp(req.socket.remoteAddress),
          userAgent: headers['user-agent'] ?? 'local-api-bridge',
        },
        requestId: randomUUID(),
        routeKey: 'POST /orders',
        stage: '$default',
        time: new Date().toISOString(),
        timeEpoch: Date.now(),
      },
      body: rawBody,
      isBase64Encoded: false,
    }

    const result = await handler(event)
    const statusCode = typeof result?.statusCode === 'number' ? result.statusCode : 502
    const responseHeaders = { ...baseHeaders }

    if (result?.headers && typeof result.headers === 'object') {
      for (const [key, value] of Object.entries(result.headers)) {
        if (typeof value === 'string' || typeof value === 'number') {
          responseHeaders[key] = String(value)
        }
      }
    }

    const body = typeof result?.body === 'string' ? result.body : ''
    res.writeHead(statusCode, responseHeaders)
    res.end(body)
    log(statusCode)
  } catch (error) {
    console.error('[local-api] Error inesperado en el puente local:', error)
    if (!res.headersSent) {
      sendJson(
        res,
        500,
        { error: 'Error interno del puente local', code: 'local_bridge_error' },
        baseHeaders,
      )
    } else {
      res.end()
    }
    log(500)
  }
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `[local-api] El puerto ${port} ya está en uso. Detén el proceso que lo ocupa o define LOCAL_API_PORT.`,
    )
  } else {
    console.error('[local-api] Error del servidor:', error)
  }
  process.exit(1)
})

server.listen(port, host, () => {
  console.log(`[local-api] Puente local escuchando en http://${host}:${port}`)
  console.log(`[local-api] Supabase: ${process.env.SUPABASE_URL}`)
  console.log(
    `[local-api] service_role: ${usesDefaultServiceRoleKey ? 'clave demo local por defecto' : 'desde SUPABASE_SERVICE_ROLE_KEY'}`,
  )
  console.log(
    `[local-api] Captcha: ${process.env.CAPTCHA_PROVIDER} (${process.env.CAPTCHA_SECRET === LOCAL_TURNSTILE_SECRET ? 'secreto de prueba local' : 'secreto desde CAPTCHA_SECRET'})`,
  )
  console.log('[local-api] Rutas: POST /orders, POST /api/orders, GET /health')
})

function shutdown(signal) {
  console.log(`[local-api] ${signal} recibido, cerrando...`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 2000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
