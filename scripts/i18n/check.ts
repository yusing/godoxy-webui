/*
 * "i18n:check" - read only validation of keys.json, the example locale and the translated locales.
 * Checks run serially and each one can be requested on its own.
 */

import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import { readLocaleFile } from '../../src/components/i18n/i18n-engine/validate'
import type { Issue, KeysGroup, ParsedLocale } from '../../src/components/i18n/i18n-engine/validate'
import {
  checkDuplicateIds,
  checkExampleKeySet,
  checkKeysOrder,
  checkLocaleKeySet,
  checkLocaleOrder,
  error,
  expectedKeys,
  formatIssue,
  hasErrors,
  parseKeysFile,
} from '../../src/components/i18n/i18n-engine/validate'
import type { Targets } from './args'
import { examplePath, readDocumentFile, readKeysFile, targetLocaleFiles } from './io'
import type { Reporter } from './output'

export type CheckResult = {
  ok: boolean
  groups: KeysGroup[]
  example: ParsedLocale | null
  locales: ParsedLocale[]
}

function emit(reporter: Reporter, issues: Issue[]): void {
  for (const item of issues) {
    if (item.severity === 'error') {
      reporter.error(formatIssue(item))
    } else {
      reporter.warn(formatIssue(item))
    }
  }
}

function readExample(): ParsedLocale | null {
  const path = examplePath()
  if (!existsSync(path)) {
    return null
  }
  const file = readDocumentFile(path)
  return readLocaleFile({ fileName: basename(path), text: file.text })
}

export function runCheck(targets: Targets, files: string[], reporter: Reporter): CheckResult {
  const result: CheckResult = { ok: true, groups: [], example: null, locales: [] }
  const issues: Issue[] = []

  const parsedKeys = parseKeysFile(readKeysFile())
  result.groups = parsedKeys.groups
  const expected = expectedKeys(parsedKeys.groups)
  const keyIssues = [...parsedKeys.issues, ...checkKeysOrder(parsedKeys.groups)]
  const keysValid = !hasErrors(parsedKeys.issues)

  if (targets.keys) {
    issues.push(...keyIssues)
    emit(reporter, keyIssues)
    const total = parsedKeys.groups.reduce((sum, entry) => sum + entry.keys.length, 0)
    reporter.info(`keys.json: ${parsedKeys.groups.length} groups, ${total} keys`)
  }

  const example = readExample()
  result.example = example

  if (targets.example) {
    if (!example) {
      const issue = error(
        'example.missing',
        `${basename(examplePath())}: required fallback locale file is missing`
      )
      issues.push(issue)
      emit(reporter, [issue])
    } else if (!keysValid) {
      const issue = error(
        'example.keys',
        'keys.json is invalid, cannot validate the example locale'
      )
      issues.push(issue)
      emit(reporter, [issue])
    } else {
      const exampleIssues = [
        ...example.issues,
        ...checkExampleKeySet(example, expected),
        ...checkLocaleOrder(example),
      ]
      issues.push(...exampleIssues)
      emit(reporter, exampleIssues)
      reporter.info(
        `${example.fileName}: meta ${example.meta?.id ?? 'invalid'}, ${example.entries.size} keys`
      )
    }
  }

  if (targets.ini) {
    if (!keysValid) {
      const issue = error('ini.keys', 'keys.json is invalid, cannot validate translated locales')
      issues.push(issue)
      emit(reporter, [issue])
    } else {
      let paths: string[] = []
      let fileError = false
      try {
        paths = targetLocaleFiles(files)
      } catch (failure) {
        const issue = error('ini.file', (failure as Error).message)
        issues.push(issue)
        emit(reporter, [issue])
        fileError = true
      }

      const locales: ParsedLocale[] = []
      for (const path of paths) {
        const file = readDocumentFile(path)
        const parsed = readLocaleFile({ fileName: basename(path), text: file.text })
        locales.push(parsed)
        result.locales.push(parsed)
        const localeIssues = [
          ...parsed.issues,
          ...checkLocaleKeySet(parsed, expected, example?.meta?.id ?? null),
          ...checkLocaleOrder(parsed),
        ]
        issues.push(...localeIssues)
        emit(reporter, localeIssues)
      }

      const duplicateIssues = checkDuplicateIds(locales)
      issues.push(...duplicateIssues)
      emit(reporter, duplicateIssues)

      if (paths.length === 0 && files.length > 0) {
        if (!fileError) {
          reporter.warn('no locale file matched --file')
        }
      } else {
        reporter.info(`locales: ${paths.length} translated file(s)`)
      }
    }
  }

  result.ok = !hasErrors(issues)
  reporter.setData('issues', {
    error: issues.filter(item => item.severity === 'error').length,
    warn: issues.filter(item => item.severity === 'warn').length,
  })
  return result
}
