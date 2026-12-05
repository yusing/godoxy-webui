import { describe, expect, test } from 'bun:test'
import {
  CSRF_HEADER_NAME,
  createCsrfFetch,
  getCSRFToken,
  getCSRFWebSocketProtocols,
  isSafeHttpMethod,
} from './csrf'

describe('csrf', () => {
  test('parses godoxy_csrf cookie with decodeURIComponent and strips matching quotes', () => {
    expect(getCSRFToken('foo=1; godoxy_csrf=abc123; bar=2')).toBe('abc123')
    expect(getCSRFToken('godoxy_csrf=%22quoted%2Btoken%22')).toBe('quoted+token')
    expect(getCSRFToken('godoxy_csrf="raw-quoted"')).toBe('raw-quoted')
    expect(getCSRFToken('godoxy_csrf="unmatched')).toBe('"unmatched')
    expect(getCSRFToken('godoxy_csrf=%E0%A4%A')).toBe('%E0%A4%A')
    expect(getCSRFToken('other=value')).toBeNull()
    expect(getCSRFToken('godoxy_csrf=')).toBeNull()
    expect(getCSRFToken('')).toBeNull()
  })

  test('identifies safe vs unsafe HTTP methods', () => {
    expect(isSafeHttpMethod()).toBe(true)
    expect(isSafeHttpMethod('get')).toBe(true)
    expect(isSafeHttpMethod('HEAD')).toBe(true)
    expect(isSafeHttpMethod('OPTIONS')).toBe(true)
    expect(isSafeHttpMethod('POST')).toBe(false)
    expect(isSafeHttpMethod('PUT')).toBe(false)
    expect(isSafeHttpMethod('DELETE')).toBe(false)
    expect(isSafeHttpMethod('PATCH')).toBe(false)
  })

  test('builds WS subprotocol array when token is present', () => {
    expect(getCSRFWebSocketProtocols('tok123')).toEqual(['csrf.tok123'])
    expect(getCSRFWebSocketProtocols(null)).toBeUndefined()
    expect(getCSRFWebSocketProtocols('')).toBeUndefined()
  })

  test('csrfFetch attaches X-CSRF-Token only on unsafe methods', async () => {
    const calls: { url: string; method?: string; token: string | null }[] = []
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      calls.push({
        url: String(input),
        method: init?.method,
        token: headers.get(CSRF_HEADER_NAME),
      })
      return new Response('ok', { status: 200 })
    }

    const wrapped = createCsrfFetch(mockFetch, () => 'secret-token')

    await wrapped('/api/v1/version', { method: 'GET' })
    await wrapped('/api/v1/auth/check', { method: 'HEAD' })
    await wrapped('/api/v1/version', { method: 'OPTIONS' })
    await wrapped('/api/v1/file/content', { method: 'PUT', body: 'a: 1' })
    await wrapped('/api/v1/file/validate', {
      method: 'POST',
      headers: { [CSRF_HEADER_NAME]: 'explicit-token' },
    })

    expect(calls[0]?.token).toBeNull()
    expect(calls[1]?.token).toBeNull()
    expect(calls[2]?.token).toBeNull()
    expect(calls[3]?.token).toBe('secret-token')
    expect(calls[4]?.token).toBe('explicit-token')
  })
})
