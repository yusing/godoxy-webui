export const DEFAULT_XTERM_FOREGROUND = '#e2e8f0'
export const XTERM_FOREGROUND_VAR = '--xterm-foreground'

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  dimEnd: '\x1b[22m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
} as const

// Matches leading ANSI SGR escape sequences
// eslint-disable-next-line no-control-regex
const LEADING_ANSI_RE = /^((?:\x1b\[[0-9;]*m)+)/
// eslint-disable-next-line no-control-regex
const ANY_ANSI_RE = /\x1b\[[0-9;]*m/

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

const LEVEL_KEYS = ['level', 'loglevel', 'severity']
const TIMESTAMP_KEYS = ['time', 'timestamp', 'ts', '@timestamp', 'datetime']
const PRIORITY_KEYS = [
  'sender',
  'component',
  'service',
  'msg',
  'message',
  'method',
  'proto',
  'uri',
  'path',
  'remote_addr',
  'local_addr',
  'request_id',
  'user_agent',
  'resp_status',
  'status',
  'resp_size',
  'elapsed_ms',
  'elapsed',
  'error',
  'err',
]

const LOG_LEVEL_PATTERNS: { regex: RegExp; color: string }[] = [
  { regex: /\[(FATAL|CRITICAL)\]/gi, color: ANSI.brightRed },
  { regex: /\[(ERROR|ERR|SEVERE)\]/gi, color: ANSI.red },
  { regex: /\[(WARN|WARNING)\]/gi, color: ANSI.yellow },
  { regex: /\[(INFO|INFORMATION)\]/gi, color: ANSI.green },
  { regex: /\[(DEBUG|DBG)\]/gi, color: ANSI.blue },
  { regex: /\[(TRACE|TRC)\]/gi, color: ANSI.dim },
  { regex: /\[(SUCCESS|OK|PASS)\]/gi, color: ANSI.brightGreen },
]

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

function extractFirstJsonObject(
  line: string,
  startIndex: number
): { prefix: string; jsonText: string; suffix: string } | null {
  let depth = 0
  let inString = false
  let escaping = false

  for (let i = startIndex; i < line.length; i += 1) {
    const ch = line[i]!
    if (escaping) {
      escaping = false
      continue
    }
    if (inString) {
      if (ch === '\\') escaping = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === '{') {
      depth += 1
    } else if (ch === '}') {
      depth -= 1
      if (depth === 0) {
        return {
          prefix: line.slice(0, startIndex),
          jsonText: line.slice(startIndex, i + 1),
          suffix: line.slice(i + 1),
        }
      }
      if (depth < 0) return null
    }
  }
  return null
}

function normalizeLevel(raw: string): string {
  const l = raw.trim().toLowerCase()
  if (l === 'warning') return 'WARN'
  if (l === 'information') return 'INFO'
  if (l === 'critical') return 'FATAL'
  if (l === 'err') return 'ERROR'
  if (l === 'dbg') return 'DEBUG'
  if (l === 'trc') return 'TRACE'
  return l.toUpperCase()
}

function colorForLevel(level: string): string {
  switch (level) {
    case 'FATAL':
    case 'CRITICAL':
      return ANSI.brightRed
    case 'ERROR':
    case 'ERR':
    case 'SEVERE':
      return ANSI.red
    case 'WARN':
    case 'WARNING':
      return ANSI.yellow
    case 'INFO':
    case 'INFORMATION':
      return ANSI.green
    case 'DEBUG':
    case 'DBG':
      return ANSI.blue
    case 'TRACE':
    case 'TRC':
      return ANSI.dim
    case 'SUCCESS':
    case 'OK':
    case 'PASS':
      return ANSI.brightGreen
    default:
      return ANSI.cyan
  }
}

function colorForKey(key: string): string {
  const palette = [
    ANSI.brightCyan,
    ANSI.brightYellow,
    ANSI.brightGreen,
    ANSI.brightBlue,
    ANSI.brightMagenta,
  ]
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  }
  return palette[hash % palette.length]!
}

function escapeKvString(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\r')
    .replaceAll('\t', '\\t')
    .replaceAll('"', '\\"')
}

function formatKvValue(value: unknown): string {
  if (value === null || value === undefined) return `${ANSI.dim}null${ANSI.reset}`
  if (typeof value === 'string') return `"${escapeKvString(value)}"`
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return `"${escapeKvString(JSON.stringify(value))}"`
  } catch {
    return `"${escapeKvString(String(value))}"`
  }
}

function formatKvPair(key: string, value: unknown): string {
  const keyColor = colorForKey(key)
  const sep = `${ANSI.dim}=${ANSI.reset}`
  if ((key === 'resp_status' || key === 'status') && typeof value === 'number') {
    const statusColor =
      value >= 500
        ? ANSI.red
        : value >= 400
          ? ANSI.brightRed
          : value >= 300
            ? ANSI.brightYellow
            : ANSI.green
    return `${keyColor}${key}${ANSI.reset}${sep}${statusColor}${value}${ANSI.reset}`
  }
  return `${keyColor}${key}${ANSI.reset}${sep}${formatKvValue(value)}`
}

function tryFormatJsonLogLine(line: string, hasExternalTimestamp: boolean): string | null {
  const firstBrace = line.indexOf('{')
  if (firstBrace === -1) return null

  const extracted = extractFirstJsonObject(line, firstBrace)
  if (!extracted) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(extracted.jsonText)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null

  const obj = parsed as Record<string, unknown>
  let levelKey: string | null = null
  let levelValue: string | null = null
  for (const k of LEVEL_KEYS) {
    const v = obj[k]
    if (typeof v === 'string' && v.trim()) {
      levelKey = k
      levelValue = v
      break
    }
  }

  let jsonTimestamp: string | null = null
  if (!hasExternalTimestamp) {
    for (const k of TIMESTAMP_KEYS) {
      const v = obj[k]
      if (typeof v === 'string' && v.trim() && Number.isFinite(Date.parse(v))) {
        jsonTimestamp = v.trim()
        break
      }
      if (typeof v === 'number' && Number.isFinite(v)) {
        const ms = v > 1e12 ? v : v * 1000
        if (ms > 0) {
          jsonTimestamp = new Date(ms).toISOString()
          break
        }
      }
    }
  }

  const excludeKeys = new Set<string>()
  if (levelKey) excludeKeys.add(levelKey)
  if (jsonTimestamp) {
    for (const k of TIMESTAMP_KEYS) excludeKeys.add(k)
  }

  const ordered = new Set<string>()
  for (const k of PRIORITY_KEYS) {
    if (Object.hasOwn(obj, k) && !excludeKeys.has(k)) ordered.add(k)
  }
  for (const k of Object.keys(obj)) {
    if (!excludeKeys.has(k)) ordered.add(k)
  }

  const parts: string[] = []
  for (const k of ordered) {
    if (obj[k] !== undefined) {
      parts.push(formatKvPair(k, obj[k]))
    }
  }
  if (parts.length === 0) return null

  const tsPrefix = jsonTimestamp ? `${ANSI.dim}${jsonTimestamp}${ANSI.dimEnd} ` : ''
  const renderedPrefix = extracted.prefix.trim()
    ? `${ANSI.dim}${extracted.prefix.trim()}${ANSI.reset} `
    : ''
  const renderedSuffix = extracted.suffix.trim()
    ? ` ${ANSI.dim}${extracted.suffix.trim()}${ANSI.reset}`
    : ''
  const levelBadge = levelValue
    ? (() => {
        const lvl = normalizeLevel(levelValue)
        return `${colorForLevel(lvl)}[${lvl}]${ANSI.reset} `
      })()
    : ''

  return `${tsPrefix}${renderedPrefix}${levelBadge}${parts.join(' ')}${renderedSuffix}`.trimEnd()
}

function colorizeLogBody(body: string): string {
  if (ANY_ANSI_RE.test(body)) {
    return body
  }

  const jsonFormatted = tryFormatJsonLogLine(body, false)
  if (jsonFormatted) {
    return jsonFormatted
  }

  let result = body
  for (const { regex, color } of LOG_LEVEL_PATTERNS) {
    result = result.replace(regex, `${color}$&${ANSI.reset}`)
  }

  // Common process blocks
  result = result.replace(
    /\b(systemd(?:\[\d+\])?|CRON\[\d+\]|pam_unix\([^)]+\)|sshd\[\d+\]|dockerd?\[\d+\])\b/g,
    `${ANSI.brightYellow}$&${ANSI.reset}`
  )
  // Error-like words
  result = result.replace(
    /\b(error|failed|timeout|timed out|denied|panic)\b/gi,
    `${ANSI.brightRed}$&${ANSI.reset}`
  )
  // Success-like words
  result = result.replace(
    /\b(started|opened|closed|running|finished|successfully|deactivated)\b/gi,
    `${ANSI.brightGreen}$&${ANSI.reset}`
  )
  return result
}

export function formatLineForTerminal(line: string): string {
  const normalized = line.replaceAll(/\r\n|\r/g, '')
  const extracted = extractLeadingTimestamp(normalized)
  if (!extracted) {
    return colorizeLogBody(normalized)
  }
  const dimmedTs = `${ANSI.dim}${extracted.timestamp}${ANSI.dimEnd}`
  if (!extracted.rest) {
    return `${dimmedTs}${extracted.prefixAnsi}`
  }
  if (extracted.prefixAnsi) {
    return `${dimmedTs} ${extracted.prefixAnsi}${extracted.rest}`
  }
  const jsonFormatted = tryFormatJsonLogLine(extracted.rest, true)
  const formattedRest = jsonFormatted ?? colorizeLogBody(extracted.rest)
  return `${dimmedTs} ${formattedRest}`
}
