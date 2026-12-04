import { createInstance, type Resource, type TFunction } from 'i18next'
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { I18nextProvider, initReactI18next, Trans, useTranslation } from 'react-i18next'
import en from './locales/en.json'
import enCheatsheet from './locales/en/cheatsheet.json'
import enSchema from './locales/en/schema.json'
import zhCN from './locales/zh-CN.json'
import zhCNCheatsheet from './locales/zh-CN/cheatsheet.json'
import zhCNSchema from './locales/zh-CN/schema.json'
import zhTW from './locales/zh-TW.json'
import zhTWCheatsheet from './locales/zh-TW/cheatsheet.json'
import zhTWSchema from './locales/zh-TW/schema.json'
import {
  type AppLocale,
  type LanguagePreference,
  type LocaleMetadata,
  SUPPORTED_LOCALES,
} from './types'

export { SUPPORTED_LOCALES, Trans, useTranslation }
export type { AppLocale, LanguagePreference, LocaleMetadata }

export const DEFAULT_LOCALE: AppLocale = 'en'
export const LOCALE_STORAGE_KEY = 'ui-language'

const SUPPORTED_LOCALE_CODES = new Set<string>(SUPPORTED_LOCALES.map(locale => locale.code))

const resources: Resource = {
  en: { translation: en, schema: enSchema, cheatsheet: enCheatsheet },
  'zh-CN': { translation: zhCN, schema: zhCNSchema, cheatsheet: zhCNCheatsheet },
  'zh-TW': { translation: zhTW, schema: zhTWSchema, cheatsheet: zhTWCheatsheet },
}

export function isSupportedLocale(value: string | null | undefined): value is AppLocale {
  return typeof value === 'string' && SUPPORTED_LOCALE_CODES.has(value)
}

export function isLanguagePreference(
  value: string | null | undefined
): value is LanguagePreference {
  return value === 'system' || isSupportedLocale(value)
}

function matchChineseLocale(lowerTag: string): AppLocale | null {
  if (lowerTag === 'zh' || lowerTag.startsWith('zh-')) {
    if (
      lowerTag.includes('hant') ||
      lowerTag.includes('-tw') ||
      lowerTag.includes('-hk') ||
      lowerTag.includes('-mo')
    ) {
      return 'zh-TW'
    }
    return 'zh-CN'
  }
  return null
}

export function normalizeLocale(input: string | null | undefined): AppLocale {
  if (!input) return DEFAULT_LOCALE
  const trimmed = input.trim()
  if (isSupportedLocale(trimmed)) return trimmed

  const lower = trimmed.toLowerCase().replaceAll('_', '-')
  const zhMatch = matchChineseLocale(lower)
  if (zhMatch) return zhMatch

  for (const locale of SUPPORTED_LOCALES) {
    if (locale.code.toLowerCase() === lower) {
      return locale.code
    }
  }

  const base = lower.split('-')[0]
  if (base) {
    for (const locale of SUPPORTED_LOCALES) {
      if (locale.code.toLowerCase() === base) {
        return locale.code
      }
    }
  }

  return DEFAULT_LOCALE
}

export function resolveSystemLocale(languages?: readonly string[]): AppLocale {
  const candidates =
    languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : [])

  for (const candidate of candidates) {
    if (!candidate) continue
    const lower = candidate.trim().toLowerCase().replaceAll('_', '-')
    const zhMatch = matchChineseLocale(lower)
    if (zhMatch) return zhMatch

    for (const locale of SUPPORTED_LOCALES) {
      const codeLower = locale.code.toLowerCase()
      if (lower === codeLower || lower.startsWith(codeLower + '-')) {
        return locale.code
      }
    }
  }

  return DEFAULT_LOCALE
}

export function getStoredLanguagePreference(): LanguagePreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return isLanguagePreference(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function setStoredLanguagePreference(preference: LanguagePreference): void {
  if (typeof window === 'undefined') return
  try {
    const validated: LanguagePreference = isLanguagePreference(preference) ? preference : 'system'
    window.localStorage.setItem(LOCALE_STORAGE_KEY, validated)
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

export function resolveLanguage(
  preference: LanguagePreference,
  navigatorLanguages?: readonly string[]
): AppLocale {
  if (preference === 'system') {
    return resolveSystemLocale(navigatorLanguages)
  }
  return isSupportedLocale(preference) ? preference : DEFAULT_LOCALE
}

export const i18n = createInstance()

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: DEFAULT_LOCALE,
    fallbackLng: DEFAULT_LOCALE,
    ns: ['translation', 'schema', 'cheatsheet'],
    defaultNS: 'translation',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
    initAsync: false,
  })
}

export const t: TFunction<'translation', undefined> = i18n.t.bind(i18n)

export function translateSchemaText(id: string | undefined, fallback: string): string {
  if (!id) return fallback
  return i18n.t(id as never, {
    ns: 'schema',
    keySeparator: false,
    defaultValue: fallback,
  }) as string
}

export function translateCheatsheetText(id: string, fallback: string): string {
  return i18n.t(id as never, {
    ns: 'cheatsheet',
    keySeparator: false,
    defaultValue: fallback,
  }) as string
}

export function translateCategoryName(
  category: string,
  translate: TFunction<'translation', undefined> = t
): string {
  switch (category) {
    case 'All':
      return translate('home.tabs.all')
    case 'Favorites':
      return translate('home.tabs.favorites')
    case 'Hidden':
      return translate('home.tabs.hidden')
    case 'Others':
      return translate('home.tabs.others')
    default:
      return category
  }
}

type LanguageContextValue = {
  languagePreference: LanguagePreference
  resolvedLocale: AppLocale
  setLanguage: (preference: LanguagePreference) => void
  supportedLocales: readonly LocaleMetadata[]
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined)

function applyDocumentLanguage(locale: AppLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

const languageListeners = new Set<() => void>()

function subscribeLanguagePreference(callback: () => void): () => void {
  languageListeners.add(callback)
  if (typeof window === 'undefined') {
    return () => {
      languageListeners.delete(callback)
    }
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
      callback()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    languageListeners.delete(callback)
    window.removeEventListener('storage', onStorage)
  }
}

function getServerLanguagePreference(): LanguagePreference {
  return 'system'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const languagePreference = useSyncExternalStore(
    subscribeLanguagePreference,
    getStoredLanguagePreference,
    getServerLanguagePreference
  )
  const resolvedLocale = resolveLanguage(languagePreference)

  useEffect(() => {
    if (i18n.language !== resolvedLocale) {
      void i18n.changeLanguage(resolvedLocale)
    }
    applyDocumentLanguage(resolvedLocale)
  }, [resolvedLocale])

  const setLanguage = useCallback((nextPreference: LanguagePreference) => {
    const validated: LanguagePreference = isLanguagePreference(nextPreference)
      ? nextPreference
      : 'system'
    setStoredLanguagePreference(validated)
    const nextLocale = resolveLanguage(validated)
    if (i18n.language !== nextLocale) {
      void i18n.changeLanguage(nextLocale)
    }
    applyDocumentLanguage(nextLocale)
    for (const listener of languageListeners) {
      listener()
    }
  }, [])

  return (
    <LanguageContext
      value={{
        languagePreference,
        resolvedLocale,
        setLanguage,
        supportedLocales: SUPPORTED_LOCALES,
      }}
    >
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </LanguageContext>
  )
}

export function useLanguage(): LanguageContextValue {
  const context = use(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within an I18nProvider')
  }
  return context
}
