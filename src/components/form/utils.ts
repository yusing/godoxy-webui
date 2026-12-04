import { capitalCase } from 'change-case'
import { translateSchemaText } from '@/i18n'
import { getUnionSchemas, isToggleType, isUnionType, type JSONSchema } from '@/types/schema'

export {
  canAddKey,
  compareKeys,
  getAdditionalPropertiesSchema,
  getDescription,
  getEffectiveValueSchema,
  getLabel,
  getTypePriority,
  isNullishOrEmptyFieldValue,
  stringify,
}

function stringify(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (value === null) return undefined
  return String(value)
}

/** True when a reset control should stay hidden: null, undefined, or "". */
function isNullishOrEmptyFieldValue(value: unknown): boolean {
  if (value == null) return true
  if (typeof value === 'string' && value === '') return true
  return false
}

/**
 * On `group/field-row` (and list/complex rows). FormContainer’s `form-field-cols` tightens
 * `gap-x` on md+ only when this row is :hover or :focus-within and contains
 * [data-form-row-action], so a filled-but-idle field keeps the wider default column gap.
 */
const FORM_FIELD_ROW_ATTR = 'data-form-field-row' as const

export const FormFieldRowProps = { [FORM_FIELD_ROW_ATTR]: '' } as const

function canAddKey(schema: JSONSchema) {
  if (schema.additionalProperties === undefined) return false
  switch (typeof schema.additionalProperties) {
    case 'boolean':
      return schema.additionalProperties
    case 'object':
      return true
    default:
      return false
  }
}

function getTypePriority(type: string) {
  switch (type) {
    case 'boolean':
      return 0
    case 'string':
      return 1
    case 'number':
    case 'integer':
      return 2
    case 'object':
      return 3
    default:
      return 4
  }
}

function getSchemaTypePriority(schema: JSONSchema | undefined, fallbackValue: unknown): number {
  if (!schema) return getTypePriority(typeof fallbackValue)

  const t = schema.type
  if (typeof t === 'string') return getTypePriority(t)
  if (Array.isArray(t) && t.length > 0) {
    return Math.min(...t.map(e => getTypePriority(e)))
  }

  if (isUnionType(schema)) {
    const unionSchemas = getUnionSchemas(schema)
    if (unionSchemas.length > 0) {
      return Math.min(...unionSchemas.map(s => getSchemaTypePriority(s, fallbackValue)))
    }
  }

  // Infer object if schema defines object-ish structure without explicit type
  if (schema.properties || schema.additionalProperties) {
    return getTypePriority('object')
  }

  return getTypePriority(typeof fallbackValue)
}

function getKeyValueSchema(
  schema: JSONSchema,
  key: string,
  value: unknown
): JSONSchema | undefined {
  const direct = schema.properties?.[key]
  if (direct) return direct
  const ap = getAdditionalPropertiesSchema(schema)
  if (!ap) return undefined
  return getEffectiveValueSchema(ap, value) ?? ap
}

function compareKeys(
  key1: string,
  key2: string,
  {
    keyField,
    nameField,
    schema,
    defaultValues,
  }: {
    keyField: string
    nameField: string
    schema: JSONSchema
    defaultValues: Record<string, unknown>
  }
) {
  // Priority 1: keyField and nameField come first
  if (key1 === keyField || key1 === nameField) return -1
  if (key2 === keyField || key2 === nameField) return 1

  const schema1 = getKeyValueSchema(schema, key1, defaultValues[key1])
  const schema2 = getKeyValueSchema(schema, key2, defaultValues[key2])

  const priority1 = getSchemaTypePriority(schema1, defaultValues[key1])
  const priority2 = getSchemaTypePriority(schema2, defaultValues[key2])

  // Priority 2: Sort by type priority, if same type, keep original order
  return priority1 - priority2
}

function getAdditionalPropertiesSchema(schema: JSONSchema): JSONSchema | undefined {
  const ap = schema.additionalProperties
  if (!ap || typeof ap === 'boolean') return undefined
  return ap
}

/**
 * Determines the effective schema for a value based on its type.
 * For union types (anyOf/oneOf), finds the matching schema variant.
 */
function getEffectiveValueSchema(
  vSchema: JSONSchema | undefined,
  value: unknown
): JSONSchema | undefined {
  if (!vSchema || isToggleType(vSchema)) return vSchema

  // Check if this is a union type schema
  if (isUnionType(vSchema)) {
    const unionSchemas = getUnionSchemas(vSchema)
    const valueType = typeof value

    // For string values, try to match a string schema
    if (valueType === 'string' && value !== null && value !== undefined) {
      // First, look for const or enum matches
      for (const unionSchema of unionSchemas) {
        if (unionSchema.const === value) return unionSchema
        if (unionSchema.enum && unionSchema.enum.includes(value as string)) return unionSchema
      }
      // Then, look for string type schemas (URL, etc.)
      for (const unionSchema of unionSchemas) {
        const schemaType = unionSchema.type
        if (schemaType === 'string') {
          return unionSchema
        }
      }
    }

    // For object values, look for object schema
    if (valueType === 'object' && value !== null && !Array.isArray(value)) {
      for (const unionSchema of unionSchemas) {
        if (unionSchema.type === 'object' || unionSchema.type === undefined) {
          // Check if this looks like an object with the expected properties
          if (unionSchema.properties) {
            return unionSchema
          }
        }
      }
    }

    // Fallback: return first matching type
    return vSchema
  }

  return vSchema
}

/** Primary label: matches schema getTitle / StoreFieldInput. */
function getLabel(schema: JSONSchema | undefined, field: string, _language?: string): string {
  if (!schema) return field
  if (schema.title) return translateSchemaText(schema['x-i18n-title'], schema.title)
  if (schema.description) return translateSchemaText(schema['x-i18n-desc'], schema.description)
  return capitalCase(field)
}

/** Secondary line: preserve the configuration key when its label is different. */
function getDescription(schema: JSONSchema | undefined, field: string): string | undefined {
  if (!schema) return undefined
  if (getLabel(schema, field) !== field) return field
  return undefined
}
