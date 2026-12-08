import { describe, expect, test } from 'bun:test'
import { docsUrl } from './docs-url'

describe('docsUrl', () => {
  const base = 'https://docs.godoxy.dev'

  test('selects the docs for the running version', () => {
    expect(docsUrl('v0.34.4', base)).toBe('https://docs.godoxy.dev/?version=v0.34.4')
  })

  test('opens the latest docs when the version is unknown', () => {
    expect(docsUrl('', base)).toBe(base)
  })

  test('keeps a configured docs path', () => {
    expect(docsUrl('v0.34.4', 'https://example.com/godoxy-docs')).toBe(
      'https://example.com/godoxy-docs?version=v0.34.4'
    )
  })
})
