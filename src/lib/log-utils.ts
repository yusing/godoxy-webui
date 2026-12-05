export const DEFAULT_XTERM_FOREGROUND = '#e2e8f0'
export const XTERM_FOREGROUND_VAR = '--xterm-foreground'

const ANSI_DIM_START = '\x1b[2m'
const ANSI_DIM_END = '\x1b[22m'

// Matches leading ANSI SGR escape sequences
// eslint-disable-next-line no-control-regex
const LEADING_ANSI_RE = /^((?:\x1b\[[0-9;]*m)+)/

// Docker ISO-8601 timestamp: 2026-12-05T19:01:53.123456789Z or with timezone offset
const DOCKER_TS_RE =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))(\s+|$)/

// Journalctl / syslog timestamps:
// - "Dec 05 19:01:53" or "Dec  5 19:01:53"
// - "2026-12-05 19:01:53" / "2026-12-05T19:01:53+0000"
const JOURNALCTL_SYSLOG_RE =
  /^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})(\s+|$)/
const JOURNALCTL_ISO_SPACE_RE =
  /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)(\s+|$)/

export interface ExtractedTimestamp {
  prefixAnsi: string
  timestamp: string
  rest: string
}

export function resolveForegroundColor(
  doc: Pick<Document, 'documentElement'> | undefined = typeof document !== 'undefined'
    ? document
    : undefined,
  getStyle: ((el: Element) => CSSStyleDeclaration) | undefined = typeof getComputedStyle === 'function'
    ? getComputedStyle
    : undefined
): string {
  if (!doc?.documentElement || !getStyle) {
    return DEFAULT_XTERM_FOREGROUND
  }
  try {
    const value = getStyle(doc.documentElement).getPropertyValue(XTERM_FOREGROUND_VAR).trim()
    return value || DEFAULT_XTERM_FOREGROUND
  } catch {
    return DEFAULT_XTERM_FOREGROUND
  }
}

export function resolveForegroundColorAsync(
  doc?: Pick<Document, 'documentElement'>,
  getStyle?: (el: Element) => CSSStyleDeclaration,
  raf: ((cb: FrameRequestCallback) => number) | undefined = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : undefined
): Promise<string> {
  if (!raf) {
    return Promise.resolve(resolveForegroundColor(doc, getStyle))
  }
  return new Promise((resolve) => {
    raf(() => {
      raf(() => {
        resolve(resolveForegroundColor(doc, getStyle))
      })
    })
  })
}

function splitLeadingAnsi(line: string): { prefixAnsi: string; body: string } {
  const match = LEADING_ANSI_RE.exec(line)
  if (!match) return { prefixAnsi: '', body: line }
  return { prefixAnsi: match[1]!, body: line.slice(match[1]!.length) }
}

export function extractDockerTimestamp(line: string): ExtractedTimestamp | null {
  const { prefixAnsi, body } = splitLeadingAnsi(line)
  const match = DOCKER_TS_RE.exec(body)
  if (!match) return null
  return {
    prefixAnsi,
    timestamp: match[1]!,
    rest: body.slice(match[0].length),
  }
}

export function parseJournalctlTimestamp(line: string): ExtractedTimestamp | null {
  const { prefixAnsi, body } = splitLeadingAnsi(line)
  const syslogMatch = JOURNALCTL_SYSLOG_RE.exec(body)
  if (syslogMatch) {
    return {
      prefixAnsi,
      timestamp: syslogMatch[1]!,
      rest: body.slice(syslogMatch[0].length),
    }
  }
  const isoMatch = JOURNALCTL_ISO_SPACE_RE.exec(body)
  if (isoMatch) {
    return {
      prefixAnsi,
      timestamp: isoMatch[1]!,
      rest: body.slice(isoMatch[0].length),
    }
  }
  return null
}

export function extractLeadingTimestamp(line: string): ExtractedTimestamp | null {
  return extractDockerTimestamp(line) ?? parseJournalctlTimestamp(line)
}

export function formatLineForTerminal(line: string): string {
  const normalized = line.replaceAll(/\r\n|\r/g, '')
  const extracted = extractLeadingTimestamp(normalized)
  if (!extracted) {
    return normalized
  }
  const dimmedTs = `${ANSI_DIM_START}${extracted.timestamp}${ANSI_DIM_END}`
  if (!extracted.rest) {
    return `${dimmedTs}${extracted.prefixAnsi}`
  }
  return `${dimmedTs} ${extracted.prefixAnsi}${extracted.rest}`
}
