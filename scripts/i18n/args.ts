/*
 * Command line parsing for the i18n tooling.
 */

export const COMMANDS = ['check', 'sync', 'sort', 'full'] as const
export type Command = (typeof COMMANDS)[number]

export type Options = {
  command: Command | null
  json: boolean
  keys: boolean
  example: boolean
  ini: boolean
  files: string[]
  help: boolean
}

export function isCommand(value: string): value is Command {
  return (COMMANDS as readonly string[]).includes(value)
}

export function parseArgs(argv: string[]): Options {
  const options: Options = {
    command: null,
    json: false,
    keys: false,
    example: false,
    ini: false,
    files: [],
    help: false,
  }

  let collectingFiles = false
  for (const arg of argv) {
    if (arg === '--JSON' || arg === '--json') {
      options.json = true
      collectingFiles = false
      continue
    }
    if (arg === '--keys') {
      options.keys = true
      collectingFiles = false
      continue
    }
    if (arg === '--example') {
      options.example = true
      collectingFiles = false
      continue
    }
    if (arg === '--ini') {
      options.ini = true
      collectingFiles = false
      continue
    }
    if (arg === '--file') {
      collectingFiles = true
      continue
    }
    if (arg === '--help' || arg === '-h') {
      options.help = true
      collectingFiles = false
      continue
    }
    if (arg.startsWith('--')) {
      throw new Error(`unknown option "${arg}"`)
    }
    if (collectingFiles) {
      options.files.push(arg)
      continue
    }
    if (options.command === null && isCommand(arg)) {
      options.command = arg
      continue
    }
    throw new Error(`unexpected argument "${arg}"`)
  }

  return options
}

export type Targets = { keys: boolean; example: boolean; ini: boolean }

/** Missing flags mean "all targets" for check, and "no target" for sort. */
export function resolveTargets(options: Options, fallback: 'all' | 'none'): Targets {
  const explicit = options.keys || options.example || options.ini
  if (!explicit) {
    return fallback === 'all'
      ? { keys: true, example: true, ini: true }
      : { keys: false, example: false, ini: false }
  }
  return { keys: options.keys, example: options.example, ini: options.ini }
}
