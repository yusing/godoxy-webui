/*
 * Builds the runtime catalog: the example locale is the fallback, other locales override it
 * key by key, and every problem is reported as a structured issue.
 */

import {
  EXAMPLE_LOCALE_FILE,
  checkDuplicateIds,
  checkExampleKeySet,
  checkLocaleKeySet,
  checkLocaleOrder,
  compareName,
  expectedKeys,
  parseKeysFile,
  readLocaleFile,
  warn,
} from './validate'
import type { Issue, KeysGroup, LocaleMeta, ParsedLocale, RawLocaleFile } from './validate'

export { EXAMPLE_LOCALE_FILE, META_SECTION, catalogKey, formatIssue, splitIssues } from './validate'
export type { Issue, KeysGroup, LocaleMeta, RawLocaleFile, Severity } from './validate'

export type LanguageCatalog = {
  id: string
  name: string
  for: string
  entries: Record<string, string>
}

export type Catalog = {
  fallback: LanguageCatalog
  languages: LanguageCatalog[]
}

export type BuildCatalogResult = {
  catalog: Catalog
  issues: Issue[]
}

const DEFAULT_FALLBACK_META: LocaleMeta = {
  id: 'en-US',
  name: 'English (US)',
  for: 'GODOXY_VERSION',
  extra: {},
}

export function buildCatalog(input: { keys: unknown; files: RawLocaleFile[] }): BuildCatalogResult {
  const issues: Issue[] = []

  const parsedKeys = parseKeysFile(input.keys)
  issues.push(...parsedKeys.issues)
  const expected = expectedKeys(parsedKeys.groups)

  const localeFiles = input.files.filter(file => {
    if (!file.fileName.toLowerCase().endsWith('.ini')) {
      issues.push(warn('file.extension', 'not an .ini file, ignored', file.fileName))
      return false
    }
    return true
  })

  const locales: ParsedLocale[] = localeFiles.map(file => readLocaleFile(file))
  for (const locale of locales) {
    issues.push(...locale.issues)
  }

  const example = locales.find(locale => locale.fileName === EXAMPLE_LOCALE_FILE)
  let fallbackMeta = DEFAULT_FALLBACK_META
  let fallbackEntries: Record<string, string> = {}

  if (!example) {
    issues.push(
      warn('example.missing', `${EXAMPLE_LOCALE_FILE}: required fallback locale file is missing`)
    )
  } else {
    issues.push(...checkExampleKeySet(example, expected))
    issues.push(...checkLocaleOrder(example))
    if (example.meta) {
      fallbackMeta = example.meta
    }
    fallbackEntries = Object.fromEntries(example.entries)
  }

  const translated = locales.filter(locale => locale !== example)
  issues.push(...checkDuplicateIds(translated))

  const languages: LanguageCatalog[] = []
  for (const locale of translated) {
    if (!locale.meta) {
      continue
    }
    issues.push(...checkLocaleKeySet(locale, expected, fallbackMeta.id))
    issues.push(...checkLocaleOrder(locale))
    languages.push({
      id: locale.meta.id,
      name: locale.meta.name,
      for: locale.meta.for,
      entries: { ...fallbackEntries, ...Object.fromEntries(locale.entries) },
    })
  }
  languages.sort((a, b) => compareName(a.id, b.id))

  return {
    catalog: {
      fallback: {
        id: fallbackMeta.id,
        name: fallbackMeta.name,
        for: fallbackMeta.for,
        entries: fallbackEntries,
      },
      languages,
    },
    issues,
  }
}

export function toCatalogJson(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`
}

export type { KeysGroup as KeysGroupList }
