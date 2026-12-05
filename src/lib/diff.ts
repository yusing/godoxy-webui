import { dequal } from 'dequal'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Recursively compares two values using deep equality and returns dotted paths
 * where they differ, up to `maxDepth` nesting levels (default 3).
 */
export function getDiffs(orig: unknown, current: unknown, maxDepth = 3): string[] {
  const diffs: string[] = []

  function walk(a: unknown, b: unknown, path: string, depth: number): void {
    if (dequal(a, b)) return

    if (depth < maxDepth && isPlainObject(a) && isPlainObject(b)) {
      const keys = new Set<string>([...Object.keys(a), ...Object.keys(b)])
      for (const key of keys) {
        const nextPath = path ? `${path}.${key}` : key
        const aVal = Object.hasOwn(a, key) ? a[key] : undefined
        const bVal = Object.hasOwn(b, key) ? b[key] : undefined
        walk(aVal, bVal, nextPath, depth + 1)
      }
      return
    }

    if (depth === 0 && !path) {
      if (isPlainObject(a) && b === undefined) {
        for (const key of Object.keys(a)) {
          diffs.push(key)
        }
        return
      }
      if (a === undefined && isPlainObject(b)) {
        for (const key of Object.keys(b)) {
          diffs.push(key)
        }
        return
      }
    }

    if (path) {
      diffs.push(path)
    }
  }

  walk(orig, current, '', 0)
  return diffs
}
