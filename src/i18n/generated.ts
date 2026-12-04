import { createHash } from 'node:crypto'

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

function sanitizeSegment(segment: string): string {
  return segment.replaceAll(/[^a-zA-Z0-9_-]+/g, '_')
}

/**
 * Annotates JSON Schema nodes in place with deterministic i18n IDs before dereferencing:
 * - Explicit `x-i18n-title` / `x-i18n-desc` take highest precedence.
 * - Explicit `x-i18n` sets the base prefix (`<x-i18n>.title` / `<x-i18n>.description`).
 * - Otherwise computes `<schemaName>.<canonicalPath>.title` / `.description`.
 * Nodes without `title` or `description` are left untouched.
 */
export function annotateSchemaI18n(root: unknown, schemaName: string): void {
  const prefix = sanitizeSegment(schemaName)
  const visited = new Set<object>()

  function walk(node: unknown, pathSegments: string[]) {
    if (!isRecord(node) || visited.has(node)) return
    visited.add(node)

    const explicitBase =
      typeof node['x-i18n'] === 'string' && node['x-i18n'].trim()
        ? node['x-i18n'].trim()
        : undefined
    const computedBase = pathSegments.length > 0 ? [prefix, ...pathSegments].join('.') : prefix
    const base = explicitBase ?? computedBase

    if (typeof node.title === 'string' && node.title.trim().length > 0 && !node['x-i18n-title']) {
      node['x-i18n-title'] = `${base}.title`
    }
    if (
      typeof node.description === 'string' &&
      node.description.trim().length > 0 &&
      !node['x-i18n-desc']
    ) {
      node['x-i18n-desc'] = `${base}.description`
    }

    if (isRecord(node.definitions)) {
      for (const [defName, defSchema] of Object.entries(node.definitions)) {
        walk(defSchema, [sanitizeSegment(defName)])
      }
    }
    if (isRecord(node.properties)) {
      for (const [propName, propSchema] of Object.entries(node.properties)) {
        walk(propSchema, [...pathSegments, sanitizeSegment(propName)])
      }
    }
    if (isRecord(node.additionalProperties)) {
      walk(node.additionalProperties, [...pathSegments, '_additional'])
    }
    if (isRecord(node.items)) {
      walk(node.items, [...pathSegments, '_item'])
    }
    for (const combinator of ['anyOf', 'oneOf', 'allOf'] as const) {
      const list = node[combinator]
      if (Array.isArray(list)) {
        list.forEach((branch, index) => {
          walk(branch, [...pathSegments, `${combinator}_${index}`])
        })
      }
    }
    for (const branchKey of ['if', 'then', 'else'] as const) {
      if (isRecord(node[branchKey])) {
        walk(node[branchKey], [...pathSegments, branchKey])
      }
    }
  }

  walk(root, [])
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
