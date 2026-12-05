import '../../test/browser-env'
import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { dereference } from '@apidevtools/json-schema-ref-parser'
import { FieldInput } from '@/components/form/FieldInput'
import { getLabel } from '@/components/form/utils'
import { getTitle, type JSONSchema } from '@/types/schema'
import {
  annotateSchemaI18n,
  buildHashMap,
  diffGeneratedManifest,
  extractCheatsheetEntries,
  extractSchemaEntries,
  shortSourceHash,
} from './generated'
import { DEFAULT_LOCALE, i18n, translateCheatsheetText, translateSchemaText } from './index'

afterEach(() => {
  cleanup()
  void i18n.changeLanguage(DEFAULT_LOCALE)
})

describe('generated i18n IDs and manifest', () => {
  test('computes deterministic IDs and honors explicit x-i18n overrides before deref', async () => {
    const raw = {
      definitions: {
        Timeout: {
          type: 'string',
          'x-i18n': 'shared.timeout',
          title: 'Timeout',
          description: 'Request timeout',
        },
        LogConfig: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Log path' },
            untouched: { type: 'boolean' },
          },
        },
      },
      properties: {
        timeout: { $ref: '#/definitions/Timeout' },
        log: { $ref: '#/definitions/LogConfig' },
      },
    }

    annotateSchemaI18n(raw, 'config')
    const dereferenced = (await dereference(raw as Parameters<typeof dereference>[0])) as Record<
      string,
      unknown
    >
    const entries = extractSchemaEntries(dereferenced)

    expect(entries).toEqual({
      'config.LogConfig.path.description': 'Log path',
      'shared.timeout.description': 'Request timeout',
      'shared.timeout.title': 'Timeout',
    })
  })

  test('extracts deterministic cheatsheet IDs', () => {
    const entries = extractCheatsheetEntries({
      sections: [
        {
          id: 'matchers',
          title: 'Conditions',
          description: 'Match incoming requests',
          entries: [
            {
              id: 'matcher-path',
              name: 'path',
              kind: 'matcher',
              summary: 'Match request path',
              args: [{ name: 'pattern', description: 'Glob pattern' }],
            },
          ],
        },
      ],
    })

    expect(entries).toEqual({
      'entries.matcher-path.args.pattern': 'Glob pattern',
      'entries.matcher-path.summary': 'Match request path',
      'sections.matchers.description': 'Match incoming requests',
      'sections.matchers.title': 'Conditions',
    })
  })

  test('detects added, stale, and orphaned entries against manifest hashes', () => {
    const prevEntries = {
      'a.desc': 'Old description',
      'b.desc': 'Unchanged',
      'c.desc': 'Removed field',
    }
    const prevHashes = buildHashMap(prevEntries)
    const nextEntries = {
      'a.desc': 'Updated description',
      'b.desc': 'Unchanged',
      'd.desc': 'Brand new field',
    }
    const localeCatalog = {
      'a.desc': '旧描述',
      'b.desc': '未变化',
      'c.desc': '已移除字段',
    }

    const diff = diffGeneratedManifest(prevHashes, nextEntries, localeCatalog)
    expect(diff).toEqual({
      added: ['d.desc'],
      stale: ['a.desc'],
      orphaned: ['c.desc'],
    })
    expect(shortSourceHash('hello')).toBe(shortSourceHash('  hello  '))
  })

  test('translates generated schema and cheatsheet IDs with English fallback', async () => {
    const fieldSchema: JSONSchema = {
      type: 'boolean',
      description: 'Allow local addresses',
      'x-i18n-desc': 'acl.ACLConfig.allow_local.description',
    }
    const untranslatedSchema: JSONSchema = {
      type: 'string',
      description: 'Untranslated generated description',
      'x-i18n-desc': 'untranslated.some.field.description',
    }

    expect(getLabel(fieldSchema, 'allow_local')).toBe('Allow local addresses')
    expect(getTitle({ properties: { allow_local: fieldSchema } }, 'allow_local')).toBe(
      'Allow local addresses'
    )

    await i18n.changeLanguage('zh-CN')
    expect(getLabel(fieldSchema, 'allow_local')).toBe('允许本地地址')
    expect(getTitle({ properties: { allow_local: fieldSchema } }, 'allow_local')).toBe(
      '允许本地地址'
    )
    expect(getLabel(untranslatedSchema, 'some')).toBe('Untranslated generated description')
    expect(translateCheatsheetText('sections.matchers.title', 'Conditions')).toBe('条件')
    expect(translateSchemaText('nonexistent.key', 'Fallback Text')).toBe('Fallback Text')

    await i18n.changeLanguage('zh-TW')
    expect(getLabel(fieldSchema, 'allow_local')).toBe('允許本機位址')
    expect(translateCheatsheetText('sections.control-flow.title', 'Control Flow')).toBe('控制流程')
  })

  test('FieldInput re-renders schema label live when language switches', async () => {
    const schema: JSONSchema = {
      properties: {
        log_allowed: {
          type: 'boolean',
          description: 'Log allowed IPs?',
          'x-i18n-desc': 'acl.ACLLogConfig.log_allowed.description',
        },
      },
    }

    const view = render(
      createElement(FieldInput, {
        fieldKey: 'log_allowed',
        fieldValue: false,
        schema,
        placeholder: undefined,
        onChange: () => {},
        allowDelete: false,
      })
    )
    expect(view.getByText('Log allowed IPs?')).toBeDefined()

    await act(async () => {
      await i18n.changeLanguage('zh-TW')
    })
    expect(view.getByText('是否記錄已允許的 IP？')).toBeDefined()

    await act(async () => {
      await i18n.changeLanguage('zh-CN')
    })
    expect(view.getByText('是否记录已允许的 IP？')).toBeDefined()
  })
})
