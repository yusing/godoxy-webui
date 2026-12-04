/*
 * "i18n:full" - check, sync and sort in one run, used before a release.
 */

import type { Reporter } from './output'
import { runCheck } from './check'
import { runSort } from './sort'
import { runSync } from './sync'

export function runFull(files: string[], reporter: Reporter): boolean {
  reporter.info('i18n:check')
  const checked = runCheck({ keys: true, example: true, ini: true }, files, reporter)
  if (!checked.ok) {
    reporter.error('i18n:check failed, i18n:full aborted')
    return false
  }

  reporter.info('i18n:sync')
  if (!runSync(files, reporter)) {
    reporter.error('i18n:sync failed, i18n:full aborted')
    return false
  }

  reporter.info('i18n:sort')
  return runSort({ keys: true, example: true, ini: true }, files, reporter)
}
