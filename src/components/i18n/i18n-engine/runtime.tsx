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
  locale: string
  languages: readonly LanguageInfo[]
  setLocale: (id: string) => void
  t: (key: string, params?: TranslateParams) => string
}

const STORAGE_KEY = 'godoxy.locale'

const languageById = new Map<string, LanguageCatalog>()
for (const language of catalog.languages) {
  languageById.set(language.id, language)
}

export const languages: readonly LanguageInfo[] = catalog.languages.map(language => ({
  id: language.id,
  name: language.name,
}))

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

function storedLocale(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function persistLocale(locale: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    return
  }
}

export function setLocale(locale: string): string {
  persistLocale(locale)
  return applyLocale(locale)
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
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

export function preferredLocale(): string {
  const stored = storedLocale()
  if (stored) {
    const match = matchLanguage(stored)
    if (match) {
      return match
    }
  }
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

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => catalog.fallback.id)

  useEffect(() => {
    applyLocale(preferredLocale())
  }, [])

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      languages,
      setLocale,
      t: (key: string, params?: TranslateParams) => translate(key, params),
    }),
    [locale]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

const detachedContext: I18nContextValue = {
  locale: catalog.fallback.id,
  languages,
  setLocale,
  t: (key: string, params?: TranslateParams) => translate(key, params),
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext) ?? detachedContext
}
