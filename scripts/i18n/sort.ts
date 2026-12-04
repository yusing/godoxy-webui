/*
 * "i18n:sort" - sorts keys.json and locale files by name.
 * Nothing is sorted unless at least one of --keys, --example or --ini is given.
 */

import { basename } from 'node:path'
import { sortIniDocument } from '../../src/components/i18n/i18n-engine/document'
import {
  formatIssue,
  hasErrors,
  parseKeysFile,
  sortKeysGroups,
} from '../../src/components/i18n/i18n-engine/validate'
import type { Targets } from './args'
import {
  examplePath,
  keysPath,
  readDocumentFile,
  readKeysFile,
  serializeKeys,
  targetLocaleFiles,
  writeDocument,
  writeText,
} from './io'
import type { Reporter } from './output'

export function runSort(targets: Targets, files: string[], reporter: Reporter): boolean {
  if (!targets.keys && !targets.example && !targets.ini) {
    reporter.info('no target selected, nothing to sort (use --keys, --example or --ini)')
    return true
  }

  let ok = true

  if (targets.keys) {
    const parsed = parseKeysFile(readKeysFile())
    if (hasErrors(parsed.issues)) {
      for (const issue of parsed.issues) {
        reporter.error(formatIssue(issue))
      }
      ok = false
    } else {
      const changed = writeText(keysPath(), serializeKeys(sortKeysGroups(parsed.groups)))
      reporter.info(changed ? 'keys.json: sorted' : 'keys.json: already sorted')
    }
  }

  if (targets.example) {
    const { document } = readDocumentFile(examplePath())
    if (document.errors.length > 0) {
      for (const issue of document.errors) {
        reporter.error(`${basename(examplePath())}:${issue.line}: ${issue.message}`)
      }
      ok = false
    } else {
      const changed = writeDocument(examplePath(), sortIniDocument(document))
      reporter.info(
        changed
          ? `${basename(examplePath())}: sorted`
          : `${basename(examplePath())}: already sorted`
      )
    }
  }

  if (targets.ini) {
    let paths: string[] = []
    try {
      paths = targetLocaleFiles(files)
    } catch (failure) {
      reporter.error((failure as Error).message)
      return false
    }
    for (const path of paths) {
      const { document } = readDocumentFile(path)
      if (document.errors.length > 0) {
        for (const issue of document.errors) {
          reporter.error(`${basename(path)}:${issue.line}: ${issue.message}`)
        }
        ok = false
        continue
      }
      const changed = writeDocument(path, sortIniDocument(document))
      reporter.info(changed ? `${basename(path)}: sorted` : `${basename(path)}: already sorted`)
    }
  }

  return ok
}
