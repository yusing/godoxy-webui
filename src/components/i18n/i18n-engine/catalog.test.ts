import { describe, expect, test } from 'bun:test'
import { buildCatalog } from './catalog'

const KEYS = [{ group: 'common', keys: ['cancel', 'save'] }]

const EXAMPLE = `[meta]
id=en-US
name=English (US)
for="GODOXY_VERSION"

[common]
cancel=Cancel
save=Save
`

function file(fileName: string, text: string) {
  return { fileName, text }
}

function severityOf(issues: ReturnType<typeof buildCatalog>['issues'], code: string) {
  return issues.find(item => item.code === code)?.severity
}

describe('buildCatalog', () => {
  test('merges a translation over the fallback', () => {
    const { catalog, issues } = buildCatalog({
      keys: KEYS,
      files: [
        file('lang-region.example.ini', EXAMPLE),
        file(
          'zh-CN.ini',
          '[meta]\nid=zh-CN\nname=中文\nfor="GODOXY_VERSION"\n\n[common]\nsave=保存\n'
        ),
      ],
    })

    expect(issues.filter(item => item.severity === 'error')).toEqual([])
    expect(catalog.fallback.entries).toEqual({ 'common.cancel': 'Cancel', 'common.save': 'Save' })
    expect(catalog.languages).toHaveLength(1)
    expect(catalog.languages[0]?.entries['common.save']).toBe('保存')
    expect(catalog.languages[0]?.entries['common.cancel']).toBe('Cancel')
  })

  test('treats a locale with the fallback id as an alias', () => {
    const { catalog, issues } = buildCatalog({
      keys: KEYS,
      files: [
        file('lang-region.example.ini', EXAMPLE),
        file('en-US.ini', '[meta]\nid=en-US\nname=English (US)\nfor="GODOXY_VERSION"\n'),
      ],
    })

    expect(severityOf(issues, 'ini.missing_key')).toBeUndefined()
    expect(catalog.languages[0]?.entries).toEqual(catalog.fallback.entries)
  })

  test('reports duplicate ids, key set mismatches and bad files', () => {
    const duplicate = buildCatalog({
      keys: KEYS,
      files: [
        file('lang-region.example.ini', EXAMPLE),
        file('a.ini', '[meta]\nid=zh-CN\nname=中文\nfor="GODOXY_VERSION"\n'),
        file('b.ini', '[meta]\nid=zh-CN\nname=中文\nfor="GODOXY_VERSION"\n'),
      ],
    })
    expect(severityOf(duplicate.issues, 'meta.duplicate_id')).toBe('error')

    const mismatch = buildCatalog({
      keys: KEYS,
      files: [
        file(
          'lang-region.example.ini',
          '[meta]\nid=en-US\nname=English\nfor="GODOXY_VERSION"\n\n[common]\nsave=Save\n'
        ),
      ],
    })
    expect(severityOf(mismatch.issues, 'example.missing_key')).toBe('error')

    const notIni = buildCatalog({ keys: KEYS, files: [file('README.md', '# hi')] })
    expect(severityOf(notIni.issues, 'file.extension')).toBe('warn')
  })

  test('sorts languages by id and keeps the fallback meta', () => {
    const { catalog } = buildCatalog({
      keys: KEYS,
      files: [
        file('lang-region.example.ini', EXAMPLE),
        file('zh-TW.ini', '[meta]\nid=zh-TW\nname=繁體中文\nfor="GODOXY_VERSION"\n'),
        file('zh-CN.ini', '[meta]\nid=zh-CN\nname=简体中文\nfor="GODOXY_VERSION"\n'),
      ],
    })
    expect(catalog.languages.map(language => language.id)).toEqual(['zh-CN', 'zh-TW'])
    expect(catalog.fallback.id).toBe('en-US')
    expect(catalog.fallback.name).toBe('English (US)')
  })
})
