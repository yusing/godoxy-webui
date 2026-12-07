import {
  DEFAULT_PLAYGROUND_MOCK_REQUEST,
  DEFAULT_PLAYGROUND_MOCK_RESPONSE,
  type PlaygroundMockCookie,
  type PlaygroundMockRequest,
  type PlaygroundMockResponse,
} from '@/lib/persisted.svelte'

export interface PlaygroundPreset {
  id: string
  name: string
  description: string
  rules: string
  lang?: 'block' | 'yaml'
  mockRequest: PlaygroundMockRequest
  mockResponse?: PlaygroundMockResponse
}

export const DEFAULT_MOCK_REQUEST: PlaygroundMockRequest = DEFAULT_PLAYGROUND_MOCK_REQUEST
export const DEFAULT_MOCK_RESPONSE: PlaygroundMockResponse = DEFAULT_PLAYGROUND_MOCK_RESPONSE

function cloneMultiMap(map?: Record<string, string[]>): Record<string, string[]> {
  if (!map) return {}
  const out: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(map)) {
    out[k] = Array.isArray(v) ? [...v] : []
  }
  return out
}

function cloneCookies(
  cookies?: Array<{ name: string; value: string }>
): Array<{ name: string; value: string }> {
  if (!Array.isArray(cookies)) return []
  return cookies.map((c) => ({ name: c.name, value: c.value }))
}

export function cloneMockRequest(req: Partial<PlaygroundMockRequest> = {}): PlaygroundMockRequest {
  return {
    method: req.method ?? DEFAULT_MOCK_REQUEST.method,
    path: req.path ?? DEFAULT_MOCK_REQUEST.path,
    host: req.host ?? DEFAULT_MOCK_REQUEST.host,
    headers: cloneMultiMap(req.headers),
    query: cloneMultiMap(req.query),
    cookies: cloneCookies(req.cookies),
    body: req.body ?? '',
    remoteIP: req.remoteIP ?? DEFAULT_MOCK_REQUEST.remoteIP,
  }
}

export function cloneMockResponse(
  res: Partial<PlaygroundMockResponse> = {}
): PlaygroundMockResponse {
  return {
    statusCode: res.statusCode ?? DEFAULT_MOCK_RESPONSE.statusCode,
    headers: cloneMultiMap(res.headers),
    body: res.body ?? '',
  }
}

export const PLAYGROUND_PRESETS: readonly PlaygroundPreset[] = [
  {
    id: 'simple-path-rewrite',
    name: 'Simple Path Rewrite',
    description: 'Rewrite requests from /api/* to /v2/* before forwarding upstream.',
    rules: `path glob("/api/*") {
  rewrite /api/ /v2/
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/api/users',
      host: 'api.example.com',
    }),
  },
  {
    id: 'block-specific-method',
    name: 'Block Specific Method',
    description: 'Reject DELETE requests with HTTP 405 Method Not Allowed.',
    rules: `method DELETE {
  error 405 "DELETE method is not allowed"
}`,
    mockRequest: cloneMockRequest({
      method: 'DELETE',
      path: '/items/42',
      host: 'app.example.com',
    }),
  },
  {
    id: 'header-based-routing',
    name: 'Header-Based Routing',
    description: 'Route requests with X-Canary: true header to a canary upstream.',
    rules: `header X-Canary true {
  proxy http://canary-backend:8080
}
default {
  proxy http://stable-backend:8080
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/dashboard',
      host: 'app.example.com',
      headers: { 'X-Canary': ['true'] },
    }),
  },
  {
    id: 'testing-invalid-rules',
    name: 'Testing Invalid Rules',
    description: 'Demonstrates structured validation error reporting for invalid rule syntax.',
    rules: `unknown_matcher "/bad" {
  invalid_action 123
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/bad',
    }),
  },
  {
    id: 'cors-preflight',
    name: 'CORS Preflight',
    description: 'Handle OPTIONS preflight requests and CORS headers in separate rule blocks.',
    rules: `method OPTIONS &
header Origin https://example.com &
header Access-Control-Request-Method {
  set resp_header Access-Control-Allow-Origin $header(Origin)
  set resp_header Access-Control-Allow-Methods GET,POST,PUT,PATCH,DELETE,OPTIONS
  set resp_header Access-Control-Allow-Headers $header(Access-Control-Request-Headers)
  set resp_header Access-Control-Allow-Credentials true
  add resp_header Vary Origin
}

method OPTIONS &
header Origin https://example.com &
header Access-Control-Request-Method {
  error 204 ""
}

header Origin https://example.com {
  set resp_header Access-Control-Allow-Origin $header(Origin)
  set resp_header Access-Control-Allow-Credentials true
  add resp_header Vary Origin
}`,
    mockRequest: cloneMockRequest({
      method: 'OPTIONS',
      path: '/api/v1/data',
      host: 'api.example.com',
      headers: {
        Origin: ['https://example.com'],
        'Access-Control-Request-Method': ['GET'],
        'Access-Control-Request-Headers': ['Content-Type'],
      },
    }),
  },
  {
    id: 'ab-routing-cookie',
    name: 'A/B Routing via Cookie',
    description: 'Route users with ab_group=beta cookie to the beta route.',
    rules: `cookie ab_group beta {
  set header X-Variant beta
  proxy http://beta-app:3000
}
default {
  set header X-Variant control
  pass
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/',
      host: 'shop.example.com',
      cookies: [{ name: 'ab_group', value: 'beta' }],
    }),
  },
  {
    id: 'maintenance-mode',
    name: 'Maintenance Mode',
    description: 'Return 503 Service Unavailable for non-admin clients using separate rule blocks.',
    rules: `!header X-Admin-Bypass secret {
  set resp_header Retry-After "300"
}

!header X-Admin-Bypass secret {
  error 503 "Service temporarily unavailable for maintenance"
}

default {
  pass
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/',
      host: 'app.example.com',
    }),
  },
  {
    id: 'request-mutations',
    name: 'Request Mutations',
    description: 'Set, add, and remove request headers and query parameters before proxying.',
    rules: `path glob("/app/*") {
  set header X-Forwarded-App "godoxy"
  add query source "proxy"
  remove header X-Debug-Token
  pass
}`,
    mockRequest: cloneMockRequest({
      method: 'POST',
      path: '/app/submit',
      host: 'app.example.com',
      headers: {
        'Content-Type': ['application/json'],
        'X-Debug-Token': ['strip-me'],
      },
      body: '{"ok":true}',
    }),
    mockResponse: cloneMockResponse({
      statusCode: 200,
      headers: { 'Content-Type': ['application/json'] },
      body: '{"status":"accepted"}',
    }),
  },
  {
    id: 'log-then-proxy',
    name: 'Log then Proxy',
    description: 'Emit an informational log line before proxying the request.',
    rules: `path glob("/audit/*") {
  log info /dev/stdout "$req_method $req_path from $remote_host"
  pass
}`,
    mockRequest: cloneMockRequest({
      method: 'POST',
      path: '/audit/login',
      host: 'auth.example.com',
      remoteIP: '10.0.0.25',
    }),
  },
  {
    id: 'env-based-upstream',
    name: 'Env-based Upstream',
    description: 'Route traffic using SERVICE_HOST and SERVICE_PORT environment variables.',
    rules: `path glob("/service/**") {
  proxy https://\${SERVICE_HOST}:\${SERVICE_PORT}
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/service/health',
      host: 'api.example.com',
    }),
  },
  {
    id: 'websocket-upgrade',
    name: 'WebSocket Upgrade',
    description: 'Detect WebSocket upgrade requests and route to the realtime backend.',
    rules: `header Upgrade websocket & header Connection glob("*Upgrade*") {
  set header X-Realtime "true"
  proxy http://ws-backend:8081
}`,
    mockRequest: cloneMockRequest({
      method: 'GET',
      path: '/ws/stream',
      host: 'rt.example.com',
      headers: {
        Upgrade: ['websocket'],
        Connection: ['Upgrade'],
      },
    }),
  },
] as const

export function findPresetByIdOrName(query: string | null | undefined): PlaygroundPreset | null {
  if (!query) return null
  const normalized = query.trim().toLowerCase()
  if (!normalized) return null
  return (
    PLAYGROUND_PRESETS.find(
      (p) => p.id.toLowerCase() === normalized || p.name.toLowerCase() === normalized
    ) ?? null
  )
}

export interface KeyValueRow {
  key: string
  value: string
}

export function multiMapToRows(map: Record<string, string[]> | undefined): KeyValueRow[] {
  if (!map) return []
  const rows: KeyValueRow[] = []
  for (const [key, values] of Object.entries(map)) {
    if (!Object.hasOwn(map, key)) continue
    if (!Array.isArray(values) || values.length === 0) {
      rows.push({ key, value: '' })
    } else {
      for (const val of values) {
        rows.push({ key, value: val })
      }
    }
  }
  return rows
}

export function rowsToMultiMap(rows: KeyValueRow[]): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const row of rows) {
    const k = row.key.trim()
    if (!k) continue
    if (!Object.hasOwn(out, k)) {
      out[k] = []
    }
    out[k]!.push(row.value)
  }
  return out
}

export function cookiesToRows(cookies: PlaygroundMockCookie[] | undefined): KeyValueRow[] {
  if (!cookies) return []
  return cookies.map((c) => ({ key: c.name, value: c.value }))
}

export function rowsToCookies(rows: KeyValueRow[]): PlaygroundMockCookie[] {
  return rows
    .filter((r) => r.key.trim().length > 0)
    .map((r) => ({ name: r.key.trim(), value: r.value }))
}
