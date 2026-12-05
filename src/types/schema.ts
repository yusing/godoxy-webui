export type SchemaPrimitive = string | number | boolean | null
export type SchemaInputType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object'

export interface JSONSchema {
  type?: string | string[]
  title?: string
  description?: string
  default?: unknown
  enum?: unknown[]
  const?: unknown
  anyOf?: JSONSchema[]
  oneOf?: JSONSchema[]
  allOf?: JSONSchema[]
  properties?: Record<string, JSONSchema>
  additionalProperties?: boolean | JSONSchema
  items?: JSONSchema | JSONSchema[]
  required?: string[]
  definitions?: Record<string, JSONSchema>
  format?: string
  pattern?: string
  minimum?: number
  maximum?: number
  'x-i18n'?: string
  'x-i18n-title'?: string
  'x-i18n-desc'?: string
  [key: string]: unknown
}

export type SchemaTranslator = (key: string, fallback?: string) => string | undefined

function humanizeKey(key: string): string {
  return key
    .replaceAll(/[_-]+/g, ' ')
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim()
}

export function getTitle(
  schema?: JSONSchema | null,
  key?: string,
  translate?: SchemaTranslator
): string {
  if (schema) {
    const i18nKey = schema['x-i18n-title']
    if (typeof i18nKey === 'string' && i18nKey && translate) {
      const translated = translate(i18nKey, schema.title)
      if (translated && translated !== i18nKey) {
        return translated
      }
    }
    if (typeof schema.title === 'string' && schema.title.trim().length > 0) {
      return schema.title.trim()
    }
  }
  return key ? humanizeKey(key) : ''
}

export function getDescription(
  schema?: JSONSchema | null,
  translate?: SchemaTranslator
): string | undefined {
  if (!schema) return undefined
  const i18nKey = schema['x-i18n-desc']
  if (typeof i18nKey === 'string' && i18nKey && translate) {
    const translated = translate(i18nKey, schema.description)
    if (translated && translated !== i18nKey) {
      return translated
    }
  }
  if (typeof schema.description === 'string' && schema.description.trim().length > 0) {
    return schema.description.trim()
  }
  return undefined
}

export function getDefaultValue(schema?: JSONSchema | null): unknown {
  if (!schema) return undefined
  if ('default' in schema && schema.default !== undefined) {
    return schema.default
  }
  if ('const' in schema && schema.const !== undefined) {
    return schema.const
  }
  return undefined
}

export function getAllowedValues(schema?: JSONSchema | null): SchemaPrimitive[] {
  if (!schema) return []
  const values: SchemaPrimitive[] = []
  const seen = new Set<SchemaPrimitive>()

  const add = (val: unknown) => {
    if (
      (typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean' ||
        val === null) &&
      !seen.has(val)
    ) {
      seen.add(val)
      values.push(val)
    }
  }

  const collect = (node: JSONSchema | undefined) => {
    if (!node) return
    if ('const' in node && node.const !== undefined) {
      add(node.const)
    }
    if (Array.isArray(node.enum)) {
      for (const item of node.enum) {
        add(item)
      }
    }
    if (Array.isArray(node.anyOf)) {
      for (const branch of node.anyOf) {
        collect(branch)
      }
    }
    if (Array.isArray(node.oneOf)) {
      for (const branch of node.oneOf) {
        collect(branch)
      }
    }
  }

  collect(schema)
  return values
}

export function getRequired(schema?: JSONSchema | null): string[] {
  if (!schema || !Array.isArray(schema.required)) return []
  return schema.required.filter((item): item is string => typeof item === 'string')
}

const VALID_INPUT_TYPES = new Set<SchemaInputType>([
  'string',
  'number',
  'integer',
  'boolean',
  'array',
  'object',
])

export function getInputType(schema?: JSONSchema | null): SchemaInputType {
  if (!schema) return 'string'

  if (typeof schema.type === 'string' && VALID_INPUT_TYPES.has(schema.type as SchemaInputType)) {
    return schema.type as SchemaInputType
  }

  if (Array.isArray(schema.type)) {
    for (const candidate of schema.type) {
      if (candidate !== 'null' && VALID_INPUT_TYPES.has(candidate as SchemaInputType)) {
        return candidate as SchemaInputType
      }
    }
  }

  if (schema.properties || (schema.additionalProperties && typeof schema.additionalProperties === 'object')) {
    return 'object'
  }
  if (schema.items) {
    return 'array'
  }

  const allowed = getAllowedValues(schema).filter((v) => v !== null)
  if (allowed.length > 0) {
    const first = allowed[0]
    if (typeof first === 'boolean') return 'boolean'
    if (typeof first === 'number') return Number.isInteger(first) ? 'integer' : 'number'
    return 'string'
  }

  for (const branch of [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])]) {
    if (branch.type === 'null') continue
    return getInputType(branch)
  }

  return 'string'
}

export function isToggleType(schema?: JSONSchema | null): boolean {
  return getInputType(schema) === 'boolean'
}

export function isInputType(schema?: JSONSchema | null): boolean {
  const inputType = getInputType(schema)
  return inputType === 'string' || inputType === 'number' || inputType === 'integer'
}
