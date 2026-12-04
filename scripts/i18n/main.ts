/*
 * Entry point of the i18n tooling.
 *
 *   bun scripts/i18n/main.ts <check|sync|sort|full> [options]
 */

import { parseArgs, resolveTargets } from './args'
import { runCheck } from './check'
import { runFull } from './full'
import { createReporter } from './output'
import { runSort } from './sort'
import { runSync } from './sync'

const HELP = `Usage: bun scripts/i18n/main.ts <command> [options]

Commands:
  check   Validate keys.json, the example locale and the translated locales. Never writes files.
  sync    Fill missing keys in translated locales from the example locale, then sort them.
  sort    Sort keys.json and/or locale files by name.
  full    Run check, sync and sort in one go.

Options:
  --keys      target keys.json
  --example   target lang-region.example.ini
  --ini       target the translated locale files
  --file <name...>  restrict --ini handling to the given locale files
  --JSON      print a single compressed JSON object instead of text lines
  --help      show this message

check defaults to --keys --example --ini when no target flag is given.
sort does nothing unless at least one target flag is given.`

function main(argv: string[]): number {
  const options = parseArgs(argv)
  if (options.help) {
    console.log(HELP)
    return 0
  }
  if (options.command === null) {
    console.log(HELP)
    return 1
  }

  const reporter = createReporter(options.command, options.json)
  let ok = false
  switch (options.command) {
    case 'check': {
      ok = runCheck(resolveTargets(options, 'all'), options.files, reporter).ok
      break
    }
    case 'sort': {
      ok = runSort(resolveTargets(options, 'none'), options.files, reporter)
      break
    }
    case 'sync': {
      ok = runSync(options.files, reporter)
      break
    }
    case 'full': {
      ok = runFull(options.files, reporter)
      break
    }
  }
  return reporter.flush(ok)
}

try {
  process.exit(main(process.argv.slice(2)))
} catch (failure) {
  const message = failure instanceof Error ? failure.message : String(failure)
  console.error(`[error][i18n]${message}`)
  process.exit(1)
}
