import { CompletionContext } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'
import { describe, expect, test } from 'bun:test'
import {
  ACTION_KEYWORDS,
  CONDITION_KEYWORDS,
  DYNAMIC_VARIABLE_FUNCTIONS,
  STATIC_VARIABLES,
  getCheatsheetCompletions,
} from './rules-block-common'
import { rulesBlockCompletionSource, rulesBlockExtensions } from './rules-block'
import { rulesBlockTextMateGrammar } from './rules-block-shiki'
import { yamlRulesCompletionSource } from './yaml-rules'

describe('codemirror rules-block', () => {
  test('populates command and variable completions dynamically from rules-cheatsheet.json', () => {
    const { variables, commands } = getCheatsheetCompletions()
    expect(variables.length).toBeGreaterThan(10)
    expect(commands.length).toBeGreaterThan(20)
    expect(CONDITION_KEYWORDS).toContain('header')
    expect(ACTION_KEYWORDS).toContain('rewrite')
    expect(STATIC_VARIABLES).toContain('req_path')
    expect(DYNAMIC_VARIABLE_FUNCTIONS).toContain('redacted')
    expect(DYNAMIC_VARIABLE_FUNCTIONS).toContain('url_request_uri')
    expect(DYNAMIC_VARIABLE_FUNCTIONS).toContain('url_path')
    expect(DYNAMIC_VARIABLE_FUNCTIONS).toContain('url_host')
    expect(DYNAMIC_VARIABLE_FUNCTIONS).toContain('url_scheme')
  })

  test('provides variable completions on $ prefix and keyword completions on identifiers', () => {
    const stateVar = EditorState.create({
      doc: 'path glob("/api/*") { set header X-Path $req',
      extensions: rulesBlockExtensions(),
    })
    const ctxVar = new CompletionContext(stateVar, stateVar.doc.length, true)
    const resVar = rulesBlockCompletionSource(ctxVar)
    expect(resVar).not.toBeNull()
    expect(resVar?.options.some((o) => o.label === '$req_path')).toBe(true)

    const stateCmd = EditorState.create({
      doc: 'rewr',
      extensions: rulesBlockExtensions(),
    })
    const ctxCmd = new CompletionContext(stateCmd, stateCmd.doc.length, true)
    const resCmd = rulesBlockCompletionSource(ctxCmd)
    expect(resCmd).not.toBeNull()
    expect(resCmd?.options.some((o) => o.label === 'rewrite')).toBe(true)
  })

  test('yamlRulesCompletionSource triggers on on:/do: lines only', () => {
    const doc = '- name: test\n  on: path /api\n  do: rewr'
    const state = EditorState.create({ doc })
    const onDo = yamlRulesCompletionSource(new CompletionContext(state, doc.length, true))
    expect(onDo).not.toBeNull()
    expect(onDo?.options.some((o) => o.label === 'rewrite')).toBe(true)

    const onName = yamlRulesCompletionSource(new CompletionContext(state, 10, true))
    expect(onName).toBeNull()
  })

  test('exports valid TextMate grammar for shiki/core', () => {
    expect(rulesBlockTextMateGrammar.name).toBe('godoxy-rules')
    expect(rulesBlockTextMateGrammar.scopeName).toBe('source.godoxy-rules')
    expect(rulesBlockTextMateGrammar.patterns?.length).toBeGreaterThan(5)
  })
})
