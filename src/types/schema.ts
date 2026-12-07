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

const ACRONYM_MAP: Record<string, string> = {
  api: 'API',
  ca: 'CA',
  cidr: 'CIDR',
  cpu: 'CPU',
  dns: 'DNS',
  hmac: 'HMAC',
  http: 'HTTP',
  https: 'HTTPS',
  id: 'ID',
  ip: 'IP',
  mtls: 'mTLS',
  sni: 'SNI',
  spa: 'SPA',
  ssl: 'SSL',
  tcp: 'TCP',
  tls: 'TLS',
  udp: 'UDP',
  url: 'URL',
  vmid: 'VMID',
}

function humanizeKey(key: string): string {
  const words = key
    .replaceAll(/[_-]+/g, ' ')
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return ''
  return words
    .map((word, index) => {
      const lower = word.toLowerCase()
      if (Object.hasOwn(ACRONYM_MAP, lower)) {
        return ACRONYM_MAP[lower]!
      }
      if (index === 0) {
        return lower.charAt(0).toUpperCase() + lower.slice(1)
      }
      return lower
    })
    .join(' ')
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

function isBooleanLiteralBranch(branch: JSONSchema): boolean {
  if (branch.type === 'boolean') return true
  if (branch.const === true || branch.const === false || branch.const === 'true' || branch.const === 'false') {
    return true
  }
  if (Array.isArray(branch.enum) && branch.enum.length > 0) {
    return branch.enum.every(
      (v) => v === true || v === false || v === 'true' || v === 'false'
    )
  }
  return false
}

function isBooleanUnionSchema(schema: JSONSchema): boolean {
  const branches = [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])].filter(
    (b) => b.type !== 'null'
  )
  if (branches.length === 0) return false
  return (
    branches.some((b) => b.type === 'boolean' || typeof b.const === 'boolean') &&
    branches.every((b) => isBooleanLiteralBranch(b))
  )
}

export function coerceBooleanValue(value: unknown, fallback?: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  if (typeof fallback === 'boolean') return fallback
  if (fallback === 'true') return true
  if (fallback === 'false') return false
  return false
}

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

  if (isBooleanUnionSchema(schema)) {
    return 'boolean'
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

/**
 * True when every non-null branch of `schema` is closed to explicit `enum`/`const` values.
 * Mixed `anyOf`/`oneOf` schemas (e.g. `proto {http|https}` + free-form `header {key}`) return false.
 */
export function isEnumOnlySchema(schema?: JSONSchema | null): boolean {
  if (!schema) return false

  const checkBranch = (node: JSONSchema): boolean => {
    if (Array.isArray(node.enum) && node.enum.length > 0) return true
    if (node.const !== undefined && node.const !== null) return true

    if (Array.isArray(node.anyOf) || Array.isArray(node.oneOf)) {
      const branches = [...(node.anyOf ?? []), ...(node.oneOf ?? [])].filter(
        (b) => b.type !== 'null'
      )
      return branches.length > 0 && branches.every((b) => checkBranch(b))
    }

    if (Array.isArray(node.allOf) && node.allOf.length > 0) {
      return node.allOf.some((b) => checkBranch(b))
    }

    return false
  }

  return checkBranch(schema)
}

function branchMatchesValue(branch: JSONSchema, value: unknown): boolean {
  if (branch.type === 'null') return value === null
  const inputType = getInputType(branch)
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return inputType === 'object'
  }
  if (Array.isArray(value)) {
    return inputType === 'array'
  }
  if (typeof value === 'boolean') {
    return inputType === 'boolean'
  }
  if (typeof value === 'number') {
    return inputType === 'number' || inputType === 'integer'
  }
  if (typeof value === 'string') {
    return inputType === 'string'
  }
  return false
}

/**
 * Selects the union branch matching a concrete runtime `value` (e.g. `providers.docker` string URL vs object).
 */
export function resolveValueSchema(
  schema: JSONSchema | null | undefined,
  value: unknown
): JSONSchema | undefined {
  if (!schema) return undefined
  const unions = [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])].filter(
    (branch) => branch.type !== 'null'
  )
  if (unions.length === 0) return schema

  if (value !== undefined) {
    const matched = unions.filter((branch) => branchMatchesValue(branch, value))
    if (matched.length === 1) return matched[0]
    if (matched.length > 1) {
      return {
        ...schema,
        anyOf: matched,
        oneOf: undefined,
      }
    }
  }

  return schema
}

/**
 * Checks whether a schema accepts both structured objects and string values across union branches.
 */
export function hasObjectAndStringBranches(schema?: JSONSchema | null): boolean {
  if (!schema) return false
  const unions = [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])].filter(
    (branch) => branch.type !== 'null'
  )
  if (unions.length < 2) return false
  const hasObj = unions.some((branch) => getInputType(branch) === 'object')
  const hasStr = unions.some((branch) => getInputType(branch) === 'string')
  return hasObj && hasStr
}
