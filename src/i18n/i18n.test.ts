import { describe, expect, test } from 'bun:test'
import {
  annotateSchemaI18n,
  buildManifest,
  diffLocaleAgainstSource,
  extractCheatsheetEntries,
  extractSchemaEntries,
  shortSourceHash,
} from './generated'
import { createI18nBridge, resolveLocale } from './index.svelte'

describe('i18n locale resolution & reactive bridge', () => {
  test('resolves explicit and system locales per Section 4.4 rules', () => {
    expect(resolveLocale('en', ['zh-TW'])).toBe('en')
    expect(resolveLocale('zh-CN', ['en-US'])).toBe('zh-CN')
    expect(resolveLocale('zh-TW', ['en-US'])).toBe('zh-TW')

    expect(resolveLocale('system', ['zh-Hant'])).toBe('zh-TW')
    expect(resolveLocale('system', ['zh-TW'])).toBe('zh-TW')
    expect(resolveLocale('system', ['zh-HK'])).toBe('zh-TW')
    expect(resolveLocale('system', ['zh-MO'])).toBe('zh-TW')
    expect(resolveLocale('system', ['zh-Hant-TW'])).toBe('zh-TW')

    expect(resolveLocale('system', ['zh-CN'])).toBe('zh-CN')
    expect(resolveLocale('system', ['zh-SG'])).toBe('zh-CN')
    expect(resolveLocale('system', ['zh'])).toBe('zh-CN')

    expect(resolveLocale('system', ['fr-FR', 'de-DE'])).toBe('en')
    expect(resolveLocale('system', [])).toBe('en')
  })

  test('reactive i18n bridge switches locales and serves translation, schema, and cheatsheet namespaces', async () => {
    const bridge = createI18nBridge('en')
    expect(bridge.locale).toBe('en')
    expect(bridge.t('app.logout')).toBe('Logout')
    await bridge.loadNamespace('cheatsheet', 'en')
    expect(bridge.tCheatsheet('sections.matchers.title')).toBe('Conditions')

    bridge.setLocale('zh-TW')
    await bridge.loadLocale('zh-TW')
    expect(bridge.locale).toBe('zh-TW')
    expect(bridge.t('app.logout')).toBe('登出')

    bridge.setLocale('zh-CN')
    await bridge.loadLocale('zh-CN')
    expect(bridge.locale).toBe('zh-CN')
    expect(bridge.t('app.logout')).toBe('退出登录')
  })
})

describe('i18n generated schema/cheatsheet extraction & staleness guards', () => {
  test('annotateSchemaI18n preserves deterministic precedence and path sanitization', () => {
    const schema = {
      title: 'Root',
      properties: {
        'my field!': {
          title: 'My Field',
          description: 'A field',
        },
        customBase: {
          'x-i18n': 'custom.base',
          title: 'Base Title',
          description: 'Base Desc',
        },
        explicitKeys: {
          'x-i18n-title': 'explicit.title',
          'x-i18n-desc': 'explicit.desc',
          title: 'Explicit Title',
          description: 'Explicit Desc',
        },
      },
      definitions: {
        SubDef: {
          anyOf: [{ title: 'Option A' }],
        },
      },
    }

    annotateSchemaI18n(schema, 'test')
    const entries = extractSchemaEntries(schema, 'test')

    expect(entries['test.title']).toBe('Root')
    expect(entries['test.my_field_.title']).toBe('My Field')
    expect(entries['test.my_field_.description']).toBe('A field')
    expect(entries['custom.base.title']).toBe('Base Title')
    expect(entries['custom.base.description']).toBe('Base Desc')
    expect(entries['explicit.title']).toBe('Explicit Title')
    expect(entries['explicit.desc']).toBe('Explicit Desc')
    expect(entries['test.SubDef.anyOf_0.title']).toBe('Option A')
  })

  test('extractCheatsheetEntries extracts section and entry keys', () => {
    const entries = extractCheatsheetEntries({
      sections: [
        {
          id: 'matchers',
          title: 'Conditions',
          description: 'Match requests',
          entries: [
            {
              id: 'matcher-path',
              summary: 'Match request path',
              args: [{ name: 'pattern', description: 'Glob or regex pattern' }],
            },
          ],
        },
      ],
    })

    expect(entries).toEqual({
      'entries.matcher-path.args.pattern': 'Glob or regex pattern',
      'entries.matcher-path.summary': 'Match request path',
      'sections.matchers.description': 'Match requests',
      'sections.matchers.title': 'Conditions',
    })
  })

  test('shortSourceHash and diffLocaleAgainstSource detect missing, extra, and stale keys', () => {
    expect(shortSourceHash('  hello world  ')).toBe(shortSourceHash('hello world'))
    expect(shortSourceHash('hello world')).toHaveLength(8)

    const source = { a: 'Alpha v2', b: 'Beta' }
    const manifest = buildManifest({ schema: { a: 'Alpha v1', b: 'Beta' }, cheatsheet: {} })
    const locale = { a: '阿尔法', c: 'Extra' }

    const diff = diffLocaleAgainstSource(source, locale, manifest.schema)
    expect(diff).toEqual({
      missing: ['b'],
      extra: ['c'],
      stale: ['a'],
    })
  })
})
