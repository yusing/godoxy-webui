import { describe, expect, test } from 'bun:test'
import { getDiffs } from './diff'

describe('diff', () => {
  test('returns empty array for deeply equal objects', () => {
    expect(getDiffs({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } })).toEqual([])
  })

  test('returns dotted paths up to maxDepth', () => {
    const orig = {
      autocert: { provider: 'local', email: 'a@b.com' },
      providers: { docker: { local: 'unix:///var/run/docker.sock' } },
      deep: { l1: { l2: { l3: 'old' } } },
    }
    const curr = {
      autocert: { provider: 'cloudflare', email: 'a@b.com' },
      providers: { docker: { local: 'tcp://1.2.3.4:2375' } },
      deep: { l1: { l2: { l3: 'new' } } },
    }
    const diffs = getDiffs(orig, curr, 3)
    expect(diffs).toContain('autocert.provider')
    expect(diffs).toContain('providers.docker.local')
    expect(diffs).toContain('deep.l1.l2')
    expect(diffs).not.toContain('autocert.email')
  })

  test('handles undefined baseline or current objects', () => {
    expect(getDiffs(undefined, { a: 1, b: 2 })).toEqual(['a', 'b'])
    expect(getDiffs({ x: 1 }, undefined)).toEqual(['x'])
  })
})
