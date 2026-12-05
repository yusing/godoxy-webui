import { EditorState } from '@codemirror/state'
import { describe, expect, test } from 'bun:test'
import { createYamlExtensions, parseYamlSafe } from './yaml'

describe('codemirror yaml helpers', () => {
  test('creates YAML extensions with optional schema and readOnly flag', () => {
    const ext = createYamlExtensions({
      schema: {
        type: 'object',
        properties: {
          autocert: { type: 'object' },
        },
      },
      readOnly: true,
    })
    const state = EditorState.create({
      doc: 'autocert:\n  provider: local\n',
      extensions: ext,
    })
    expect(state.readOnly).toBe(true)
    expect(state.doc.toString()).toContain('provider: local')
  })

  test('parseYamlSafe returns parsed object or error string', () => {
    expect(parseYamlSafe('a: 1\nb: two')).toEqual({ ok: true, value: { a: 1, b: 'two' } })
    const bad = parseYamlSafe('a: [1, 2')
    expect(bad.ok).toBe(false)
  })
})
