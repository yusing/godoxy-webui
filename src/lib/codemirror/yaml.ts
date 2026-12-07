import { autocompletion } from '@codemirror/autocomplete'
import { LanguageSupport } from '@codemirror/language'
import { EditorState, type Extension } from '@codemirror/state'
import { yamlSchema } from 'codemirror-json-schema-refined/yaml'
import { parse as parseYAML } from 'yaml'
import { yamlRulesCompletionSource, yamlWithRulesBlockLanguage } from './yaml-rules'

export interface YamlEditorExtensionOptions {
  schema?: Record<string, unknown>
  readOnly?: boolean
}

export function createYamlExtensions(options: YamlEditorExtensionOptions = {}): Extension[] {
  const extensions: Extension[] = [
    new LanguageSupport(yamlWithRulesBlockLanguage),
    autocompletion({
      override: [yamlRulesCompletionSource],
    }),
  ]

  if (options.schema) {
    extensions.push(yamlSchema(options.schema as Parameters<typeof yamlSchema>[0]))
  }

  if (options.readOnly) {
    extensions.push(EditorState.readOnly.of(true))
  }

  return extensions
}

export function parseYamlSafe<T = unknown>(
  text: string
): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: parseYAML(text) as T }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
