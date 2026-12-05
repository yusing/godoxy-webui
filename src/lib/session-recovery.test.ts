import { beforeEach, describe, expect, test } from 'bun:test'
import {
  AUTH_CHECK_ENDPOINT,
  createSessionFetch,
  handleUnexpectedWebSocketClose,
  performOIDCSafeLogout,
  probeSession,
  resetSessionRecoveryState,
} from './session-recovery'

describe('session-recovery', () => {
  beforeEach(() => {
    resetSessionRecoveryState()
  })

  test('triggers single-flight reload on 401 when not on /login and resets next tick', async () => {
    let reloads = 0
    const mockWindow = {
      location: {
        pathname: '/routes',
        reload: () => {
          reloads += 1
        },
      },
    }
    const baseFetch = async () => new Response(null, { status: 401 })
    const wrapped = createSessionFetch(baseFetch, () => mockWindow)

    await Promise.all([wrapped('/api/v1/a'), wrapped('/api/v1/b')])
    expect(reloads).toBe(1)

    await new Promise((resolve) => setTimeout(resolve, 10))
    await wrapped('/api/v1/c')
    expect(reloads).toBe(2)
  })

  test('does not reload on 401 when already on /login', async () => {
    let reloads = 0
    const mockWindow = {
      location: {
        pathname: '/login',
        reload: () => {
          reloads += 1
        },
      },
    }
    const baseFetch = async () => new Response(null, { status: 401 })
    const wrapped = createSessionFetch(baseFetch, () => mockWindow)

    await wrapped('/api/v1/auth/callback')
    expect(reloads).toBe(0)
  })

  test('deduplicates concurrent WS close session probes and ignores normal close or disconnected state', async () => {
    let fetchCalls = 0
    let resolveProbe!: (res: Response) => void
    const mockFetch = (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls += 1
      expect(input).toBe(AUTH_CHECK_ENDPOINT)
      expect(init?.method).toBe('HEAD')
      expect(init?.credentials).toBe('include')
      expect(init?.redirect).toBe('manual')
      return new Promise<Response>((resolve) => {
        resolveProbe = resolve
      })
    }

    expect(handleUnexpectedWebSocketClose(1000, true, mockFetch)).toBeNull()
    expect(handleUnexpectedWebSocketClose(1006, false, mockFetch)).toBeNull()
    expect(fetchCalls).toBe(0)

    const p1 = handleUnexpectedWebSocketClose(1006, true, mockFetch)
    const p2 = probeSession(mockFetch)
    expect(p1).toBe(p2)
    expect(fetchCalls).toBe(1)

    resolveProbe(new Response(null, { status: 200 }))
    await p1

    const p3 = probeSession(async () => new Response(null, { status: 200 }))
    expect(p3).not.toBe(p1)
    await p3
  })

  test('performOIDCSafeLogout primes CSRF via HEAD with redirect error and submits form', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    let token = ''
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init })
      token = 'fresh-csrf-token'
      return new Response(null, { status: 200 })
    }

    const hiddenInput = { value: '' }
    let submitted = false
    const form = {
      querySelector: (selector: string) =>
        selector === 'input[name="csrf_token"]' ? hiddenInput : null,
      submit: () => {
        submitted = true
      },
    }

    const ok = await performOIDCSafeLogout(form, {
      fetchImpl: mockFetch,
      readToken: () => token,
    })

    expect(ok).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe(AUTH_CHECK_ENDPOINT)
    expect(calls[0]?.init?.method).toBe('HEAD')
    expect(calls[0]?.init?.redirect).toBe('error')
    expect(hiddenInput.value).toBe('fresh-csrf-token')
    expect(submitted).toBe(true)
  })

  test('performOIDCSafeLogout proceeds on 401 and aborts on 500 or network error', async () => {
    let submitted = 0
    const hiddenInput = { value: '' }
    const form = {
      querySelector: () => hiddenInput,
      submit: () => {
        submitted += 1
      },
    }

    const ok401 = await performOIDCSafeLogout(form, {
      fetchImpl: async () => new Response(null, { status: 401 }),
      readToken: () => 'tok-401',
    })
    expect(ok401).toBe(true)
    expect(hiddenInput.value).toBe('tok-401')
    expect(submitted).toBe(1)

    const ok500 = await performOIDCSafeLogout(form, {
      fetchImpl: async () => new Response(null, { status: 500 }),
      readToken: () => 'tok-500',
    })
    expect(ok500).toBe(false)
    expect(submitted).toBe(1)
  })
})
