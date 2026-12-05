import { type CompletionContext, type CompletionResult, autocompletion } from '@codemirror/autocomplete'
import { yaml } from '@codemirror/lang-yaml'
import type { Extension } from '@codemirror/state'
import { rulesBlockCompletionSource } from './rules-block'

const RULE_YAML_FIELD_RE = /^\s*(?:-\s*)?(?:on|do)\s*:/

export function yamlRulesCompletionSource(context: CompletionContext): CompletionResult | null {
  const line = context.state.doc.lineAt(context.pos)
  const textBefore = line.text.slice(0, context.pos - line.from)

  if (RULE_YAML_FIELD_RE.test(textBefore)) {
    return rulesBlockCompletionSource(context)
  }

  // Also support multi-line YAML block scalars under on: | / do: |
  if (line.number > 1 && /^\s{2,}/.test(line.text)) {
    for (let ln = line.number - 1; ln >= Math.max(1, line.number - 20); ln -= 1) {
      const prevLine = context.state.doc.line(ln).text
      if (RULE_YAML_FIELD_RE.test(prevLine)) {
        return rulesBlockCompletionSource(context)
      }
      if (/^\s*(?:-\s*)?name\s*:/.test(prevLine)) {
        break
      }
    }
  }

  return null
}

export function yamlRulesExtensions(): Extension[] {
  return [
    yaml(),
    autocompletion({
      override: [yamlRulesCompletionSource],
    }),
  ]
}
