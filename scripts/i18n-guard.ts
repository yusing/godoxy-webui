import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type GeneratedManifest,
  computeHashes,
  diffLocaleAgainstSource,
} from '../src/i18n/generated'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LOCALES_DIR = resolve(ROOT_DIR, 'src/i18n/locales')
const TARGET_LOCALES = ['zh-CN', 'zh-TW'] as const

function flattenObject(
  input: Record<string, unknown>,
  prefix = ''
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(input)) {
    const nextKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      out[nextKey] = value
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      Object.assign(out, flattenObject(value as Record<string, unknown>, nextKey))
    }
  }
  return out
}

function readJson<T>(filename: string): T {
  const fullPath = resolve(LOCALES_DIR, filename)
  if (!existsSync(fullPath)) {
    throw new Error(`Missing i18n file: ${filename}`)
  }
  return JSON.parse(readFileSync(fullPath, 'utf8')) as T
}

function main(): void {
  const errors: string[] = []

  // 1. Guard UI translation namespace
  const enUi = flattenObject(readJson<Record<string, unknown>>('en.json'))
  for (const locale of TARGET_LOCALES) {
    const locUi = flattenObject(readJson<Record<string, unknown>>(`${locale}.json`))
    const diff = diffLocaleAgainstSource(enUi, locUi)
    if (diff.missing.length > 0) {
      errors.push(`[translation/${locale}] missing keys: ${diff.missing.join(', ')}`)
    }
    if (diff.extra.length > 0) {
      errors.push(`[translation/${locale}] extra keys: ${diff.extra.join(', ')}`)
    }
  }

  // 2. Guard generated schema & cheatsheet namespaces against manifest hashes
  const manifest = readJson<GeneratedManifest>('generated-manifest.json')
  for (const ns of ['schema', 'cheatsheet'] as const) {
    const enSource = readJson<Record<string, string>>(`${ns}.en.json`)
    const currentHashes = computeHashes(enSource)
    const manifestHashes = manifest[ns]

    for (const key of Object.keys(enSource)) {
      if (manifestHashes[key] !== currentHashes[key]) {
        errors.push(`[${ns}/manifest] stale or missing hash for key: ${key}`)
      }
    }

    for (const locale of TARGET_LOCALES) {
      const locEntries = readJson<Record<string, string>>(`${ns}.${locale}.json`)
      const diff = diffLocaleAgainstSource(enSource, locEntries, manifestHashes, currentHashes)
      if (diff.missing.length > 0) {
        errors.push(`[${ns}/${locale}] missing ${diff.missing.length} keys (e.g. ${diff.missing.slice(0, 5).join(', ')})`)
      }
      if (diff.extra.length > 0) {
        errors.push(`[${ns}/${locale}] extra ${diff.extra.length} keys (e.g. ${diff.extra.slice(0, 5).join(', ')})`)
      }
      if (diff.stale.length > 0) {
        errors.push(`[${ns}/${locale}] stale ${diff.stale.length} keys (e.g. ${diff.stale.slice(0, 5).join(', ')})`)
      }
    }
  }

  if (errors.length > 0) {
    for (const err of errors) {
      console.error(err)
    }
    process.exit(1)
  }

  console.log('i18n:guard passed (all locales and generated namespaces are synchronized).')
}

main()
