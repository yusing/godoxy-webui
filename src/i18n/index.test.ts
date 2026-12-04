import '../../test/browser-env'
import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { createElement } from 'react'
import {
  DEFAULT_LOCALE,
  getStoredLanguagePreference,
  i18n,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  resolveLanguage,
  resolveSystemLocale,
  setStoredLanguagePreference,
  SUPPORTED_LOCALES,
  t,
  translateCategoryName,
  useLanguage,
  useTranslation,
} from './index'
import en from './locales/en.json'
import zhCN from './locales/zh-CN.json'
import zhTW from './locales/zh-TW.json'

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const result = new Map<string, string>()
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      result.set(path, value)
    } else if (value && typeof value === 'object') {
      for (const [childKey, childValue] of flattenKeys(value as Record<string, unknown>, path)) {
        result.set(childKey, childValue)
      }
    }
  }
  return result
}

function extractTokens(value: string): string[] {
  const matches = value.match(/\{\{[^}]+\}\}|<\/?\d+\/?>/g) ?? []
  return matches.toSorted()
}

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  document.documentElement.lang = ''
  void i18n.changeLanguage(DEFAULT_LOCALE)
})

describe('i18n core', () => {
  test('initializes synchronously with English resources', () => {
    expect(i18n.isInitialized).toBe(true)
    expect(i18n.language).toBe(DEFAULT_LOCALE)
    expect(t('nav.apps')).toBe('Apps')
    expect(t('home.appItem.sleepsIn', { duration: '5m' })).toBe('Sleeps in 5m')
  })

  test('normalizes locale strings and falls back to default locale', () => {
    expect(normalizeLocale('en')).toBe('en')
    expect(normalizeLocale('en-US')).toBe('en')
    expect(normalizeLocale('en_GB')).toBe('en')
    expect(normalizeLocale('zh')).toBe('zh-CN')
    expect(normalizeLocale('zh-CN')).toBe('zh-CN')
    expect(normalizeLocale('zh_SG')).toBe('zh-CN')
    expect(normalizeLocale('zh-Hans')).toBe('zh-CN')
    expect(normalizeLocale('zh-TW')).toBe('zh-TW')
    expect(normalizeLocale('zh-HK')).toBe('zh-TW')
    expect(normalizeLocale('zh-MO')).toBe('zh-TW')
    expect(normalizeLocale('zh-Hant')).toBe('zh-TW')
    expect(normalizeLocale('zh-Hant-TW')).toBe('zh-TW')
    expect(normalizeLocale('fr-FR')).toBe('en')
    expect(normalizeLocale(undefined)).toBe('en')
  })

  test('resolves system locale and stored preference', () => {
    expect(resolveSystemLocale(['en-US'])).toBe('en')
    expect(resolveSystemLocale(['zh-CN', 'en-US'])).toBe('zh-CN')
    expect(resolveSystemLocale(['zh-Hans-CN'])).toBe('zh-CN')
    expect(resolveSystemLocale(['zh-TW'])).toBe('zh-TW')
    expect(resolveSystemLocale(['zh-HK'])).toBe('zh-TW')
    expect(resolveSystemLocale(['zh-Hant-HK'])).toBe('zh-TW')
    expect(resolveSystemLocale(['de-DE'])).toBe('en')
    expect(resolveLanguage('system', ['en-GB'])).toBe('en')
    expect(resolveLanguage('system', ['zh-CN'])).toBe('zh-CN')
    expect(resolveLanguage('system', ['zh-TW'])).toBe('zh-TW')
    expect(resolveLanguage('en', ['de-DE'])).toBe('en')
    expect(resolveLanguage('zh-CN', ['en-US'])).toBe('zh-CN')
    expect(resolveLanguage('zh-TW', ['en-US'])).toBe('zh-TW')

    expect(getStoredLanguagePreference()).toBe('system')
    setStoredLanguagePreference('zh-TW')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-TW')
    expect(getStoredLanguagePreference()).toBe('zh-TW')
  })

  test('translates built-in category names and preserves custom ones', () => {
    expect(translateCategoryName('All')).toBe('All')
    expect(translateCategoryName('Favorites')).toBe('Favorites')
    expect(translateCategoryName('Hidden')).toBe('Hidden')
    expect(translateCategoryName('Others')).toBe('Others')
    expect(translateCategoryName('Media')).toBe('Media')
  })

  test('I18nProvider syncs document lang and provides translation context', () => {
    function Probe() {
      const { t: translate } = useTranslation()
      const { resolvedLocale, languagePreference, setLanguage } = useLanguage()
      return createElement(
        'div',
        null,
        createElement(
          'div',
          { 'data-testid': 'probe' },
          resolvedLocale + ':' + languagePreference + ':' + translate('nav.settings')
        ),
        createElement(
          'button',
          { type: 'button', onClick: () => setLanguage('zh-CN') },
          'switch-zhs'
        ),
        createElement(
          'button',
          { type: 'button', onClick: () => setLanguage('zh-TW') },
          'switch-zht'
        )
      )
    }

    const view = render(createElement(I18nProvider, null, createElement(Probe)))
    expect(view.getByTestId('probe').textContent).toBe('en:system:Settings')
    expect(document.documentElement.lang).toBe('en')

    act(() => {
      fireEvent.click(view.getByText('switch-zhs'))
    })
    expect(view.getByTestId('probe').textContent).toBe('zh-CN:zh-CN:设置')
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN')

    act(() => {
      fireEvent.click(view.getByText('switch-zht'))
    })
    expect(view.getByTestId('probe').textContent).toBe('zh-TW:zh-TW:偏好設定')
    expect(document.documentElement.lang).toBe('zh-TW')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-TW')
  })

  test('en, zh-CN, and zh-TW catalogs have full key and placeholder parity', () => {
    expect(SUPPORTED_LOCALES.map(l => l.code)).toEqual(['en', 'zh-CN', 'zh-TW'])
    const enMap = flattenKeys(en as unknown as Record<string, unknown>)
    const zhCNMap = flattenKeys(zhCN as unknown as Record<string, unknown>)
    const zhTWMap = flattenKeys(zhTW as unknown as Record<string, unknown>)

    expect([...zhCNMap.keys()].toSorted()).toEqual([...enMap.keys()].toSorted())
    expect([...zhTWMap.keys()].toSorted()).toEqual([...enMap.keys()].toSorted())

    for (const [key, enVal] of enMap.entries()) {
      const zhsVal = zhCNMap.get(key)
      const zhtVal = zhTWMap.get(key)
      expect(zhsVal?.trim().length).toBeGreaterThan(0)
      expect(zhtVal?.trim().length).toBeGreaterThan(0)
      expect(extractTokens(zhsVal ?? '')).toEqual(extractTokens(enVal))
      expect(extractTokens(zhtVal ?? '')).toEqual(extractTokens(enVal))
    }
  })
})
