import { createInstance, type TOptions } from 'i18next'
import type { UILanguage } from '@/lib/persisted.svelte'
import en from './locales/en.json'

export type SupportedLocale = 'en' | 'zh-CN' | 'zh-TW'
export type LocalePreference = UILanguage
export type I18nNamespace = 'translation' | 'schema' | 'cheatsheet'
export type LazyI18nNamespace = 'schema' | 'cheatsheet'

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['en', 'zh-CN', 'zh-TW'] as const

const TRADITIONAL_CHINESE_RE = /^zh-(?:hant|tw|hk|mo)(?:$|[-_])/i
const CHINESE_RE = /^zh(?:$|[-_])/i

const LAZY_TRANSLATION_LOADERS: Partial<
  Record<SupportedLocale, () => Promise<{ default: Record<string, unknown> }>>
> = {
  'zh-CN': () => import('./locales/zh-CN.json'),
  'zh-TW': () => import('./locales/zh-TW.json'),
}

const LAZY_NAMESPACE_LOADERS: Record<
  LazyI18nNamespace,
  Record<SupportedLocale, () => Promise<{ default: Record<string, string> }>>
> = {
  schema: {
    en: () => import('./locales/schema.en.json'),
    'zh-CN': () => import('./locales/schema.zh-CN.json'),
    'zh-TW': () => import('./locales/schema.zh-TW.json'),
  },
  cheatsheet: {
    en: () => import('./locales/cheatsheet.en.json'),
    'zh-CN': () => import('./locales/cheatsheet.zh-CN.json'),
    'zh-TW': () => import('./locales/cheatsheet.zh-TW.json'),
  },
}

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
      },
    },
  })

  let preference = $state<LocalePreference>(initialPreference)
  let locale = $state<SupportedLocale>(initialLocale)
  let nsVersion = $state(0)
  const loadedNamespaces = new Set<string>(['en:translation'])
  const inflightNamespaces = new Map<string, Promise<void>>()

  async function loadTranslationLocale(lng: SupportedLocale): Promise<void> {
    const cacheKey = `${lng}:translation`
    if (loadedNamespaces.has(cacheKey)) return
    const loader = LAZY_TRANSLATION_LOADERS[lng]
    if (!loader) {
      loadedNamespaces.add(cacheKey)
      return
    }
    const existing = inflightNamespaces.get(cacheKey)
    if (existing) return existing

    const pending = loader()
      .then((mod) => {
        instance.addResourceBundle(lng, 'translation', mod.default, true, true)
        loadedNamespaces.add(cacheKey)
        nsVersion += 1
      })
      .finally(() => {
        inflightNamespaces.delete(cacheKey)
      })
    inflightNamespaces.set(cacheKey, pending)
    return pending
  }

  if (initialLocale !== 'en') {
    void loadTranslationLocale(initialLocale)
  }

  async function loadSingleNamespace(ns: LazyI18nNamespace, lng: SupportedLocale): Promise<void> {
    const cacheKey = `${lng}:${ns}`
    if (loadedNamespaces.has(cacheKey)) return
    const existing = inflightNamespaces.get(cacheKey)
    if (existing) return existing

    const pending = LAZY_NAMESPACE_LOADERS[ns][lng]()
      .then((mod) => {
        instance.addResourceBundle(lng, ns, mod.default, true, true)
        loadedNamespaces.add(cacheKey)
        nsVersion += 1
      })
      .finally(() => {
        inflightNamespaces.delete(cacheKey)
      })
    inflightNamespaces.set(cacheKey, pending)
    return pending
  }

  async function loadNamespace(ns: LazyI18nNamespace, lng: SupportedLocale = locale): Promise<void> {
    const tasks: Promise<void>[] = [loadSingleNamespace(ns, lng)]
    if (lng !== 'en') {
      tasks.push(loadSingleNamespace(ns, 'en'))
    }
    await Promise.all(tasks)
  }

  function setLocale(next: LocalePreference, navigatorLanguages?: readonly string[]): SupportedLocale {
    preference = next
    const resolved = resolveLocale(next, navigatorLanguages)
    locale = resolved
    void instance.changeLanguage(resolved)
    if (resolved !== 'en') {
      void loadTranslationLocale(resolved)
    }
    for (const ns of ['schema', 'cheatsheet'] as const) {
      if (loadedNamespaces.has(`en:${ns}`)) {
        void loadNamespace(ns, resolved)
      }
    }
    return resolved
  }

  function t(key: string, options?: TOptions): string {
    // Touch reactive locale so Svelte 5 callers re-evaluate on language switch
    const active = locale
    void nsVersion
    if (active !== 'en' && !loadedNamespaces.has(`${active}:translation`)) {
      void loadTranslationLocale(active)
    }
    return String(instance.t(key, { ...options, lng: active }))
  }

  function tSchema(key: string, fallback?: string): string {
    const active = locale
    void nsVersion
    if (!loadedNamespaces.has(`${active}:schema`)) {
      void loadNamespace('schema', active)
    }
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
    void nsVersion
    if (!loadedNamespaces.has(`${active}:cheatsheet`)) {
      void loadNamespace('cheatsheet', active)
    }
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
    loadLocale: loadTranslationLocale,
    loadNamespace,
    t,
    tSchema,
    tCheatsheet,
  }
}

export const i18n = createI18nBridge()
