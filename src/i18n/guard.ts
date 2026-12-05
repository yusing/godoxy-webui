export type LocaleCatalog = Record<string, string>

export type GuardViolation = {
  locale: string
  namespace: 'ui' | 'schema' | 'cheatsheet'
  missing: string[]
  stale: string[]
}

export function flattenCatalog(obj: Record<string, unknown>, prefix = ''): LocaleCatalog {
  const out: LocaleCatalog = {}
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      out[path] = value
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(out, flattenCatalog(value as Record<string, unknown>, path))
    }
  }
  return out
}

/**
 * Checks a hand-written UI catalog (`en.json` vs locale JSON):
 * - `missing`: any key in staged `en` that is absent or blank in staged `locale`.
 * - `stale`: any key whose `en` text changed between `baseEn` and `stagedEn`
 *   while `locale` kept the exact same text as `baseLocale`.
 */
export function checkUiCatalogGuard(params: {
  locale: string
  baseEn: LocaleCatalog
  stagedEn: LocaleCatalog
  baseLocale: LocaleCatalog
  stagedLocale: LocaleCatalog
}): GuardViolation {
  const { locale, baseEn, stagedEn, baseLocale, stagedLocale } = params
  const missing: string[] = []
  const stale: string[] = []

  for (const [key, stagedEnVal] of Object.entries(stagedEn)) {
    const stagedVal = stagedLocale[key]
    if (stagedVal === undefined || stagedVal.trim().length === 0) {
      missing.push(key)
      continue
    }

    const baseEnVal = baseEn[key]
    if (baseEnVal !== undefined && baseEnVal !== stagedEnVal) {
      const baseVal = baseLocale[key]
      if (baseVal !== undefined && stagedVal === baseVal) {
        stale.push(key)
      }
    }
  }

  return {
    locale,
    namespace: 'ui',
    missing: missing.toSorted(),
    stale: stale.toSorted(),
  }
}

/**
 * Checks a generated namespace (`schema` or `cheatsheet`) for diff-scoped regressions:
 * - `missing`: any key newly introduced in `stagedHashes` (absent in `baseHashes`)
 *   that is absent or blank in `stagedLocale`.
 * - `stale`: any key whose source hash changed between `baseHashes` and `stagedHashes`
 *   while `stagedLocale` still has the exact same translation as `baseLocale`.
 */
export function checkGeneratedCatalogGuard(params: {
  locale: string
  namespace: 'schema' | 'cheatsheet'
  baseHashes: Record<string, string>
  stagedHashes: Record<string, string>
  baseLocale: LocaleCatalog
  stagedLocale: LocaleCatalog
}): GuardViolation {
  const { locale, namespace, baseHashes, stagedHashes, baseLocale, stagedLocale } = params
  const missing: string[] = []
  const stale: string[] = []

  for (const [key, stagedHash] of Object.entries(stagedHashes)) {
    const baseHash = baseHashes[key]
    const baseVal = baseLocale[key]
    const stagedVal = stagedLocale[key]
    const isStagedBlank = stagedVal === undefined || stagedVal.trim().length === 0
    const wasBasePresent = baseVal !== undefined && baseVal.trim().length > 0

    if (baseHash === undefined) {
      if (isStagedBlank) {
        missing.push(key)
      }
      continue
    }

    if (wasBasePresent && isStagedBlank) {
      missing.push(key)
      continue
    }

    if (baseHash !== stagedHash) {
      if (baseVal !== undefined && stagedVal === baseVal) {
        stale.push(key)
      }
    }
  }

  return {
    locale,
    namespace,
    missing: missing.toSorted(),
    stale: stale.toSorted(),
  }
}

export function formatGuardViolations(violations: GuardViolation[]): string {
  const failing = violations.filter(v => v.missing.length > 0 || v.stale.length > 0)
  if (failing.length === 0) return ''

  const lines: string[] = ['i18n pre-commit guard failed:']
  for (const v of failing) {
    if (v.missing.length > 0) {
      lines.push(
        `  [${v.locale}/${v.namespace}] missing (${v.missing.length}): ${v.missing.join(', ')}`
      )
    }
    if (v.stale.length > 0) {
      lines.push(`  [${v.locale}/${v.namespace}] stale (${v.stale.length}): ${v.stale.join(', ')}`)
    }
  }
  lines.push(
    'Update the listed translations (or set I18N_ALLOW_STALE=1 for non-semantic English typo fixes).'
  )
  return lines.join('\n')
}
