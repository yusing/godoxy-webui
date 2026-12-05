import { createInstance, type TOptions } from 'i18next'
import type { UILanguage } from '@/lib/persisted.svelte'
import cheatsheetEn from './locales/cheatsheet.en.json'
import cheatsheetZhCN from './locales/cheatsheet.zh-CN.json'
import cheatsheetZhTW from './locales/cheatsheet.zh-TW.json'
import en from './locales/en.json'
import schemaEn from './locales/schema.en.json'
import schemaZhCN from './locales/schema.zh-CN.json'
import schemaZhTW from './locales/schema.zh-TW.json'
import zhCN from './locales/zh-CN.json'
import zhTW from './locales/zh-TW.json'

export type SupportedLocale = 'en' | 'zh-CN' | 'zh-TW'
export type LocalePreference = UILanguage
export type I18nNamespace = 'translation' | 'schema' | 'cheatsheet'

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['en', 'zh-CN', 'zh-TW'] as const

const TRADITIONAL_CHINESE_RE = /^zh-(?:hant|tw|hk|mo)(?:$|[-_])/i
const CHINESE_RE = /^zh(?:$|[-_])/i

export function resolveLocale(
  preference: LocalePreference = 'system',
  navigatorLanguages?: readonly string[]
): SupportedLocale {
  if (preference === 'en' || preference === 'zh-CN' || preference === 'zh-TW') {
    return preference
  }

  const candidates =
    navigatorLanguages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : [])

  for (const raw of candidates) {
    const normalized = raw.trim().replaceAll('_', '-')
    if (!normalized) continue
    if (TRADITIONAL_CHINESE_RE.test(normalized)) {
      return 'zh-TW'
    }
    if (CHINESE_RE.test(normalized)) {
      return 'zh-CN'
    }
    if (normalized.toLowerCase().startsWith('en')) {
      return 'en'
    }
  }

  return 'en'
}

export function createI18nBridge(initialPreference: LocalePreference = 'system') {
  const initialLocale = resolveLocale(initialPreference)
  const instance = createInstance()

  void instance.init({
    lng: initialLocale,
    fallbackLng: 'en',
    ns: ['translation', 'schema', 'cheatsheet'],
    defaultNS: 'translation',
    interpolation: {
      escapeValue: false,
    },
    resources: {
      en: {
        translation: en,
        schema: schemaEn,
        cheatsheet: cheatsheetEn,
      },
      'zh-CN': {
        translation: zhCN,
        schema: schemaZhCN,
        cheatsheet: cheatsheetZhCN,
      },
      'zh-TW': {
        translation: zhTW,
        schema: schemaZhTW,
        cheatsheet: cheatsheetZhTW,
      },
    },
  })

  let preference = $state<LocalePreference>(initialPreference)
  let locale = $state<SupportedLocale>(initialLocale)

  function setLocale(next: LocalePreference, navigatorLanguages?: readonly string[]): SupportedLocale {
    preference = next
    const resolved = resolveLocale(next, navigatorLanguages)
    locale = resolved
    void instance.changeLanguage(resolved)
    return resolved
  }

  function t(key: string, options?: TOptions): string {
    // Touch reactive locale so Svelte 5 callers re-evaluate on language switch
    const active = locale
    return String(instance.t(key, { ...options, lng: active }))
  }

  function tSchema(key: string, fallback?: string): string {
    const active = locale
    const translated = instance.t(key, {
      ns: 'schema',
      lng: active,
      keySeparator: false,
      defaultValue: fallback ?? key,
    })
    return String(translated)
  }

  function tCheatsheet(key: string, fallback?: string): string {
    const active = locale
    const translated = instance.t(key, {
      ns: 'cheatsheet',
      lng: active,
      keySeparator: false,
      defaultValue: fallback ?? key,
    })
    return String(translated)
  }

  return {
    get preference(): LocalePreference {
      return preference
    },
    get locale(): SupportedLocale {
      return locale
    },
    setLocale,
    t,
    tSchema,
    tCheatsheet,
  }
}

export const i18n = createI18nBridge()
