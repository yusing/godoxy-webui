import { describe, expect, it } from 'bun:test'
import { buildErrorTree, renderAnsiToSafeHtml } from './error-tree'

describe('error-tree', () => {
  it('flattens hierarchical subject chains into dotted prefixes', () => {
    const tree = buildErrorTree({
      subjects: ['providers', 'docker', 'app'],
      err: 'invalid port',
    })
    expect(tree).toHaveLength(1)
    expect(tree[0]?.subject).toBe('providers.docker.app')
    expect(tree[0]?.message).toBe('invalid port')
  })

  it('nests extras under the parent error node', () => {
    const tree = buildErrorTree({
      err: 'validation failed',
      extras: [
        { subjects: ['autocert', 'email'], err: 'required' },
        'unexpected key',
      ],
    })
    expect(tree).toHaveLength(1)
    expect(tree[0]?.message).toBe('validation failed')
    expect(tree[0]?.children).toHaveLength(2)
    expect(tree[0]?.children[0]?.subject).toBe('autocert.email')
    expect(tree[0]?.children[0]?.message).toBe('required')
    expect(tree[0]?.children[1]?.message).toBe('unexpected key')
  })

  it('escapes HTML/XML while rendering ANSI escape sequences', () => {
    const html = renderAnsiToSafeHtml('\x1b[31m<script>alert(1)</script>\x1b[0m')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('<span')
  })

  it('flattens arrays and nested err wrappers cleanly', () => {
    const tree = buildErrorTree({
      err: [
        { subjects: ['routes', 'app'], err: 'duplicate alias' },
        { message: 'port conflict' },
      ],
    } as unknown as Record<string, unknown>)
    expect(tree).toHaveLength(2)
    expect(tree[0]?.subject).toBe('routes.app')
    expect(tree[0]?.message).toBe('duplicate alias')
    expect(tree[1]?.message).toBe('port conflict')
  })
})

