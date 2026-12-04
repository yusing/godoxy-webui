import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs, resolveTargets } from './args'
import { runCheck } from './check'
import { createReporter, createSilentReporter } from './output'
import { runSort } from './sort'
import { runSync } from './sync'

const ROOT = join(process.cwd(), 'node_modules', '.i18n-test')
const LOCALES = join(ROOT, 'locales')

const EXAMPLE = `[meta]
id=en-US
name=English (US)
for="GODOXY_VERSION"

[common]
cancel=Cancel
save=Save
`

const ZH = `[meta]
id=zh-CN
name=简体中文
for="GODOXY_VERSION"

[common]
save=保存
`

function writeFixture(options: {
  keys?: unknown
  example?: string
  locales?: Record<string, string>
}) {
  writeFileSync(
    join(ROOT, 'keys.json'),
    JSON.stringify(options.keys ?? [{ group: 'common', keys: ['cancel', 'save'] }], null, 4)
  )
  writeFileSync(join(LOCALES, 'lang-region.example.ini'), options.example ?? EXAMPLE)
  const locales = options.locales ?? { 'zh-CN.ini': ZH }
  for (const [name, text] of Object.entries(locales)) {
    writeFileSync(join(LOCALES, name), text)
  }
}

function readLocale(name: string) {
  return readFileSync(join(LOCALES, name), 'utf8')
}

beforeEach(() => {
  rmSync(ROOT, { recursive: true, force: true })
  mkdirSync(LOCALES, { recursive: true })
  process.env.GODOXY_I18N_ROOT = ROOT
})

afterEach(() => {
  rmSync(ROOT, { recursive: true, force: true })
  delete process.env.GODOXY_I18N_ROOT
})

describe('parseArgs', () => {
  test('reads the command, targets and --file list', () => {
    const options = parseArgs(['check', '--keys', '--JSON', '--file', 'zh-CN.ini', 'zh-TW.ini'])
    expect(options.command).toBe('check')
    expect(options.json).toBe(true)
    expect(options.keys).toBe(true)
    expect(options.files).toEqual(['zh-CN.ini', 'zh-TW.ini'])
    expect(resolveTargets(options, 'all')).toEqual({ keys: true, example: false, ini: false })

    const bare = parseArgs(['check'])
    expect(resolveTargets(bare, 'all')).toEqual({ keys: true, example: true, ini: true })

    const sortBare = parseArgs(['sort'])
    expect(resolveTargets(sortBare, 'none')).toEqual({ keys: false, example: false, ini: false })
  })
})

describe('runCheck', () => {
  test('reports a missing translation as a warning and keeps the run green', () => {
    writeFixture({})
    const reporter = createSilentReporter('check')
    const result = runCheck({ keys: true, example: true, ini: true }, [], reporter)

    expect(result.ok).toBe(true)
    expect(
      reporter.report.warn.some(message => message.includes('missing key "common.cancel"'))
    ).toBe(true)
    expect(reporter.report.error).toEqual([])
  })

  test('--keys ignores a broken locale file', () => {
    writeFixture({ locales: { 'zh-CN.ini': '[common]\nsave=1\n' } })
    const reporter = createSilentReporter('check')
    const result = runCheck({ keys: true, example: false, ini: false }, [], reporter)

    expect(result.ok).toBe(true)
    expect(reporter.report.error).toEqual([])
  })

  test('--ini fails on duplicate ids', () => {
    writeFixture({
      locales: {
        'zh-CN.ini': ZH,
        'zh-TW.ini': '[meta]\nid=zh-CN\nname=繁體中文\nfor="GODOXY_VERSION"\n',
      },
    })
    const reporter = createSilentReporter('check')
    const result = runCheck({ keys: false, example: false, ini: true }, [], reporter)

    expect(result.ok).toBe(false)
    expect(reporter.report.error.some(message => message.includes('already used by'))).toBe(true)
  })

  test('--example fails when the fallback and the key list disagree', () => {
    writeFixture({ example: `${EXAMPLE}extra=Extra\n` })
    const reporter = createSilentReporter('check')
    const result = runCheck({ keys: false, example: true, ini: false }, [], reporter)

    expect(result.ok).toBe(false)
    expect(
      reporter.report.error.some(message => message.includes('not declared in keys.json'))
    ).toBe(true)
  })
})

describe('runSync', () => {
  test('fills missing keys from the fallback without touching translations', () => {
    writeFixture({})
    const reporter = createSilentReporter('sync')
    expect(runSync([], reporter)).toBe(true)

    const text = readLocale('zh-CN.ini')
    expect(text).toContain('save=保存')
    expect(text).toContain('cancel=Cancel')
    expect(reporter.report.info.some(message => message.includes('added 1 key'))).toBe(true)
  })
})

describe('runSort', () => {
  test('sorts keys.json and locale files, and does nothing without a target', () => {
    writeFixture({
      keys: [
        { group: 'nav', keys: ['z', 'a'] },
        { group: 'app', keys: ['b'] },
      ],
      example:
        '[meta]\nid=en-US\nname=English (US)\nfor="GODOXY_VERSION"\n\n[common]\nsave=Save\ncancel=Cancel\n',
      locales: {
        'zh-CN.ini':
          '[meta]\nid=zh-CN\nname=简体中文\nfor="GODOXY_VERSION"\n\n[common]\nsave=保存\ncancel=取消\n',
      },
    })

    const noop = createSilentReporter('sort')
    expect(runSort({ keys: false, example: false, ini: false }, [], noop)).toBe(true)
    expect(readLocale('zh-CN.ini')).toContain('save=保存\ncancel=取消')

    const reporter = createSilentReporter('sort')
    expect(runSort({ keys: true, example: true, ini: true }, [], reporter)).toBe(true)

    const keys = JSON.parse(readFileSync(join(ROOT, 'keys.json'), 'utf8')) as {
      group: string
      keys: string[]
    }[]
    expect(keys.map(entry => entry.group)).toEqual(['app', 'nav'])
    expect(keys[1]?.keys).toEqual(['a', 'z'])
    expect(readLocale('zh-CN.ini')).toContain('cancel=取消\nsave=保存')

    const again = createSilentReporter('sort')
    runSort({ keys: true, example: true, ini: true }, [], again)
    expect(again.report.info.every(message => message.includes('already sorted'))).toBe(true)
  })
})

describe('reporter', () => {
  test('prints one JSON line and maps the result to an exit code', () => {
    const lines: string[] = []
    const original = console.log
    console.log = (...args: unknown[]) => {
      lines.push(args.map(String).join(' '))
    }
    try {
      const json = createReporter('check', true)
      json.info('hello')
      expect(json.flush(true)).toBe(0)
      expect(lines).toHaveLength(1)
      expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
        command: 'check',
        ok: true,
        info: ['hello'],
      })

      const text = createReporter('sync', false)
      text.warn('careful')
      expect(text.flush(false)).toBe(1)
      expect(lines[1]).toBe('[warn][i18n:sync]careful')
    } finally {
      console.log = original
    }
  })
})
