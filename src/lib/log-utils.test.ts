import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_XTERM_FOREGROUND,
  extractDockerTimestamp,
  extractLeadingTimestamp,
  formatLineForTerminal,
  parseJournalctlTimestamp,
  resolveForegroundColor,
  resolveForegroundColorAsync,
} from './log-utils'

describe('log-utils', () => {
  test('resolves --xterm-foreground synchronously and after two rAF ticks', async () => {
    const fakeDoc = { documentElement: {} as HTMLElement }
    const fakeStyle = () =>
      ({
        getPropertyValue: (prop: string) => (prop === '--xterm-foreground' ? ' #112233 ' : ''),
      }) as CSSStyleDeclaration

    expect(resolveForegroundColor(fakeDoc, fakeStyle)).toBe('#112233')
    expect(resolveForegroundColor(undefined, undefined)).toBe(DEFAULT_XTERM_FOREGROUND)

    let ticks = 0
    const fakeRaf = (cb: FrameRequestCallback) => {
      ticks += 1
      cb(ticks * 16)
      return ticks
    }
    const asyncColor = await resolveForegroundColorAsync(fakeDoc, fakeStyle, fakeRaf)
    expect(ticks).toBe(2)
    expect(asyncColor).toBe('#112233')
  })

  test('extracts Docker ISO and journalctl timestamps including with leading ANSI codes', () => {
    const docker = extractDockerTimestamp('2026-12-05T19:01:53.123456Z INFO server started')
    expect(docker).toEqual({
      prefixAnsi: '',
      timestamp: '2026-12-05T19:01:53.123456Z',
      rest: 'INFO server started',
    })

    const ansiDocker = extractLeadingTimestamp('\x1b[32m2026-12-05T19:01:53Z ok')
    expect(ansiDocker).toEqual({
      prefixAnsi: '\x1b[32m',
      timestamp: '2026-12-05T19:01:53Z',
      rest: 'ok',
    })

    const jctl = parseJournalctlTimestamp('Dec  5 19:01:53 pve systemd[1]: Started foo')
    expect(jctl).toEqual({
      prefixAnsi: '',
      timestamp: 'Dec  5 19:01:53',
      rest: 'pve systemd[1]: Started foo',
    })
  })

  test('formatLineForTerminal dims leading timestamps and strips CR/CRLF', () => {
    expect(formatLineForTerminal('2026-12-05T19:01:53Z hello\r\n')).toBe(
      '\x1b[2m2026-12-05T19:01:53Z\x1b[22m hello'
    )
    expect(formatLineForTerminal('plain line\r\n')).toBe('plain line')
  })

  test('formatLineForTerminal parses structured JSON logs and preserves ANSI lines', () => {
    const jsonLine =
      '2026-12-05T19:01:53Z {"level":"error","msg":"upstream failed","status":502}'
    const formatted = formatLineForTerminal(jsonLine)
    expect(formatted).toContain('\x1b[2m2026-12-05T19:01:53Z\x1b[22m')
    expect(formatted).toContain('[ERROR]')
    expect(formatted).toContain('msg')
    expect(formatted).toContain('"upstream failed"')
    expect(formatted).toContain('502')

    const levelLine = formatLineForTerminal('[WARN] slow query')
    expect(levelLine).toContain('\x1b[33m[WARN]\x1b[0m')

    const ansiLine = '\x1b[36m[INFO]\x1b[0m already colored {"k":"v"}'
    expect(formatLineForTerminal(ansiLine)).toBe(ansiLine)
  })
})
