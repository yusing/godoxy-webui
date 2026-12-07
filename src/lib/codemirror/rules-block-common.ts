import type { Completion } from '@codemirror/autocomplete'
import cheatsheetJson from '@/generated/rules-cheatsheet.json'

export interface RulesCheatsheetArg {
  name: string
  description: string
}

export interface RulesCheatsheetEntry {
  id: string
  name: string
  kind: string
  summary: string
  description?: string[]
  syntax?: string
  examples?: string[]
  args?: RulesCheatsheetArg[]
  aliases?: string[]
  phase?: string
  terminates?: boolean
  tags?: string[]
}

export interface RulesCheatsheetSection {
  id: string
  title: string
  description?: string
  entries: RulesCheatsheetEntry[]
}

export interface RulesCheatsheet {
  sections: RulesCheatsheetSection[]
}

export const RULES_CHEATSHEET = cheatsheetJson as RulesCheatsheet

export const CONDITION_KEYWORDS = [
  'header',
  'query',
  'cookie',
  'form',
  'postform',
  'post_form',
  'proto',
  'method',
  'host',
  'path',
  'remote',
  'route',
  'basic_auth',
  'status',
  'resp_header',
] as const

export const ACTION_KEYWORDS = [
  'upstream',
  'pass',
  'bypass',
  'require_auth',
  'middleware',
  'rewrite',
  'serve',
  'serve_file',
  'handle',
  'proxy',
  'route',
  'redirect',
  'error',
  'require_basic_auth',
  'set',
  'add',
  'remove',
  'log',
  'notify',
] as const

export const CONTROL_KEYWORDS = ['default', 'elif', 'else'] as const
export const PATTERN_KEYWORDS = ['glob', 'regex'] as const

export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'CONNECT',
  'TRACE',
] as const

export const PROTOCOLS = ['http', 'https', 'h1', 'h2', 'h2c', 'h3'] as const
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'fatal'] as const
export const MUTATION_ACTIONS = ['set', 'add', 'remove'] as const
export const MUTATION_TARGETS = [
  'header',
  'resp_header',
  'query',
  'cookie',
  'body',
  'resp_body',
  'status',
] as const

export const STATIC_VARIABLES = [
  'req_method',
  'req_scheme',
  'req_host',
  'req_port',
  'req_addr',
  'req_path',
  'req_query',
  'req_url',
  'req_uri',
  'req_content_type',
  'req_content_length',
  'remote_host',
  'remote_port',
  'remote_addr',
  'status_code',
  'resp_content_type',
  'resp_content_length',
  'upstream_name',
  'upstream_scheme',
  'upstream_host',
  'upstream_port',
  'upstream_addr',
  'upstream_url',
] as const

export const DYNAMIC_VARIABLE_FUNCTIONS = [
  'header',
  'resp_header',
  'cookie',
  'arg',
  'form',
  'postform',
  'redacted',
  'url_host',
  'url_path',
  'url_request_uri',
  'url_scheme',
] as const

export const CONDITION_SET = new Set<string>(CONDITION_KEYWORDS)
export const ACTION_SET = new Set<string>(ACTION_KEYWORDS)
export const CONTROL_SET = new Set<string>(CONTROL_KEYWORDS)
export const PATTERN_SET = new Set<string>(PATTERN_KEYWORDS)
export const HTTP_METHOD_SET = new Set<string>(HTTP_METHODS)
export const PROTOCOL_SET = new Set<string>(PROTOCOLS)
export const LOG_LEVEL_SET = new Set<string>(LOG_LEVELS)
export const MUTATION_ACTION_SET = new Set<string>(MUTATION_ACTIONS)
export const MUTATION_TARGET_SET = new Set<string>(MUTATION_TARGETS)
export const STATIC_VARIABLE_SET = new Set<string>(STATIC_VARIABLES)
export const DYNAMIC_VARIABLE_SET = new Set<string>(DYNAMIC_VARIABLE_FUNCTIONS)

function completionTypeForKind(kind: string): Completion['type'] {
  switch (kind) {
    case 'variable':
      return 'variable'
    case 'matcher':
      return 'keyword'
    case 'command':
      return 'function'
    case 'field':
      return 'property'
    case 'pattern':
      return 'type'
    default:
      return 'keyword'
  }
}

export function getCheatsheetCompletions(): {
  variables: Completion[]
  commands: Completion[]
} {
  const variables: Completion[] = []
  const commands: Completion[] = []
  const seenVar = new Set<string>()
  const seenCmd = new Set<string>()

  for (const section of RULES_CHEATSHEET.sections) {
    for (const entry of section.entries) {
      const completion: Completion = {
        label: entry.name,
        type: completionTypeForKind(entry.kind),
        detail: entry.syntax ?? entry.kind,
        info: entry.summary,
      }
      if (entry.kind === 'variable' || entry.name.startsWith('$')) {
        if (!seenVar.has(entry.name)) {
          seenVar.add(entry.name)
          variables.push(completion)
        }
      } else {
        if (!seenCmd.has(entry.name)) {
          seenCmd.add(entry.name)
          commands.push(completion)
        }
        for (const alias of entry.aliases ?? []) {
          if (!seenCmd.has(alias)) {
            seenCmd.add(alias)
            commands.push({
              ...completion,
              label: alias,
              detail: `alias of ${entry.name}`,
            })
          }
        }
      }
    }
  }

  return { variables, commands }
}
