/*
 * Structured validation for the locale files and the key list.
 * Every rule reports an issue with a severity so the CLI and the build plugin share one source of truth.
 */

import { readIniDocument } from './document'
import type { IniDocument } from './document'

export const META_SECTION = 'meta'
export const META_REQUIRED_FIELDS = ['id', 'name', 'for'] as const
export const EXAMPLE_LOCALE_FILE = 'lang-region.example.ini'

export const GROUP_PATTERN = /^[a-z][a-z0-9_]*$/
export const KEY_PATTERN = /^[a-z][a-z0-9_]*$/
export const LOCALE_ID_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/
export const LOCALE_VERSION_PATTERN = /^(?:GODOXY_VERSION|v?\d+(?:\.\d+)*(?:-[0-9A-Za-z.]+)?)$/

export type Severity = 'error' | 'warn'

export type Issue = {
  severity: Severity
  code: string
  message: string
  file?: string
  line?: number
}

export type KeysGroup = {
  group: string
  keys: string[]
}

export type LocaleMeta = {
  id: string
  name: string
  for: string
  extra: Record<string, string>
}

export type RawLocaleFile = {
  fileName: string
  text: string
}

export type ParsedLocale = {
  fileName: string
  document: IniDocument
  meta: LocaleMeta | null
  entries: Map<string, string>
  issues: Issue[]
}

export function error(code: string, message: string, file?: string, line?: number): Issue {
  const result: Issue = { severity: 'error', code, message }
  if (file !== undefined) result.file = file
  if (line !== undefined) result.line = line
  return result
}

export function warn(code: string, message: string, file?: string, line?: number): Issue {
  const result: Issue = { severity: 'warn', code, message }
  if (file !== undefined) result.file = file
  if (line !== undefined) result.line = line
  return result
}

export function formatIssue(item: Issue): string {
  if (item.file === undefined) {
    return item.message
  }
  if (item.line === undefined) {
    return `${item.file}: ${item.message}`
  }
  return `${item.file}:${item.line}: ${item.message}`
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some(item => item.severity === 'error')
}

export function splitIssues(issues: Issue[]): { errors: string[]; warnings: string[] } {
  const errors: string[] = []
  const warnings: string[] = []
  for (const item of issues) {
    if (item.severity === 'error') {
      errors.push(formatIssue(item))
    } else {
      warnings.push(formatIssue(item))
    }
  }
  return { errors, warnings }
}

export function catalogKey(section: string, key: string): string {
  return `${section}.${key}`
}

export function compareName(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/** Strip optional surrounding quotes and resolve the supported escapes. */
export function normalizeValue(raw: string): string {
  const value = raw.trim()
  if (value.length >= 2) {
    const first = value.charAt(0)
    const last = value.charAt(value.length - 1)
    if ((first === '"' || first === "'") && first === last) {
      return value.slice(1, -1).replace(/\\([\\'"nt])/g, (_match, char: string) => {
        if (char === 'n') return '\n'
        if (char === 't') return '\t'
        return char
      })
    }
  }
  return value
}

/* ---------------------------------------------------------------- keys.json */

export function parseKeysFile(raw: unknown): { groups: KeysGroup[]; issues: Issue[] } {
  const issues: Issue[] = []
  const groups: KeysGroup[] = []

  if (!Array.isArray(raw)) {
    issues.push(
      error('keys.root', 'root value must be an array of { group, keys } objects', 'keys.json')
    )
    return { groups, issues }
  }

  raw.forEach((item, index) => {
    const label = `keys.json[${index}]`
    if (typeof item !== 'object' || item === null) {
      issues.push(error('keys.item', `${label}: must be an object`, 'keys.json'))
      return
    }
    const record = item as Record<string, unknown>
    const group = record.group
    const keys = record.keys
    if (typeof group !== 'string' || !GROUP_PATTERN.test(group)) {
      issues.push(
        error('keys.group', `${label}: "group" must match ${GROUP_PATTERN.source}`, 'keys.json')
      )
      return
    }
    if (!Array.isArray(keys)) {
      issues.push(error('keys.keys', `${label}: "keys" must be an array of strings`, 'keys.json'))
      return
    }
    if (groups.some(entry => entry.group === group)) {
      issues.push(
        error('keys.duplicate_group', `${label}: duplicate group "${group}"`, 'keys.json')
      )
      return
    }

    const declared: string[] = []
    for (const key of keys) {
      if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
        issues.push(
          error(
            'keys.key',
            `${label}: key "${String(key)}" must match ${KEY_PATTERN.source}`,
            'keys.json'
          )
        )
        continue
      }
      if (declared.includes(key)) {
        issues.push(error('keys.duplicate_key', `${label}: duplicate key "${key}"`, 'keys.json'))
        continue
      }
      declared.push(key)
    }
    groups.push({ group, keys: declared })
  })

  return { groups, issues }
}

export function checkKeysOrder(groups: KeysGroup[]): Issue[] {
  const issues: Issue[] = []
  for (let index = 1; index < groups.length; index++) {
    const previous = groups[index - 1]!.group
    const current = groups[index]!.group
    if (compareName(previous, current) > 0) {
      issues.push(
        warn(
          'keys.group_order',
          `group "${current}" must be sorted before "${previous}"`,
          'keys.json'
        )
      )
    }
  }
  for (const entry of groups) {
    for (let index = 1; index < entry.keys.length; index++) {
      const previous = entry.keys[index - 1]!
      const current = entry.keys[index]!
      if (compareName(previous, current) > 0) {
        issues.push(
          warn(
            'keys.key_order',
            `key "${entry.group}.${current}" must be sorted before "${previous}"`,
            'keys.json'
          )
        )
      }
    }
  }
  return issues
}

export function expectedKeys(groups: KeysGroup[]): string[] {
  const keys: string[] = []
  for (const entry of groups) {
    for (const key of entry.keys) {
      keys.push(catalogKey(entry.group, key))
    }
  }
  return keys
}

export function sortKeysGroups(groups: KeysGroup[]): KeysGroup[] {
  return groups
    .map(entry => ({ group: entry.group, keys: entry.keys.toSorted(compareName) }))
    .toSorted((a, b) => compareName(a.group, b.group))
}

/* -------------------------------------------------------------- locale files */

function readMeta(document: IniDocument, fileName: string, issues: Issue[]): LocaleMeta | null {
  const meta = document.blocks.find(block => block.name === META_SECTION)
  if (!meta) {
    issues.push(error('meta.missing', `missing required [${META_SECTION}] section`, fileName))
    return null
  }

  const values = new Map<string, string>()
  for (const line of meta.lines) {
    if (line.kind === 'entry') {
      values.set(line.key, normalizeValue(line.raw))
    }
  }

  let valid = true
  for (const field of META_REQUIRED_FIELDS) {
    const value = values.get(field)
    if (value === undefined) {
      issues.push(error('meta.field', `[meta] is missing required field "${field}"`, fileName))
      valid = false
    } else if (value.length === 0) {
      issues.push(error('meta.empty', `[meta] field "${field}" must not be empty`, fileName))
      valid = false
    }
  }

  const id = values.get('id') ?? ''
  const name = values.get('name') ?? ''
  const version = values.get('for') ?? ''

  if (id.length > 0 && !LOCALE_ID_PATTERN.test(id)) {
    issues.push(error('meta.id', `[meta] id "${id}" must look like "en-US"`, fileName))
    valid = false
  }
  if (version.length > 0 && !LOCALE_VERSION_PATTERN.test(version)) {
    issues.push(
      error(
        'meta.for',
        `[meta] for "${version}" must be GODOXY_VERSION or a version like "v0.28.1"`,
        fileName
      )
    )
    valid = false
  }

  const extra: Record<string, string> = {}
  for (const line of meta.lines) {
    if (line.kind !== 'entry') continue
    if ((META_REQUIRED_FIELDS as readonly string[]).includes(line.key)) continue
    extra[line.key] = normalizeValue(line.raw)
    issues.push(
      warn('meta.extra', `[meta] unknown field "${line.key}" is kept but not validated`, fileName)
    )
  }

  return valid ? { id, name, for: version, extra } : null
}

export function readLocaleFile(file: RawLocaleFile): ParsedLocale {
  const issues: Issue[] = []
  const document = readIniDocument(file.text, file.fileName)
  for (const item of document.errors) {
    issues.push(
      error('ini.syntax', item.message, file.fileName, item.line > 0 ? item.line : undefined)
    )
  }

  const meta = readMeta(document, file.fileName, issues)

  const entries = new Map<string, string>()
  for (const block of document.blocks) {
    if (block.name === META_SECTION) continue
    for (const line of block.lines) {
      if (line.kind === 'entry') {
        entries.set(catalogKey(block.name, line.key), normalizeValue(line.raw))
      }
    }
  }

  return { fileName: file.fileName, document, meta, entries, issues }
}

export function checkDuplicateIds(locales: ParsedLocale[]): Issue[] {
  const issues: Issue[] = []
  const seen = new Map<string, string>()
  for (const locale of locales) {
    if (!locale.meta) continue
    const previous = seen.get(locale.meta.id)
    if (previous) {
      issues.push(
        error(
          'meta.duplicate_id',
          `[meta] id "${locale.meta.id}" is already used by ${previous}`,
          locale.fileName
        )
      )
      continue
    }
    seen.set(locale.meta.id, locale.fileName)
  }
  return issues
}

export function checkExampleKeySet(locale: ParsedLocale, expected: string[]): Issue[] {
  const issues: Issue[] = []
  for (const key of expected) {
    const value = locale.entries.get(key)
    if (value === undefined) {
      issues.push(
        error('example.missing_key', `missing key "${key}" declared in keys.json`, locale.fileName)
      )
      continue
    }
    if (value.length === 0) {
      issues.push(error('example.empty_value', `empty value for "${key}"`, locale.fileName))
    }
  }
  const known = new Set(expected)
  for (const key of locale.entries.keys()) {
    if (!known.has(key)) {
      issues.push(
        error('example.unknown_key', `key "${key}" is not declared in keys.json`, locale.fileName)
      )
    }
  }
  return issues
}

export function checkLocaleKeySet(
  locale: ParsedLocale,
  expected: string[],
  exampleId: string | null
): Issue[] {
  const issues: Issue[] = []
  const isAlias = exampleId !== null && locale.meta !== null && locale.meta.id === exampleId
  if (!isAlias) {
    for (const key of expected) {
      const value = locale.entries.get(key)
      if (value === undefined) {
        issues.push(warn('ini.missing_key', `missing key "${key}"`, locale.fileName))
        continue
      }
      if (value.length === 0) {
        issues.push(warn('ini.empty_value', `empty value for "${key}"`, locale.fileName))
      }
    }
  }
  const known = new Set(expected)
  for (const key of locale.entries.keys()) {
    if (!known.has(key)) {
      issues.push(
        warn(
          'ini.unknown_key',
          `unknown key "${key}" is not declared in keys.json`,
          locale.fileName
        )
      )
    }
  }
  return issues
}

export function checkLocaleOrder(locale: ParsedLocale): Issue[] {
  const issues: Issue[] = []
  const blocks = locale.document.blocks
  if (
    blocks.length > 0 &&
    blocks[0]?.name !== META_SECTION &&
    blocks.some(b => b.name === META_SECTION)
  ) {
    issues.push(
      warn('ini.section_order', `[${META_SECTION}] must be the first section`, locale.fileName)
    )
  }

  const sections = blocks.filter(block => block.name !== META_SECTION)
  const names = sections.map(block => block.name)
  for (let index = 1; index < names.length; index++) {
    const previous = names[index - 1]!
    const current = names[index]!
    if (compareName(previous, current) > 0) {
      issues.push(
        warn(
          'ini.section_order',
          `section [${current}] must be sorted before [${previous}]`,
          locale.fileName
        )
      )
    }
  }

  for (const block of sections) {
    const keys = block.lines
      .filter(line => line.kind === 'entry')
      .map(line => (line as { key: string }).key)
    for (let index = 1; index < keys.length; index++) {
      const previous = keys[index - 1]!
      const current = keys[index]!
      if (compareName(previous, current) > 0) {
        issues.push(
          warn(
            'ini.key_order',
            `key "${block.name}.${current}" must be sorted before "${previous}"`,
            locale.fileName
          )
        )
      }
    }
  }

  return issues
}
