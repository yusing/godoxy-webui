/*
 * "i18n:sync" - fills missing keys in translated locales from the example locale.
 * It only runs when "i18n:check --keys --example" passes, then sorts the touched files.
 */

import { basename } from 'node:path'
import { addEntry, documentEntries } from '../../src/components/i18n/i18n-engine/document'
import type { IniDocument } from '../../src/components/i18n/i18n-engine/document'
import { expectedKeys, readLocaleFile } from '../../src/components/i18n/i18n-engine/validate'
import { createSilentReporter } from './output'
import type { Reporter } from './output'
import { runCheck } from './check'
import { examplePath, readDocumentFile, targetLocaleFiles, writeDocument } from './io'
import { runSort } from './sort'

export function runSync(files: string[], reporter: Reporter): boolean {
  const gate = createSilentReporter('check')
  const checked = runCheck({ keys: true, example: true, ini: false }, [], gate)
  if (!checked.ok) {
    for (const message of gate.report.error) {
      reporter.error(message)
    }
    reporter.error('i18n:check --keys --example failed, i18n:sync aborted')
    return false
  }
  reporter.info(`i18n:check --keys --example passed (${gate.report.warn.length} warning(s))`)

  if (!checked.example) {
    reporter.error('the example locale is required to sync translations')
    return false
  }

  const expected = expectedKeys(checked.groups)
  const exampleRaw = documentEntries(readDocumentFile(examplePath()).document)
  const missingRaw = expected.filter(key => !exampleRaw.has(key))
  if (missingRaw.length > 0) {
    for (const key of missingRaw) {
      reporter.warn(`${basename(examplePath())} has no value for "${key}"`)
    }
  }

  let paths: string[] = []
  try {
    paths = targetLocaleFiles(files)
  } catch (failure) {
    reporter.error((failure as Error).message)
    return false
  }

  let ok = true
  for (const path of paths) {
    const { text: documentText, document } = readDocumentFile(path)
    if (document.errors.length > 0) {
      for (const issue of document.errors) {
        reporter.error(`${basename(path)}:${issue.line}: ${issue.message}`)
      }
      ok = false
      continue
    }

    const meta = readLocaleFile({ fileName: basename(path), text: documentText }).meta
    if (meta && meta.id === checked.example.meta?.id) {
      reporter.info(`${basename(path)}: alias of the example locale, skipped`)
      continue
    }

    const present = new Set(documentEntries(document).keys())
    const missing = expected.filter(key => !present.has(key))
    if (missing.length === 0) {
      reporter.info(`${basename(path)}: no missing key`)
      continue
    }

    let merged: IniDocument = document
    for (const key of missing) {
      const index = key.indexOf('.')
      const section = key.slice(0, index)
      const name = key.slice(index + 1)
      merged = addEntry(merged, section, name, exampleRaw.get(key) ?? '')
    }
    writeDocument(path, merged)
    reporter.info(`${basename(path)}: added ${missing.length} key(s)`)
  }

  if (!ok) {
    return false
  }

  reporter.info('running i18n:sort --ini')
  return runSort({ keys: false, example: false, ini: true }, files, reporter)
}
