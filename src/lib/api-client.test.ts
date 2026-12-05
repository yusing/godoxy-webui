import { describe, expect, test } from 'bun:test'
import {
  GoDoxyApiClient,
  createAbortableRequest,
  isAbortError,
  normalizeGoDoxyError,
} from './api-client'

describe('api-client', () => {
  test('sets text/plain Content-Type and preserves raw YAML string on file.validate', async () => {
    let capturedBody: BodyInit | null | undefined
    let capturedContentType: string | null | undefined

    const mockFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedBody = init?.body
      capturedContentType = new Headers(init?.headers).get('Content-Type')
      return new Response(JSON.stringify({ message: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const client = new GoDoxyApiClient(mockFetch)
    await client.file.validate({ type: 'config' }, 'autocert:\n  provider: local\n')

    expect(capturedContentType).toBe('text/plain')
    expect(capturedBody).toBe('autocert:\n  provider: local\n')
  })

  test('normalizes flat, nested, HttpResponse, and string errors into GoDoxyError', () => {
    expect(normalizeGoDoxyError('bad yaml')).toEqual({ message: 'bad yaml' })
    expect(normalizeGoDoxyError(new Error('network down'))).toEqual({ message: 'network down' })
    expect(
      normalizeGoDoxyError({
        status: 417,
        error: {
          subject: 'config.yml',
          message: 'validation failed',
          extras: ['line 2 invalid', { subject: 'autocert', err: 'missing email' }],
        },
      })
    ).toEqual({
      status: 417,
      subject: 'config.yml',
      message: 'validation failed',
      extras: ['line 2 invalid', { subject: 'autocert', err: 'missing email', message: 'missing email' }],
    })
  })

  test('createAbortableRequest aborts previous signal when creating next signal', () => {
    const req = createAbortableRequest()
    const s1 = req.nextSignal()
    expect(s1.aborted).toBe(false)
    const s2 = req.nextSignal()
    expect(s1.aborted).toBe(true)
    expect(s2.aborted).toBe(false)
    req.abort()
    expect(s2.aborted).toBe(true)
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true)
    expect(isAbortError(new Error('other'))).toBe(false)
  })
})
