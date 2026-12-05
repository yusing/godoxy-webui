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
