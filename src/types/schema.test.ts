import { describe, expect, test } from 'bun:test'
import {
  type JSONSchema,
  coerceBooleanValue,
  getAllowedValues,
  getDefaultValue,
  getDescription,
  getInputType,
  getRequired,
  getTitle,
  hasObjectAndStringBranches,
  isEnumOnlySchema,
  isInputType,
  isToggleType,
  resolveValueSchema,
} from './schema'

describe('schema introspection', () => {
  test('resolves title and description with optional i18n translator fallback', () => {
    const schema: JSONSchema = {
      title: 'Provider',
      description: 'DNS provider name',
      'x-i18n-title': 'autocert.provider.title',
      'x-i18n-desc': 'autocert.provider.description',
    }
    const tr = (key: string) =>
      key === 'autocert.provider.title' ? '供應商' : key === 'autocert.provider.description' ? 'DNS 供應商' : undefined

    expect(getTitle(schema, 'provider')).toBe('Provider')
    expect(getTitle(schema, 'provider', tr)).toBe('供應商')
    expect(getTitle({}, 'idle_timeout')).toBe('Idle timeout')
    expect(getDescription(schema)).toBe('DNS provider name')
    expect(getDescription(schema, tr)).toBe('DNS 供應商')
  })

  test('extracts default, required, and allowed values across enum/const/anyOf/oneOf', () => {
    const schema: JSONSchema = {
      default: 'http',
      required: ['alias', 'scheme'],
      oneOf: [
        { const: 'http' },
        { enum: ['https', 'h2c'] },
        { anyOf: [{ const: 'tcp' }, { const: 'http' }] },
      ],
    }

    expect(getDefaultValue(schema)).toBe('http')
    expect(getDefaultValue({ const: 'local' })).toBe('local')
    expect(getRequired(schema)).toEqual(['alias', 'scheme'])
    expect(getAllowedValues(schema)).toEqual(['http', 'https', 'h2c', 'tcp'])
  })

  test('resolves input types and toggle/input predicates', () => {
    expect(getInputType({ type: 'boolean' })).toBe('boolean')
    expect(isToggleType({ type: 'boolean' })).toBe(true)
    expect(isInputType({ type: 'boolean' })).toBe(false)

    expect(getInputType({ type: ['null', 'integer'] })).toBe('integer')
    expect(isInputType({ type: ['null', 'integer'] })).toBe(true)

    expect(getInputType({ properties: { a: { type: 'string' } } })).toBe('object')
    expect(getInputType({ items: { type: 'string' } })).toBe('array')
    expect(getInputType({ anyOf: [{ type: 'null' }, { type: 'number' }] })).toBe('number')

    const boolOrStringUnion: JSONSchema = {
      anyOf: [
        { type: 'boolean' },
        { const: 'true', type: 'string' },
        { const: 'false', type: 'string' },
      ],
    }
    expect(getInputType(boolOrStringUnion)).toBe('boolean')
    expect(isToggleType(boolOrStringUnion)).toBe(true)
    expect(isInputType(boolOrStringUnion)).toBe(false)

    expect(coerceBooleanValue(true)).toBe(true)
    expect(coerceBooleanValue(false, true)).toBe(false)
    expect(coerceBooleanValue('true')).toBe(true)
    expect(coerceBooleanValue('false', true)).toBe(false)
    expect(coerceBooleanValue(undefined, 'true')).toBe(true)
    expect(coerceBooleanValue(undefined, undefined)).toBe(false)
  })

  test('distinguishes closed enum schemas from mixed anyOf string+enum schemas', () => {
    expect(isEnumOnlySchema({ type: 'string', enum: ['a', 'b'] })).toBe(true)
    expect(
      isEnumOnlySchema({
        oneOf: [{ const: 'http' }, { enum: ['https', 'h2c'] }],
      })
    ).toBe(true)
    expect(
      isEnumOnlySchema({
        anyOf: [
          { enum: ['proto http', 'proto https'], type: 'string' },
          { type: 'string', examples: ['header X-Foo bar'] },
        ],
      })
    ).toBe(false)
  })

  test('resolves value-specific union branches for mixed object/string schemas', () => {
    const dockerSchema: JSONSchema = {
      anyOf: [
        { type: 'object', properties: { scheme: { type: 'string' }, host: { type: 'string' } } },
        { type: 'string', format: 'uri' },
        { type: 'string', const: '$DOCKER_HOST' },
      ],
    }

    expect(hasObjectAndStringBranches(dockerSchema)).toBe(true)
    const strBranch = resolveValueSchema(dockerSchema, 'unix:///var/run/docker.sock')
    expect(getInputType(strBranch)).toBe('string')
    const objBranch = resolveValueSchema(dockerSchema, { scheme: 'tcp', host: '1.2.3.4' })
    expect(getInputType(objBranch)).toBe('object')
    expect(objBranch?.properties?.scheme).toBeDefined()
  })
})
