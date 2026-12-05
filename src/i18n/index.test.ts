import '../../test/browser-env'
import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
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
  t,
  translateCategoryName,
  useLanguage,
  useTranslation,
} from './index'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  document.documentElement.lang = ''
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
    expect(normalizeLocale('fr-FR')).toBe('en')
    expect(normalizeLocale(undefined)).toBe('en')
  })

  test('resolves system locale and stored preference', () => {
    expect(resolveSystemLocale(['en-US'])).toBe('en')
    expect(resolveSystemLocale(['de-DE'])).toBe('en')
    expect(resolveLanguage('system', ['en-GB'])).toBe('en')
    expect(resolveLanguage('en', ['de-DE'])).toBe('en')

    expect(getStoredLanguagePreference()).toBe('system')
    setStoredLanguagePreference('en')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(getStoredLanguagePreference()).toBe('en')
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
      const { resolvedLocale, languagePreference } = useLanguage()
      return createElement(
        'div',
        { 'data-testid': 'probe' },
        resolvedLocale + ':' + languagePreference + ':' + translate('nav.settings')
      )
    }

    const view = render(createElement(I18nProvider, null, createElement(Probe)))
    expect(view.getByTestId('probe').textContent).toBe('en:system:Settings')
    expect(document.documentElement.lang).toBe('en')
  })
})
