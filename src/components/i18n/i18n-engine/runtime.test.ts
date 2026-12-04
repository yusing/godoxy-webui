import { describe, expect, test } from 'bun:test'
import {
  SYSTEM_PREFERENCE,
  applyLocale,
  browserLocale,
  getLocale,
  getLocalePreference,
  normalizePreference,
  resolvePreference,
  setLocale,
  t,
  translate,
} from './runtime'

describe('translate', () => {
  test('resolves page keys, strips the prefix and interpolates', () => {
    applyLocale('en-US')
    expect(t('i18n_common.save')).toBe('Save')
    expect(t('common.save')).toBe('Save')

    applyLocale('zh-CN')
    expect(t('i18n_common.save')).toBe('保存')
    expect(t('i18n_config.general_certificate_expires', { time: '2026-01-01' })).toContain(
      '2026-01-01'
    )
  })

  test('falls back to the key when it is unknown', () => {
    applyLocale('en-US')
    expect(translate('i18n_missing.key')).toBe('i18n_missing.key')
  })
})

describe('preferences', () => {
  test('normalizes stored values', () => {
    expect(normalizePreference(null)).toBe(SYSTEM_PREFERENCE)
    expect(normalizePreference(SYSTEM_PREFERENCE)).toBe(SYSTEM_PREFERENCE)
    expect(normalizePreference('zh-cn')).toBe('zh-CN')
    expect(normalizePreference('nope')).toBe(SYSTEM_PREFERENCE)
  })

  test('resolves the system preference from the browser', () => {
    expect(browserLocale()).toBe('en-US')
    expect(resolvePreference(SYSTEM_PREFERENCE)).toBe('en-US')
    expect(resolvePreference('zh-TW')).toBe('zh-TW')
  })

  test('stores the preference and applies the resolved locale', () => {
    const applied = setLocale('zh-TW')
    expect(applied).toBe('zh-TW')
    expect(getLocale()).toBe('zh-TW')
    expect(getLocalePreference()).toBe('zh-TW')
    expect(document.documentElement.lang).toBe('zh-TW')

    setLocale(SYSTEM_PREFERENCE)
    expect(getLocalePreference()).toBe(SYSTEM_PREFERENCE)
    expect(getLocale()).toBe('en-US')

    applyLocale('en-US')
    localStorage.clear()
  })
})
