/*
 * Runtime bridge between the locale catalog and React.
 * The module level translator is safe to call outside components; components should use
 * useI18n so they re-render when the locale changes.
 */

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { LanguageCatalog } from './catalog'
import { toCatalogKey } from './keys'
import { catalog } from './load'

export type TranslateParams = Record<string, string | number>

export type LanguageInfo = {
  id: string
  name: string
}

export type I18nContextValue = {
  /** Resolved locale, always one of the catalog languages. */
  locale: string
  /** Stored preference: the system sentinel or a locale id. */
  preference: string
  languages: readonly LanguageInfo[]
  setLocale: (preference: string) => void
  t: (key: string, params?: TranslateParams) => string
}

/** Preference value meaning "follow the browser language". */
export const SYSTEM_PREFERENCE = 'system'

const STORAGE_KEY = 'godoxy.locale'

const languageById = new Map<string, LanguageCatalog>()
for (const language of catalog.languages) {
  languageById.set(language.id, language)
}

export const languages: readonly LanguageInfo[] = catalog.languages.map(language => ({
  id: language.id,
  name: language.name,
}))

let activePreference = SYSTEM_PREFERENCE
let activeLocale = catalog.fallback.id
let activeEntries = catalog.fallback.entries
const listeners = new Set<() => void>()

function interpolate(template: string, params?: TranslateParams): string {
  if (!params) {
    return template
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name]
    return value === undefined ? match : String(value)
  })
}

export function translate(key: string, params?: TranslateParams): string {
  const id = toCatalogKey(key)
  const template = activeEntries[id] ?? catalog.fallback.entries[id] ?? key
  return interpolate(template, params)
}

export const t = translate

export function getLocale(): string {
  return activeLocale
}

export function getLocalePreference(): string {
  return activePreference
}

export function applyLocale(locale: string): string {
  const next = languageById.has(locale) ? locale : catalog.fallback.id
  activeLocale = next
  activeEntries = languageById.get(next)?.entries ?? catalog.fallback.entries
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next
  }
  for (const listener of listeners) {
    listener()
  }
  return next
}

function storedPreference(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function persistPreference(preference: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, preference)
  } catch {
    return
  }
}

function matchLanguage(candidate: string): string | null {
  if (languageById.has(candidate)) {
    return candidate
  }
  const language = candidate.split('-')[0]
  if (!language) {
    return null
  }
  const match = catalog.languages.find(item => item.id.split('-')[0] === language)
  return match ? match.id : null
}

/** Locale requested by the browser, or the catalog fallback. */
export function browserLocale(): string {
  if (typeof navigator !== 'undefined') {
    const candidates = [navigator.language, ...(navigator.languages ?? [])]
    for (const candidate of candidates) {
      if (!candidate) {
        continue
      }
      const match = matchLanguage(candidate)
      if (match) {
        return match
      }
    }
  }
  return catalog.fallback.id
}

export function normalizePreference(value: string | null | undefined): string {
  if (!value) {
    return SYSTEM_PREFERENCE
  }
  if (value === SYSTEM_PREFERENCE) {
    return SYSTEM_PREFERENCE
  }
  return matchLanguage(value) ?? SYSTEM_PREFERENCE
}

export function resolvePreference(preference: string): string {
  if (preference === SYSTEM_PREFERENCE) {
    return browserLocale()
  }
  return matchLanguage(preference) ?? browserLocale()
}

/** Reads the stored preference and returns the locale it resolves to. */
export function preferredLocale(): string {
  const preference = normalizePreference(storedPreference())
  activePreference = preference
  return resolvePreference(preference)
}

export function setLocale(preference: string): string {
  const next = normalizePreference(preference)
  activePreference = next
  persistPreference(next)
  return applyLocale(resolvePreference(next))
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => catalog.fallback.id)
  const preference = useSyncExternalStore(
    subscribeLocale,
    getLocalePreference,
    () => SYSTEM_PREFERENCE
  )

  useEffect(() => {
    applyLocale(preferredLocale())
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    const onLanguageChange = () => {
      if (getLocalePreference() === SYSTEM_PREFERENCE) {
        applyLocale(browserLocale())
      }
    }
    window.addEventListener('languagechange', onLanguageChange)
    return () => {
      window.removeEventListener('languagechange', onLanguageChange)
    }
  }, [])

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      preference,
      languages,
      setLocale,
      t: (key: string, params?: TranslateParams) => translate(key, params),
    }),
    [locale, preference]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

const detachedContext: I18nContextValue = {
  locale: catalog.fallback.id,
  preference: SYSTEM_PREFERENCE,
  languages,
  setLocale,
  t: (key: string, params?: TranslateParams) => translate(key, params),
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext) ?? detachedContext
}
