export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%'
  return `${Math.round(value * 10000) / 100}%`
}

export function formatGoDuration(ns: number): string {
  if (!Number.isFinite(ns) || ns < 0) return 'n/a'
  if (ns === 0) return '0s'

  const us = ns / 1000
  if (us < 1000) {
    return `${Math.round(us)}μs`
  }
  if (us < 1_000_000) {
    return `${Math.round(us / 1000)}ms`
  }

  const totalSeconds = Math.floor(ns / 1e9)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (days === 0 && hours === 0 && seconds > 0) {
    parts.push(`${seconds}s`)
  }

  return parts.length > 0 ? parts.join(' ') : '0s'
}

export function formatRoundedGoDuration(ns: number): string {
  if (!Number.isFinite(ns) || ns <= 0) return ''
  const seconds = ns / 1e9
  if (seconds >= 86400) return `${Math.round(seconds / 86400)}d`
  if (seconds >= 3600) return `${Math.round(seconds / 3600)}h`
  if (seconds >= 60) return `${Math.round(seconds / 60)}m`
  return `${Math.max(1, Math.round(seconds))}s`
}

export interface FormatBytesOptions {
  precision?: number
  unit?: string
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number, options: FormatBytesOptions = {}): string {
  const { precision = 0, unit = '' } = options
  if (!Number.isFinite(bytes) || bytes === 0) {
    return `0 B${unit}`
  }

  const sign = bytes < 0 ? '-' : ''
  let abs = Math.abs(bytes)
  let unitIdx = 0

  while (abs >= 1024 && unitIdx < BYTE_UNITS.length - 1) {
    abs /= 1024
    unitIdx += 1
  }

  const formatted = precision > 0 ? abs.toFixed(precision) : String(Math.round(abs))
  return `${sign}${formatted} ${BYTE_UNITS[unitIdx]}${unit}`
}

export function formatTemperature(
  celsius: number,
  unit: 'celsius' | 'fahrenheit' = 'celsius'
): string {
  if (!Number.isFinite(celsius)) return 'n/a'
  if (unit === 'fahrenheit') {
    return `${(celsius * 1.8 + 32).toFixed(0)} °F`
  }
  return `${celsius.toFixed(0)} °C`
}

export function normalizeTimestampMs(ts: number | string): number {
  if (typeof ts === 'string') {
    const trimmed = ts.trim()
    if (!trimmed) return Number.NaN
    const num = Number(trimmed)
    if (Number.isFinite(num)) {
      return num <= 0 ? Number.NaN : num > 1e12 ? num : num * 1000
    }
    const parsed = Date.parse(trimmed)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : Number.NaN
  }
  if (!Number.isFinite(ts) || ts <= 0) return Number.NaN
  return ts > 1e12 ? ts : ts * 1000
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatRelTime(
  ts: number | string,
  ref: number | string = Date.now(),
  locale?: string
): string {
  const isZhTW = locale === 'zh-TW'
  const isZhCN = locale === 'zh-CN'
  const tsMs = normalizeTimestampMs(ts)
  const refMs = normalizeTimestampMs(ref)
  if (!Number.isFinite(tsMs) || tsMs <= 0 || !Number.isFinite(refMs)) {
    return isZhTW ? '從未' : isZhCN ? '从未' : 'never'
  }
  const diffMs = refMs - tsMs
  const absMs = Math.abs(diffMs)

  if (absMs < 1000) return isZhTW ? '現在' : isZhCN ? '现在' : 'now'
  if (diffMs > 0 && diffMs < 3000) return isZhTW ? '剛剛' : isZhCN ? '刚刚' : 'just now'

  const isPast = diffMs > 0
  const formatUnit = (count: number, singular: 'second' | 'minute' | 'hour') => {
    if (isZhTW || isZhCN) {
      const zhUnit =
        singular === 'second'
          ? '秒'
          : singular === 'minute'
            ? isZhTW
              ? '分鐘'
              : '分钟'
            : isZhTW
              ? '小時'
              : '小时'
      return isPast ? `${count} ${zhUnit}前` : `${count} ${zhUnit}後`.replace('後', isZhTW ? '後' : '后')
    }
    const label = count === 1 ? singular : `${singular}s`
    return isPast ? `${count} ${label} ago` : `in ${count} ${label}`
  }

  if (absMs < 60_000) {
    return formatUnit(Math.floor(absMs / 1000), 'second')
  }
  if (absMs < 3_600_000) {
    return formatUnit(Math.floor(absMs / 60_000), 'minute')
  }
  if (absMs < 86_400_000) {
    return formatUnit(Math.floor(absMs / 3_600_000), 'hour')
  }

  const date = new Date(tsMs)
  const refDate = new Date(refMs)
  const datePart = `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  const timePart = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  if (date.getFullYear() !== refDate.getFullYear()) {
    return `${date.getFullYear()}-${datePart} ${timePart}`
  }
  return `${datePart} ${timePart}`
}

export function providerName(name: string): string {
  return name.endsWith('!') ? name.slice(0, -1) : name
}
