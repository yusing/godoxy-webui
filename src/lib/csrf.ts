export const CSRF_COOKIE_NAME = 'godoxy_csrf'
export const CSRF_HEADER_NAME = 'X-CSRF-Token'
export const CSRF_WS_SUBPROTOCOL_PREFIX = 'csrf.'

const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export function isSafeHttpMethod(method?: string): boolean {
  return SAFE_HTTP_METHODS.has((method ?? 'GET').toUpperCase())
}

function stripMatchingQuotes(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1)
  }
  return value
}

export function getCSRFToken(cookieHeader?: string): string | null {
  const source =
    cookieHeader !== undefined
      ? cookieHeader
      : typeof document !== 'undefined'
        ? document.cookie
        : ''

  if (!source) return null

  const pairs = source.split(';')
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=')
    if (eqIndex === -1) continue
    const name = pair.slice(0, eqIndex).trim()
    if (name !== CSRF_COOKIE_NAME) continue

    const rawValue = pair.slice(eqIndex + 1).trim()
    if (!rawValue) return null

    let decoded = rawValue
    try {
      decoded = decodeURIComponent(rawValue)
    } catch {
      decoded = rawValue
    }

    const stripped = stripMatchingQuotes(decoded.trim())
    return stripped.length > 0 ? stripped : null
  }

  return null
}

export function getCSRFWebSocketProtocols(token?: string | null): string[] | undefined {
  const resolved = token === undefined ? getCSRFToken() : token
  if (!resolved) return undefined
  return [`${CSRF_WS_SUBPROTOCOL_PREFIX}${resolved}`]
}

export function createCsrfFetch(
  baseFetch: FetchLike = fetch,
  readToken: () => string | null = () => getCSRFToken()
): FetchLike {
  return (input, init) => {
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
    if (isSafeHttpMethod(method)) {
      return baseFetch(input, init)
    }

    const token = readToken()
    if (!token) {
      return baseFetch(input, init)
    }

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    )
    if (!headers.has(CSRF_HEADER_NAME)) {
      headers.set(CSRF_HEADER_NAME, token)
    }

    return baseFetch(input, {
      ...init,
      headers,
    })
  }
}

export const csrfFetch: FetchLike = createCsrfFetch()
