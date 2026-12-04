/*
 * File access helpers for the i18n tooling.
 * Paths are resolved per call so tests can point the tooling at a fixture directory
 * through GODOXY_I18N_ROOT.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readIniDocument, writeIniDocument } from '../../src/components/i18n/i18n-engine/document'
import type { IniDocument } from '../../src/components/i18n/i18n-engine/document'
import { readKeysJson, readLocaleFiles } from '../../src/components/i18n/i18n-engine/source'
import { EXAMPLE_LOCALE_FILE } from '../../src/components/i18n/i18n-engine/validate'
import type { KeysGroup, RawLocaleFile } from '../../src/components/i18n/i18n-engine/validate'

/* scripts/i18n -> repository root -> src/components/i18n */
const DEFAULT_I18N_ROOT = join(
  resolve(fileURLToPath(new URL('../..', import.meta.url))),
  'src',
  'components',
  'i18n'
)

export function i18nRoot(): string {
  const override = process.env.GODOXY_I18N_ROOT
  return override ? resolve(override) : DEFAULT_I18N_ROOT
}

export function localesDir(): string {
  return join(i18nRoot(), 'locales')
}

export function keysPath(): string {
  return join(i18nRoot(), 'keys.json')
}

export function examplePath(): string {
  return join(localesDir(), EXAMPLE_LOCALE_FILE)
}

export function readKeysFile(): unknown {
  return readKeysJson(keysPath())
}

export function readAllLocaleFiles(): RawLocaleFile[] {
  return readLocaleFiles(localesDir())
}

export function localeFilePaths(): string[] {
  return readAllLocaleFiles()
    .map(file => file.fileName)
    .filter(name => name.toLowerCase().endsWith('.ini') && name !== EXAMPLE_LOCALE_FILE)
    .map(name => join(localesDir(), name))
}

export function resolveLocaleFile(name: string): string {
  const direct = resolve(name)
  if (existsSync(direct)) {
    return direct
  }
  const inLocales = join(localesDir(), name)
  if (existsSync(inLocales)) {
    return inLocales
  }
  const withExtension = join(localesDir(), `${name}.ini`)
  if (existsSync(withExtension)) {
    return withExtension
  }
  throw new Error(`locale file not found: ${name}`)
}

export function targetLocaleFiles(files: string[]): string[] {
  if (files.length === 0) {
    return localeFilePaths()
  }
  return files.map(file => resolveLocaleFile(file))
}

export function readDocumentFile(path: string): { text: string; document: IniDocument } {
  const text = readFileSync(path, 'utf8')
  return { text, document: readIniDocument(text, path) }
}

/** Returns true when the file content changed. */
export function writeText(path: string, text: string): boolean {
  const current = existsSync(path) ? readFileSync(path, 'utf8') : null
  if (current === text) {
    return false
  }
  writeFileSync(path, text)
  return true
}

export function writeDocument(path: string, document: IniDocument): boolean {
  return writeText(path, writeIniDocument(document))
}

/** keys.json stays human readable, but every keys array is kept on a single line. */
export function serializeKeys(groups: KeysGroup[]): string {
  const lines: string[] = ['[']
  groups.forEach((entry, index) => {
    const tail = index === groups.length - 1 ? '' : ','
    lines.push('    {')
    lines.push(`        "group": ${JSON.stringify(entry.group)},`)
    lines.push(`        "keys": [${entry.keys.map(key => JSON.stringify(key)).join(', ')}]`)
    lines.push(`    }${tail}`)
  })
  lines.push(']')
  return `${lines.join('\n')}\n`
}
