import { createHighlighterCore, type HighlighterCore, type LanguageRegistration } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import {
  ACTION_KEYWORDS,
  CONDITION_KEYWORDS,
  CONTROL_KEYWORDS,
  DYNAMIC_VARIABLE_FUNCTIONS,
  HTTP_METHODS,
  LOG_LEVELS,
  MUTATION_TARGETS,
  PATTERN_KEYWORDS,
  PROTOCOLS,
  STATIC_VARIABLES,
} from './rules-block-common'

const allKeywords = Array.from(new Set([...CONDITION_KEYWORDS, ...ACTION_KEYWORDS]))
const allVars = Array.from(new Set([...STATIC_VARIABLES, ...DYNAMIC_VARIABLE_FUNCTIONS]))

export const rulesBlockTextMateGrammar: LanguageRegistration = {
  name: 'godoxy-rules',
  scopeName: 'source.godoxy-rules',
  repository: {},
  patterns: [
    { name: 'comment.line.number-sign.godoxy-rules', match: '#.*$' },
    { name: 'string.quoted.double.godoxy-rules', begin: '"', end: '"', patterns: [{ name: 'constant.character.escape', match: '\\.' }] },
    { name: 'string.quoted.single.godoxy-rules', begin: "'", end: "'", patterns: [{ name: 'constant.character.escape', match: '\\.' }] },
    { name: 'string.quoted.other.godoxy-rules', begin: '`', end: '`' },
    {
      name: 'variable.other.godoxy-rules',
      match: `\\$(?:${allVars.join('|')}|[a-zA-Z_][a-zA-Z0-9_]*)\\b`,
    },
    {
      name: 'keyword.control.godoxy-rules',
      match: `\\b(?:${CONTROL_KEYWORDS.join('|')})\\b`,
    },
    {
      name: 'support.function.pattern.godoxy-rules',
      match: `\\b(?:${PATTERN_KEYWORDS.join('|')})\\b`,
    },
    {
      name: 'keyword.operator.word.godoxy-rules',
      match: `\\b(?:${allKeywords.join('|')})\\b`,
    },
    {
      name: 'variable.other.property.godoxy-rules',
      match: `\\b(?:${MUTATION_TARGETS.join('|')})\\b`,
    },
    {
      name: 'constant.language.http-method.godoxy-rules',
      match: `\\b(?:${HTTP_METHODS.join('|')})\\b`,
    },
    {
      name: 'constant.language.protocol.godoxy-rules',
      match: `\\b(?:${PROTOCOLS.join('|')})\\b`,
    },
    {
      name: 'constant.language.log-level.godoxy-rules',
      match: `\\b(?:${LOG_LEVELS.join('|')})\\b`,
    },
    { name: 'constant.numeric.godoxy-rules', match: '\\b\\d+(?:\\.\\d+)?\\b' },
    { name: 'keyword.operator.logical.godoxy-rules', match: '(\\|\\||&&|[!&|])' },
  ],
}

export async function createRulesShikiHighlighter(): Promise<HighlighterCore> {
  const [yamlLang, jsonLang, githubLight, githubDark] = await Promise.all([
    import('@shikijs/langs/yaml'),
    import('@shikijs/langs/json'),
    import('@shikijs/themes/github-light'),
    import('@shikijs/themes/github-dark'),
  ])

  return createHighlighterCore({
    themes: [githubLight.default, githubDark.default],
    langs: [yamlLang.default, jsonLang.default, rulesBlockTextMateGrammar],
    engine: createJavaScriptRegexEngine(),
  })
}
