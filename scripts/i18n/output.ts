/*
 * Output formatting shared by every i18n command.
 * Text mode prints "[level][i18n:<command>]message"; JSON mode prints one compressed object.
 */

import type { Command } from './args'

export type Level = 'info' | 'warn' | 'error'

export type Report = {
  command: Command
  ok: boolean
  info: string[]
  warn: string[]
  error: string[]
  data: Record<string, unknown>
}

export type Reporter = {
  report: Report
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
  setData: (key: string, value: unknown) => void
  flush: (ok: boolean) => number
}

/** Reporter that only collects messages, used when one command gates another. */
export function createSilentReporter(command: Command): Reporter {
  const report: Report = { command, ok: true, info: [], warn: [], error: [], data: {} }
  return {
    report,
    info: message => {
      report.info.push(message)
    },
    warn: message => {
      report.warn.push(message)
    },
    error: message => {
      report.error.push(message)
    },
    setData: (key, value) => {
      report.data[key] = value
    },
    flush: ok => {
      report.ok = ok
      return ok ? 0 : 1
    },
  }
}

export function createReporter(command: Command, json: boolean): Reporter {
  const report: Report = { command, ok: true, info: [], warn: [], error: [], data: {} }

  const push = (level: Level, message: string): void => {
    report[level].push(message)
    if (!json) {
      console.log(`[${level}][i18n:${command}]${message}`)
    }
  }

  return {
    report,
    info: message => push('info', message),
    warn: message => push('warn', message),
    error: message => push('error', message),
    setData: (key, value) => {
      report.data[key] = value
    },
    flush: ok => {
      report.ok = ok
      if (json) {
        console.log(JSON.stringify(report))
      }
      return ok ? 0 : 1
    },
  }
}
