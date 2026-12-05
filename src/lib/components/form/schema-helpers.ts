import type { JSONSchema } from '@/types/schema'
import { getAllowedValues, getRequired } from '@/types/schema'

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Resolves a schema by unwrapping nullable anyOf/oneOf wrappers and merging allOf branches.
 */
export function resolveEffectiveSchema(schema?: JSONSchema | null): JSONSchema | undefined {
  if (!schema) return undefined

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const mergedProps: Record<string, JSONSchema> = { ...schema.properties }
    const mergedReq = new Set<string>(getRequired(schema))
    let additionalProperties = schema.additionalProperties
    for (const part of schema.allOf) {
      const resolved = resolveEffectiveSchema(part)
      if (!resolved) continue
      if (resolved.properties) {
        Object.assign(mergedProps, resolved.properties)
      }
      for (const req of getRequired(resolved)) {
        mergedReq.add(req)
      }
      if (additionalProperties === undefined && resolved.additionalProperties !== undefined) {
        additionalProperties = resolved.additionalProperties
      }
    }
    return {
      ...schema,
      type: schema.type ?? 'object',
      properties: mergedProps,
      required: [...mergedReq],
      additionalProperties,
    }
  }

  const union = schema.anyOf ?? schema.oneOf
  if (Array.isArray(union) && union.length > 0 && !schema.properties && !schema.items) {
    const nonNull = union.filter((b) => b.type !== 'null')
    if (nonNull.length === 1) {
      const inner = resolveEffectiveSchema(nonNull[0])
      if (inner) {
        return {
          ...inner,
          title: schema.title ?? inner.title,
          description: schema.description ?? inner.description,
          'x-i18n-title': schema['x-i18n-title'] ?? inner['x-i18n-title'],
          'x-i18n-desc': schema['x-i18n-desc'] ?? inner['x-i18n-desc'],
          default: schema.default !== undefined ? schema.default : inner.default,
        }
      }
    }
  }

  return schema
}

export function getSchemaProperties(schema?: JSONSchema | null): Record<string, JSONSchema> {
  const effective = resolveEffectiveSchema(schema)
  if (!effective?.properties) return {}
  return effective.properties
}

export function getAdditionalPropertiesSchema(schema?: JSONSchema | null): JSONSchema | undefined {
  const effective = resolveEffectiveSchema(schema)
  if (!effective) return undefined
  if (effective.additionalProperties && typeof effective.additionalProperties === 'object') {
    return effective.additionalProperties
  }
  return undefined
}

export function allowsAdditionalProperties(schema?: JSONSchema | null): boolean {
  const effective = resolveEffectiveSchema(schema)
  if (!effective) return false
  if (effective.additionalProperties === true) return true
  return typeof effective.additionalProperties === 'object' && effective.additionalProperties !== null
}

export function getItemsSchema(schema?: JSONSchema | null): JSONSchema | undefined {
  const effective = resolveEffectiveSchema(schema)
  if (!effective?.items) return undefined
  if (Array.isArray(effective.items)) {
    return effective.items[0]
  }
  return effective.items
}

export function getUnionBranches(schema?: JSONSchema | null): JSONSchema[] {
  if (!schema) return []
  const raw = schema.anyOf ?? schema.oneOf
  if (!Array.isArray(raw)) return []
  return raw.filter((b) => b.type !== 'null')
}

export function getBranchKeyValues(branch: JSONSchema, keyField: string): string[] {
  const effective = resolveEffectiveSchema(branch)
  const prop = effective?.properties?.[keyField]
  if (!prop) return []
  return getAllowedValues(prop).filter((v): v is string => typeof v === 'string' && v.length > 0)
}

export function getBranchKeyOptions(
  schema: JSONSchema | null | undefined,
  keyField: string
): string[] {
  const branches = getUnionBranches(schema)
  const seen = new Set<string>()
  const result: string[] = []
  for (const branch of branches) {
    const vals = getBranchKeyValues(branch, keyField)
    if (vals.length > 0) {
      const primary = vals[0]!
      if (!seen.has(primary)) {
        seen.add(primary)
        result.push(primary)
      }
    }
  }
  return result
}

export function resolveBranchByKey(
  schema: JSONSchema | null | undefined,
  keyField: string,
  keyValue: string | undefined
): JSONSchema | undefined {
  const branches = getUnionBranches(schema)
  if (branches.length === 0) return resolveEffectiveSchema(schema)
  if (!keyValue) return resolveEffectiveSchema(branches[0])

  for (const branch of branches) {
    const vals = getBranchKeyValues(branch, keyField)
    if (vals.includes(keyValue)) {
      return resolveEffectiveSchema(branch)
    }
  }
  return undefined
}

export function cleanRecord(obj: Record<string, unknown>): Record<string, unknown> | undefined {
  const next: Record<string, unknown> = {}
  let count = 0
  for (const key of Object.keys(obj)) {
    if (!Object.hasOwn(obj, key)) continue
    const val = obj[key]
    if (val !== undefined) {
      next[key] = val
      count++
    }
  }
  return count > 0 ? next : undefined
}
