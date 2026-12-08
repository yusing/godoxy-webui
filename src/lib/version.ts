import { api } from '@/lib/api-client'

let request: Promise<string> | undefined

/**
 * Running GoDoxy version (e.g. "v0.34.4"), fetched once and shared by the
 * title bar and command palette. Resolves to "" when the request fails, such as
 * while signed out or offline, so callers can treat the version as optional.
 */
export function loadVersion(): Promise<string> {
  request ??= api.version
    .version({ format: 'text' })
    .then(res => (typeof res.data === 'string' ? res.data.trim().replace(/^"|"$/g, '') : ''))
    .catch(() => {
      // Retry on the next call instead of caching the failure.
      request = undefined
      return ''
    })
  return request
}
