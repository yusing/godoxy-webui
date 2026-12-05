import { describe, expect, test } from 'bun:test'
import {
  checkGeneratedCatalogGuard,
  checkUiCatalogGuard,
  flattenCatalog,
  formatGuardViolations,
} from './guard'

describe('i18n pre-commit guard', () => {
  test('flags missing and stale keys in hand-written UI catalogs', () => {
    const baseEn = flattenCatalog({ nav: { apps: 'Apps', playground: 'Playground' } })
    const stagedEn = flattenCatalog({
      nav: { apps: 'Applications', playground: 'Playground', newItem: 'New Item' },
    })
    const baseLocale = flattenCatalog({ nav: { apps: '应用', playground: '实验室' } })
    const stagedLocale = flattenCatalog({ nav: { apps: '应用', playground: '实验室' } })

    const result = checkUiCatalogGuard({
      locale: 'zh-CN',
      baseEn,
      stagedEn,
      baseLocale,
      stagedLocale,
    })

    expect(result).toEqual({
      locale: 'zh-CN',
      namespace: 'ui',
      missing: ['nav.newItem'],
      stale: ['nav.apps'],
    })
    expect(formatGuardViolations([result])).toContain('[zh-CN/ui] missing (1): nav.newItem')
    expect(formatGuardViolations([result])).toContain('[zh-CN/ui] stale (1): nav.apps')
  })

  test('passes UI guard when modified and new keys are translated', () => {
    const result = checkUiCatalogGuard({
      locale: 'zh-TW',
      baseEn: { 'nav.apps': 'Apps' },
      stagedEn: { 'nav.apps': 'Applications', 'nav.newItem': 'New' },
      baseLocale: { 'nav.apps': '應用' },
      stagedLocale: { 'nav.apps': '應用程式', 'nav.newItem': '新增' },
    })

    expect(result.missing).toEqual([])
    expect(result.stale).toEqual([])
    expect(formatGuardViolations([result])).toBe('')
  })

  test('flags missing new keys and stale changed hashes in generated catalogs', () => {
    const result = checkGeneratedCatalogGuard({
      locale: 'zh-CN',
      namespace: 'schema',
      baseHashes: { 'a.desc': '11111111', 'b.desc': '22222222' },
      stagedHashes: { 'a.desc': 'aaaaaaaa', 'b.desc': '22222222', 'c.desc': '33333333' },
      baseLocale: { 'a.desc': '旧描述' },
      stagedLocale: { 'a.desc': '旧描述' },
    })

    expect(result).toEqual({
      locale: 'zh-CN',
      namespace: 'schema',
      missing: ['c.desc'],
      stale: ['a.desc'],
    })
  })

  test('ignores untouched pre-existing backlog keys in generated catalogs', () => {
    const result = checkGeneratedCatalogGuard({
      locale: 'zh-CN',
      namespace: 'schema',
      baseHashes: { 'old.untranslated': '11111111' },
      stagedHashes: { 'old.untranslated': '11111111' },
      baseLocale: {},
      stagedLocale: {},
    })

    expect(result.missing).toEqual([])
    expect(result.stale).toEqual([])
  })

  test('flags removal or blanking of previously translated generated keys', () => {
    const result = checkGeneratedCatalogGuard({
      locale: 'zh-CN',
      namespace: 'schema',
      baseHashes: { 'a.desc': '11111111', 'b.desc': '22222222' },
      stagedHashes: { 'a.desc': '11111111', 'b.desc': 'bbbbbbbb' },
      baseLocale: { 'a.desc': '已有翻译', 'b.desc': '旧翻译' },
      stagedLocale: { 'a.desc': '   ' },
    })

    expect(result).toEqual({
      locale: 'zh-CN',
      namespace: 'schema',
      missing: ['a.desc', 'b.desc'],
      stale: [],
    })
  })
})
