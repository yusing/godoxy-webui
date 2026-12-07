import { describe, expect, test } from 'bun:test'
import {
  ConfigDocumentSession,
  type ConfigFileTransport,
} from './config-session.svelte'

describe('config-session', () => {
  test('unidirectional Form <-> YAML sync, dirty state, and diff paths', async () => {
    const validateCalls: string[] = []
    const transport: ConfigFileTransport = {
      async getContent() {
        return 'autocert:\n  provider: local\n'
      },
      async setContent() {},
      async validateContent(_type, yamlText) {
        validateCalls.push(yamlText)
        return null
      },
    }

    const session = new ConfigDocumentSession<{ autocert?: { provider?: string; email?: string } }>({
      transport,
      validateDebounceMs: 15,
    })

    await session.load({ type: 'config', filename: 'config.yml' })
    expect(session.isLoading).toBe(false)
    expect(session.isDirty).toBe(false)
    expect(session.changedPaths).toEqual([])
    expect(session.parsedObject).toEqual({ autocert: { provider: 'local' } })

    session.updateFromForm({ autocert: { provider: 'cloudflare', email: 'ops@example.com' } })
    expect(session.isDirty).toBe(true)
    expect(session.yamlText).toContain('provider: cloudflare')
    expect(session.changedPaths).toContain('autocert.provider')
    expect(session.changedPaths).toContain('autocert.email')

    await new Promise((r) => setTimeout(r, 35))
    expect(validateCalls).toHaveLength(2)

    session.updateFromYaml('autocert: [unclosed')
    expect(session.isDirty).toBe(true)
    expect(session.validateError).not.toBeNull()
    expect(session.parsedObject).toEqual({
      autocert: { provider: 'cloudflare', email: 'ops@example.com' },
    })

    session.destroy()
  })

  test('debounces and aborts stale validation requests so newer edits win', async () => {
    const abortedSignals: AbortSignal[] = []
    let resolvers: ((err: { message: string } | null) => void)[] = []

    const transport: ConfigFileTransport = {
      async getContent() {
        return 'a: 1\n'
      },
      async setContent() {},
      validateContent(_type, _yamlText, signal) {
        abortedSignals.push(signal)
        return new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
          resolvers.push(resolve)
        })
      },
    }

    const session = new ConfigDocumentSession<{ a?: number }>({
      transport,
      validateDebounceMs: 10,
    })

    await session.load({ type: 'config', filename: 'config.yml' })
    expect(abortedSignals).toHaveLength(1)
    session.updateFromYaml('a: 2\n')
    await new Promise((r) => setTimeout(r, 20))
    expect(abortedSignals).toHaveLength(2)

    session.updateFromYaml('a: 3\n')
    await new Promise((r) => setTimeout(r, 20))
    expect(abortedSignals).toHaveLength(3)
    expect(abortedSignals[0]?.aborted).toBe(true)
    expect(abortedSignals[1]?.aborted).toBe(true)
    expect(abortedSignals[2]?.aborted).toBe(false)

    resolvers[2]?.({ message: 'field a invalid' })
    await new Promise((r) => setTimeout(r, 5))
    expect(session.validateError).toEqual({ message: 'field a invalid' })

    session.destroy()
  })

  test('promotes isNewFile to false in-place on save without re-fetching', async () => {
    let getCalls = 0
    let savedYaml = ''

    const transport: ConfigFileTransport = {
      async getContent() {
        getCalls += 1
        return ''
      },
      async setContent(_file, yamlText) {
        savedYaml = yamlText
      },
      async validateContent() {
        return null
      },
    }

    const session = new ConfigDocumentSession<Record<string, unknown>>({
      transport,
      validateDebounceMs: 50,
    })

    await session.load({ type: 'provider', filename: 'apps.yml', isNewFile: true })
    expect(getCalls).toBe(0)
    expect(session.file.isNewFile).toBe(true)
    expect(session.isDirty).toBe(false)

    session.updateFromForm({ app: { scheme: 'http', host: 'localhost' } })
    expect(session.isDirty).toBe(true)

    const ok = await session.save()
    expect(ok).toBe(true)
    expect(savedYaml).toContain('scheme: http')
    expect(session.file.isNewFile).toBe(false)
    expect(session.isDirty).toBe(false)
    expect(session.savedAt).not.toBeNull()
    expect(getCalls).toBe(0)

    session.destroy()
  })

  test('multiple ConfigDocumentSession instances are completely isolated', async () => {
    const transport: ConfigFileTransport = {
      async getContent(file) {
        return file.filename === 'config.yml' ? 'webui:\n  aliases: [a]\n' : 'app:\n  host: h1\n'
      },
      async setContent() {},
      async validateContent() {
        return null
      },
    }

    const editorSession = new ConfigDocumentSession({ transport, validateDebounceMs: 50 })
    const settingsSession = new ConfigDocumentSession({ transport, validateDebounceMs: 50 })

    await Promise.all([
      editorSession.load({ type: 'provider', filename: 'apps.yml' }),
      settingsSession.load({ type: 'config', filename: 'config.yml' }),
    ])

    settingsSession.updateFromForm({ webui: { aliases: ['b'] } })
    expect(settingsSession.isDirty).toBe(true)
    expect(editorSession.isDirty).toBe(false)
    expect(editorSession.file.filename).toBe('apps.yml')

    editorSession.destroy()
    settingsSession.destroy()
  })

  test('tracks raw YAML comment/whitespace edits as dirty and clears errors on save', async () => {
    const transport: ConfigFileTransport = {
      async getContent() {
        return 'a: 1\n'
      },
      async setContent() {},
      async validateContent(_type, yamlText) {
        return yamlText.includes('bad') ? { message: 'invalid config' } : null
      },
    }

    const session = new ConfigDocumentSession<{ a?: number }>({
      transport,
      validateDebounceMs: 10,
    })

    await session.load({ type: 'config', filename: 'config.yml' })
    expect(session.isDirty).toBe(false)

    session.updateFromYaml('# header comment\na: 1\n')
    expect(session.isDirty).toBe(true)

    session.updateFromYaml('a: 1\nbad: true\n')
    await new Promise((r) => setTimeout(r, 20))
    expect(session.validateError).toEqual({ message: 'invalid config' })

    const ok = await session.save()
    expect(ok).toBe(true)
    expect(session.isDirty).toBe(false)
    expect(session.validateError).toBeNull()

    session.destroy()
  })
})
