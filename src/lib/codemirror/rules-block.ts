import {
  type Completion,
  type CompletionContext,
  type CompletionResult,
  autocompletion,
} from '@codemirror/autocomplete'
import { StreamLanguage, type StringStream } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import {
  ACTION_SET,
  CONDITION_SET,
  CONTROL_SET,
  DYNAMIC_VARIABLE_SET,
  HTTP_METHODS,
  HTTP_METHOD_SET,
  LOG_LEVELS,
  LOG_LEVEL_SET,
  MUTATION_TARGETS,
  MUTATION_TARGET_SET,
  PATTERN_SET,
  PROTOCOLS,
  PROTOCOL_SET,
  STATIC_VARIABLE_SET,
  getCheatsheetCompletions,
} from './rules-block-common'

interface RulesBlockState {
  braceDepth: number
  lastWord: string
}

function readQuotedString(stream: StringStream, quote: string): string {
  let escaped = false
  while (!stream.eol()) {
    const ch = stream.next()
    if (escaped) {
      escaped = false
      continue
    }
    if (ch === '\\') {
      escaped = true
      continue
    }
    if (ch === quote) break
  }
  return 'string'
}

export const rulesBlockLanguage = StreamLanguage.define<RulesBlockState>({
  name: 'godoxy-rules-block',
  startState(): RulesBlockState {
    return { braceDepth: 0, lastWord: '' }
  },
  token(stream: StringStream, state: RulesBlockState): string | null {
    if (stream.eatSpace()) return null

    if (stream.peek() === '#') {
      stream.skipToEnd()
      return 'comment'
    }

    const ch = stream.peek()
    if (ch === '"' || ch === "'" || ch === '`') {
      stream.next()
      return readQuotedString(stream, ch)
    }

    if (ch === '{') {
      stream.next()
      state.braceDepth += 1
      state.lastWord = ''
      return 'brace'
    }
    if (ch === '}') {
      stream.next()
      state.braceDepth = Math.max(0, state.braceDepth - 1)
      state.lastWord = ''
      return 'brace'
    }

    if (stream.match(/^(\|\||&&|[!&|()])/)) {
      return 'operator'
    }

    if (ch === '$') {
      stream.next()
      const ident = stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/)
      if (ident && Array.isArray(ident)) {
        const name = ident[0] ?? ''
        if (DYNAMIC_VARIABLE_SET.has(name) || STATIC_VARIABLE_SET.has(name)) {
          return 'variableName.special'
        }
      }
      return 'variableName'
    }

    if (stream.match(/^\d+(?:\.\d+)?\b/)) {
      return 'number'
    }

    const wordMatch = stream.match(/^[a-zA-Z_][a-zA-Z0-9_-]*/)
    if (wordMatch && Array.isArray(wordMatch)) {
      const word = wordMatch[0] ?? ''
      const prev = state.lastWord
      state.lastWord = word

      if (CONTROL_SET.has(word)) return 'controlKeyword'
      if (PATTERN_SET.has(word)) return 'typeName'
      if (HTTP_METHOD_SET.has(word)) return 'atom'
      if (PROTOCOL_SET.has(word)) return 'atom'
      if (LOG_LEVEL_SET.has(word) && prev === 'log') return 'atom'
      if (MUTATION_TARGET_SET.has(word) && (prev === 'set' || prev === 'add' || prev === 'remove')) {
        return 'propertyName'
      }
      if (state.braceDepth > 0 && ACTION_SET.has(word)) return 'keyword'
      if (CONDITION_SET.has(word)) return 'keyword'
      if (ACTION_SET.has(word)) return 'keyword'
      return 'variableName'
    }

    stream.next()
    return null
  },
})

const cachedCompletions = getCheatsheetCompletions()

const logLevelCompletions: Completion[] = LOG_LEVELS.map((label) => ({
  label,
  type: 'constant',
  detail: 'log level',
}))

const mutationTargetCompletions: Completion[] = MUTATION_TARGETS.map((label) => ({
  label,
  type: 'property',
  detail: 'target',
}))

const httpMethodCompletions: Completion[] = HTTP_METHODS.map((label) => ({
  label,
  type: 'constant',
  detail: 'HTTP method',
}))

const protocolCompletions: Completion[] = PROTOCOLS.map((label) => ({
  label,
  type: 'constant',
  detail: 'protocol',
}))

export function rulesBlockCompletionSource(context: CompletionContext): CompletionResult | null {
  const varWord = context.matchBefore(/\$[a-zA-Z0-9_]*/)
  if (varWord) {
    return {
      from: varWord.from,
      options: cachedCompletions.variables,
      validFor: /^\$[a-zA-Z0-9_]*$/,
    }
  }

  const line = context.state.doc.lineAt(context.pos)
  const linePrefix = context.state.sliceDoc(line.from, context.pos)
  const word = context.matchBefore(/[a-zA-Z_][a-zA-Z0-9_-]*/)
  const from = word ? word.from : context.pos

  if (/\b(?:log|notify)\s+[a-zA-Z_-]*$/.test(linePrefix)) {
    return {
      from,
      options: logLevelCompletions,
      validFor: /^[a-zA-Z_-]*$/,
    }
  }

  if (/\b(?:set|add|remove)\s+[a-zA-Z_-]*$/.test(linePrefix)) {
    return {
      from,
      options: mutationTargetCompletions,
      validFor: /^[a-zA-Z_-]*$/,
    }
  }

  if (/\bmethod\s+[a-zA-Z_-]*$/.test(linePrefix)) {
    return {
      from,
      options: httpMethodCompletions,
      validFor: /^[a-zA-Z_-]*$/,
    }
  }

  if (/\bproto\s+[a-zA-Z0-9_-]*$/.test(linePrefix)) {
    return {
      from,
      options: protocolCompletions,
      validFor: /^[a-zA-Z0-9_-]*$/,
    }
  }

  if (!word && !context.explicit) {
    return null
  }

  return {
    from,
    options: cachedCompletions.commands,
    validFor: /^[a-zA-Z_][a-zA-Z0-9_-]*$/,
  }
}

export function rulesBlockExtensions(): Extension[] {
  return [
    rulesBlockLanguage,
    autocompletion({
      override: [rulesBlockCompletionSource],
    }),
  ]
}
