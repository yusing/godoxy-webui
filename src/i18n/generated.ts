import { createHash } from 'node:crypto'
import { annotateSchemaI18n } from './schema-annotate'

export { annotateSchemaI18n }

export type GeneratedManifest = {
  schema: Record<string, string>
  cheatsheet: Record<string, string>
}

export type GeneratedDiff = {
  added: string[]
  stale: string[]
  orphaned: string[]
}

export type CheatsheetArg = {
  name: string
  description: string
}

export type CheatsheetEntry = {
  id: string
  name: string
  kind: string
  summary?: string
  description?: string[]
  args?: CheatsheetArg[]
}

export type CheatsheetSection = {
  id: string
  title: string
  description?: string
  entries: CheatsheetEntry[]
}

export type CheatsheetDocument = {
  sections: CheatsheetSection[]
}

export function shortSourceHash(value: string): string {
  return createHash('sha256').update(value.trim()).digest('hex').slice(0, 8)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function extractSchemaEntries(root: unknown): Record<string, string> {
  const entries: Record<string, string> = {}
  const visited = new Set<object>()

  function walk(node: unknown) {
    if (!isRecord(node) || visited.has(node)) return
    visited.add(node)

    if (typeof node['x-i18n-title'] === 'string' && typeof node.title === 'string') {
      entries[node['x-i18n-title']] = node.title
    }
    if (typeof node['x-i18n-desc'] === 'string' && typeof node.description === 'string') {
      entries[node['x-i18n-desc']] = node.description
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const item of value) walk(item)
      } else if (isRecord(value)) {
        walk(value)
      }
    }
  }

  walk(root)
  return Object.fromEntries(Object.entries(entries).toSorted(([a], [b]) => a.localeCompare(b)))
}

export function extractCheatsheetEntries(doc: CheatsheetDocument): Record<string, string> {
  const entries: Record<string, string> = {}
  for (const section of doc.sections) {
    if (section.title?.trim()) {
      entries[`sections.${section.id}.title`] = section.title
    }
    if (section.description?.trim()) {
      entries[`sections.${section.id}.description`] = section.description
    }
    for (const entry of section.entries) {
      if (entry.summary?.trim()) {
        entries[`entries.${entry.id}.summary`] = entry.summary
      }
      for (const arg of entry.args ?? []) {
        if (arg.description?.trim()) {
          entries[`entries.${entry.id}.args.${arg.name}`] = arg.description
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(entries).toSorted(([a], [b]) => a.localeCompare(b)))
}

export function buildHashMap(entries: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(entries)
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([id, text]) => [id, shortSourceHash(text)])
  )
}

export function diffGeneratedManifest(
  prevHashes: Record<string, string>,
  nextEntries: Record<string, string>,
  localeCatalog: Record<string, string>
): GeneratedDiff {
  const nextHashes = buildHashMap(nextEntries)
  const added: string[] = []
  const stale: string[] = []
  const orphaned: string[] = []

  for (const [id, nextHash] of Object.entries(nextHashes)) {
    if (!(id in localeCatalog)) {
      added.push(id)
    } else if (prevHashes[id] && prevHashes[id] !== nextHash) {
      stale.push(id)
    }
  }

  for (const id of Object.keys(localeCatalog)) {
    if (!(id in nextHashes)) {
      orphaned.push(id)
    }
  }

  return { added, stale, orphaned }
}
