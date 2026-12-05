import { createHash } from 'node:crypto'
import { annotateSchemaI18n } from '../types/godoxy/schema-annotate'

export { annotateSchemaI18n }

export interface GeneratedCheatsheetArg {
  name: string
  description?: string
}

export interface GeneratedCheatsheetEntry {
  id: string
  summary?: string
  args?: GeneratedCheatsheetArg[]
}

export interface GeneratedCheatsheetSection {
  id: string
  title?: string
  description?: string
  entries: GeneratedCheatsheetEntry[]
}

export interface GeneratedCheatsheetInput {
  sections: GeneratedCheatsheetSection[]
}

export interface GeneratedManifest {
  schema: Record<string, string>
  cheatsheet: Record<string, string>
}

export interface LocaleDiffResult {
  missing: string[]
  extra: string[]
  stale: string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function shortSourceHash(source: string): string {
  return createHash('sha256').update(source.trim(), 'utf8').digest('hex').slice(0, 8)
}

export function sortRecordKeys<T>(record: Record<string, T>): Record<string, T> {
  const sorted: Record<string, T> = {}
  for (const key of Object.keys(record).toSorted()) {
    sorted[key] = record[key]!
  }
  return sorted
}

export function extractSchemaEntries(root: unknown, schemaName: string): Record<string, string> {
  const clone = structuredClone(root)
  annotateSchemaI18n(clone, schemaName)

  const entries: Record<string, string> = {}
  const visited = new Set<object>()

  function walk(node: unknown): void {
    if (!isRecord(node) || visited.has(node)) return
    visited.add(node)

    if (
      typeof node['x-i18n-title'] === 'string' &&
      typeof node.title === 'string' &&
      node.title.trim().length > 0
    ) {
      entries[node['x-i18n-title']] = node.title.trim()
    }
    if (
      typeof node['x-i18n-desc'] === 'string' &&
      typeof node.description === 'string' &&
      node.description.trim().length > 0
    ) {
      entries[node['x-i18n-desc']] = node.description.trim()
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          walk(item)
        }
      } else if (isRecord(value)) {
        walk(value)
      }
    }
  }

  walk(clone)
  return sortRecordKeys(entries)
}

export function extractCheatsheetEntries(
  cheatsheet: GeneratedCheatsheetInput
): Record<string, string> {
  const entries: Record<string, string> = {}

  for (const section of cheatsheet.sections) {
    if (section.title?.trim()) {
      entries[`sections.${section.id}.title`] = section.title.trim()
    }
    if (section.description?.trim()) {
      entries[`sections.${section.id}.description`] = section.description.trim()
    }
    for (const entry of section.entries) {
      if (entry.summary?.trim()) {
        entries[`entries.${entry.id}.summary`] = entry.summary.trim()
      }
      for (const arg of entry.args ?? []) {
        if (arg.name && arg.description?.trim()) {
          entries[`entries.${entry.id}.args.${arg.name}`] = arg.description.trim()
        }
      }
    }
  }

  return sortRecordKeys(entries)
}

export function computeHashes(entries: Record<string, string>): Record<string, string> {
  const hashes: Record<string, string> = {}
  for (const key of Object.keys(entries).toSorted()) {
    hashes[key] = shortSourceHash(entries[key]!)
  }
  return hashes
}

export function buildManifest(sources: {
  schema: Record<string, string>
  cheatsheet: Record<string, string>
}): GeneratedManifest {
  return {
    schema: computeHashes(sources.schema),
    cheatsheet: computeHashes(sources.cheatsheet),
  }
}

export function diffLocaleAgainstSource(
  sourceEntries: Record<string, string>,
  localeEntries: Record<string, string>,
  storedHashes?: Record<string, string>,
  currentHashes?: Record<string, string>
): LocaleDiffResult {
  const missing: string[] = []
  const extra: string[] = []
  const stale: string[] = []

  const effectiveCurrent = currentHashes ?? computeHashes(sourceEntries)

  for (const key of Object.keys(sourceEntries).toSorted()) {
    if (!Object.hasOwn(localeEntries, key)) {
      missing.push(key)
    } else if (
      storedHashes &&
      Object.hasOwn(storedHashes, key) &&
      storedHashes[key] !== effectiveCurrent[key]
    ) {
      stale.push(key)
    }
  }

  for (const key of Object.keys(localeEntries).toSorted()) {
    if (!Object.hasOwn(sourceEntries, key)) {
      extra.push(key)
    }
  }

  return { missing, extra, stale }
}
