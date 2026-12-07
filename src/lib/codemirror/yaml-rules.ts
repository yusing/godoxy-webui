import { type CompletionContext, type CompletionResult, autocompletion } from '@codemirror/autocomplete'
import { yamlLanguage } from '@codemirror/lang-yaml'
import { LanguageSupport } from '@codemirror/language'
import { type Input, type SyntaxNode, type SyntaxNodeRef, parseMixed } from '@lezer/common'
import type { Extension } from '@codemirror/state'
import { rulesBlockCompletionSource, rulesBlockLanguage } from './rules-block'

const RULE_YAML_FIELD_RE = /^\s*(?:-\s*)?(?:on|do)\s*:/

function findAncestorByName(node: SyntaxNode | null, name: string): SyntaxNode | null {
  for (let current = node; current; current = current.parent) {
    if (current.name === name) return current
  }
  return null
}

function normalizeYamlKey(key: string): string {
  if ((key.startsWith("'") && key.endsWith("'")) || (key.startsWith('"') && key.endsWith('"'))) {
    return key.slice(1, -1)
  }
  return key
}

export function isRulesBlockContentNode(
  node: SyntaxNodeRef | undefined,
  input: Pick<Input, 'read'>
): boolean {
  if (!node || node.name !== 'BlockLiteralContent') return false

  const blockLiteral = findAncestorByName(node.node, 'BlockLiteral')
  if (!blockLiteral) return false

  const pair = findAncestorByName(blockLiteral, 'Pair')
  if (!pair) return false

  const key = pair.getChild('Key')
  const keyNode = key?.getChild('Literal') ?? key?.getChild('QuotedLiteral')
  if (!keyNode) return false

  const keyName = normalizeYamlKey(input.read(keyNode.from, keyNode.to).trim())
  if (keyName === 'rules') return true
  if (keyName === 'not_found') {
    const parentPair = findAncestorByName(pair.parent, 'Pair')
    const parentKey = parentPair?.getChild('Key')
    const parentKeyNode = parentKey?.getChild('Literal') ?? parentKey?.getChild('QuotedLiteral')
    if (parentKeyNode) {
      return normalizeYamlKey(input.read(parentKeyNode.from, parentKeyNode.to).trim()) === 'rules'
    }
  }
  return false
}

export const yamlWithRulesBlockLanguage = yamlLanguage.configure({
  wrap: parseMixed((node, input) => {
    if (!isRulesBlockContentNode(node, input)) return null
    return { parser: rulesBlockLanguage.parser }
  }),
})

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

  // Support embedded rules-block literals (`rules: |` / `rules.not_found: |`)
  const cursor = context.state.doc.line(line.number).from + context.pos - line.from
  void cursor
  for (let ln = line.number - 1; ln >= Math.max(1, line.number - 60); ln -= 1) {
    const prev = context.state.doc.line(ln).text
    if (/^\s*(?:rules|not_found)\s*:\s*\|/.test(prev)) {
      return rulesBlockCompletionSource(context)
    }
    if (/^\S/.test(prev) && !/^\s*(?:rules|not_found)\s*:/.test(prev)) {
      break
    }
  }

  return null
}

export function yamlRulesExtensions(): Extension[] {
  return [
    new LanguageSupport(yamlWithRulesBlockLanguage),
    autocompletion({
      override: [yamlRulesCompletionSource],
    }),
  ]
}
