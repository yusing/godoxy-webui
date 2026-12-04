import { describe, expect, test } from 'bun:test'
import {
  checkDuplicateIds,
  checkExampleKeySet,
  checkKeysOrder,
  checkLocaleKeySet,
  checkLocaleOrder,
  expectedKeys,
  parseKeysFile,
  readLocaleFile,
} from './validate'

const META = '[meta]\nid=zh-CN\nname=中文\nfor="GODOXY_VERSION"\n'
const EXAMPLE_META = '[meta]\nid=en-US\nname=English (US)\nfor="GODOXY_VERSION"\n'

function locale(fileName: string, body: string) {
  return readLocaleFile({ fileName, text: body })
}

describe('parseKeysFile', () => {
  test('accepts a well formed list', () => {
    const { groups, issues } = parseKeysFile([
      { group: 'common', keys: ['save', 'cancel'] },
      { group: 'app', keys: ['loading'] },
    ])
    expect(issues).toEqual([])
    expect(groups.map(group => group.group)).toEqual(['common', 'app'])
    expect(expectedKeys(groups)).toEqual(['common.save', 'common.cancel', 'app.loading'])
  })

  test('rejects a bad root, bad names and duplicates', () => {
    expect(parseKeysFile({}).issues[0]?.code).toBe('keys.root')

    const badGroup = parseKeysFile([{ group: 'Common', keys: [] }])
    expect(badGroup.issues[0]?.severity).toBe('error')

    const badKey = parseKeysFile([{ group: 'common', keys: ['Save'] }])
    expect(badKey.issues[0]?.code).toBe('keys.key')

    const duplicate = parseKeysFile([
      { group: 'common', keys: ['save'] },
      { group: 'common', keys: ['cancel'] },
    ])
    expect(duplicate.issues[0]?.code).toBe('keys.duplicate_group')
  })
})

describe('checkKeysOrder', () => {
  test('reports unsorted groups and keys as warnings', () => {
    expect(checkKeysOrder([{ group: 'app', keys: ['a', 'b'] }])).toEqual([])

    const issues = checkKeysOrder([{ group: 'nav', keys: ['save', 'cancel'] }])
    expect(issues).toHaveLength(1)
    expect(issues[0]?.severity).toBe('warn')
    expect(issues[0]?.code).toBe('keys.key_order')

    const groups = checkKeysOrder([
      { group: 'nav', keys: [] },
      { group: 'app', keys: [] },
    ])
    expect(groups[0]?.code).toBe('keys.group_order')
  })
})

describe('readLocaleFile', () => {
  test('reads meta and entries', () => {
    const parsed = locale('zh-CN.ini', `${META}\n[common]\nsave=保存\n`)
    expect(parsed.issues).toEqual([])
    expect(parsed.meta).toEqual({ id: 'zh-CN', name: '中文', for: 'GODOXY_VERSION', extra: {} })
    expect(parsed.entries.get('common.save')).toBe('保存')
  })

  test('rejects a missing or invalid meta section', () => {
    const missing = locale('x.ini', '[common]\nsave=1\n')
    expect(missing.issues.some(item => item.code === 'meta.missing')).toBe(true)

    const invalid = locale('x.ini', '[meta]\nid=zhcn\nname=\nfor=nope\n')
    const codes = invalid.issues.map(item => item.code)
    expect(codes).toContain('meta.id')
    expect(codes).toContain('meta.empty')
    expect(codes).toContain('meta.for')
    expect(invalid.meta).toBeNull()
  })

  test('warns about unknown meta fields but keeps them', () => {
    const parsed = locale('x.ini', `${META}extra=1\n`)
    expect(parsed.meta?.extra).toEqual({ extra: '1' })
    expect(parsed.issues[0]?.code).toBe('meta.extra')
    expect(parsed.issues[0]?.severity).toBe('warn')
  })
})

describe('key set checks', () => {
  test('the example must match the key list exactly', () => {
    const example = locale('lang-region.example.ini', `${EXAMPLE_META}\n[common]\nsave=Save\n`)
    const missing = checkExampleKeySet(example, ['common.save', 'common.cancel'])
    expect(missing).toHaveLength(1)
    expect(missing[0]?.severity).toBe('error')
    expect(missing[0]?.code).toBe('example.missing_key')

    const extra = locale(
      'lang-region.example.ini',
      `${EXAMPLE_META}\n[common]\nsave=Save\nextra=1\n`
    )
    expect(checkExampleKeySet(extra, ['common.save'])[0]?.code).toBe('example.unknown_key')

    const empty = locale('lang-region.example.ini', `${EXAMPLE_META}\n[common]\nsave=\n`)
    expect(checkExampleKeySet(empty, ['common.save'])[0]?.code).toBe('example.empty_value')
  })

  test('translations may miss keys, aliases are exempt', () => {
    const translated = locale('zh-CN.ini', `${META}\n[common]\nsave=保存\n`)
    const issues = checkLocaleKeySet(translated, ['common.save', 'common.cancel'], 'en-US')
    expect(issues).toHaveLength(1)
    expect(issues[0]?.severity).toBe('warn')
    expect(issues[0]?.code).toBe('ini.missing_key')

    const alias = locale('en-US.ini', `${EXAMPLE_META}`)
    expect(checkLocaleKeySet(alias, ['common.save', 'common.cancel'], 'en-US')).toEqual([])

    const unknown = locale('zh-CN.ini', `${META}\n[common]\nsave=保存\nlegacy=1\n`)
    expect(checkLocaleKeySet(unknown, ['common.save'], 'en-US')[0]?.code).toBe('ini.unknown_key')
  })

  test('detects duplicate locale ids', () => {
    const first = locale('a.ini', META)
    const second = locale('b.ini', META)
    const issues = checkDuplicateIds([first, second])
    expect(issues).toHaveLength(1)
    expect(issues[0]?.severity).toBe('error')
    expect(issues[0]?.code).toBe('meta.duplicate_id')
  })
})

describe('checkLocaleOrder', () => {
  test('reports unsorted sections and keys as warnings', () => {
    const sorted = locale('x.ini', `${META}\n[app]\na=1\n[common]\nb=2\n`)
    expect(checkLocaleOrder(sorted)).toEqual([])

    const unsorted = locale('x.ini', `${META}\n[common]\nz=1\na=2\n[app]\nk=3\n`)
    const codes = checkLocaleOrder(unsorted).map(item => item.code)
    expect(codes).toContain('ini.key_order')
    expect(codes).toContain('ini.section_order')
    expect(checkLocaleOrder(unsorted).every(item => item.severity === 'warn')).toBe(true)
  })
})
