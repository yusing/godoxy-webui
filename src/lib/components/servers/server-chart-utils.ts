import type { SystemInfo } from '@/lib/api'
import { formatBytes } from '@/lib/format'
import type { MetricsPeriod, TemperatureUnit } from '@/lib/persisted.svelte'

export const METRICS_PERIODS: readonly MetricsPeriod[] = ['5m', '15m', '1h', '1d', '1mo'] as const

export function isMetricsPeriod(value: string | null | undefined): value is MetricsPeriod {
  return (
    value === '5m' ||
    value === '15m' ||
    value === '1h' ||
    value === '1d' ||
    value === '1mo'
  )
}

export type ChartUnit = 'percent' | 'bytes' | 'bytes_per_sec' | 'iops' | 'temperature'

const FIXED_SERIES_COLORS_LIGHT: Record<string, string> = {
  cpu_average: 'oklch(0.56 0.175 252)',
  memory_usage: 'oklch(0.56 0.175 298)',
  upload: 'oklch(0.58 0.135 182)',
  download: 'oklch(0.71 0.165 75)',
}

const FIXED_SERIES_COLORS_DARK: Record<string, string> = {
  cpu_average: 'oklch(0.70 0.16 250)',
  memory_usage: 'oklch(0.72 0.165 298)',
  upload: 'oklch(0.73 0.13 182)',
  download: 'oklch(0.80 0.155 78)',
}

const PRIORITY_SERIES_KEYS = ['cpu_average', 'memory_usage', 'upload', 'download'] as const

function hashString(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function getSeriesColor(key: string, isDark: boolean): string {
  const fixed = isDark ? FIXED_SERIES_COLORS_DARK : FIXED_SERIES_COLORS_LIGHT
  if (Object.hasOwn(fixed, key)) {
    return fixed[key]!
  }
  const hue = (hashString(key) * 137.508) % 360
  const l = isDark ? 0.72 : 0.56
  const c = isDark ? 0.155 : 0.165
  return `oklch(${l} ${c} ${hue.toFixed(1)})`
}

export interface ExtractedChartSeries {
  key: string
  values: (number | null)[]
  latest: number | null
  color: string
}

export interface ExtractedChartData {
  timestamps: number[]
  series: ExtractedChartSeries[]
  hasData: boolean
}

function normalizeTsSec(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1e12 ? Math.floor(raw / 1000) : raw
  }
  if (typeof raw === 'string' && raw.trim()) {
    const asNum = Number(raw)
    if (Number.isFinite(asNum)) {
      return asNum > 1e12 ? Math.floor(asNum / 1000) : asNum
    }
    const parsed = Date.parse(raw)
    if (Number.isFinite(parsed)) {
      return Math.floor(parsed / 1000)
    }
  }
  return null
}

export function extractAggregateSeries(
  entries: Record<string, unknown>[],
  options: {
    isDark?: boolean
    isTemperature?: boolean
    temperatureUnit?: TemperatureUnit
  } = {}
): ExtractedChartData {
  const { isDark = false, isTemperature = false, temperatureUnit = 'celsius' } = options

  const rows: { ts: number; entry: Record<string, unknown> }[] = []
  const keySet = new Set<string>()

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue
    const ts = normalizeTsSec(entry.timestamp)
    if (ts === null) continue
    rows.push({ ts, entry })
    for (const [key, val] of Object.entries(entry)) {
      if (key === 'timestamp' || !Object.hasOwn(entry, key)) continue
      if (typeof val === 'number' && Number.isFinite(val)) {
        keySet.add(key)
      }
    }
  }

  if (rows.length === 0 || keySet.size === 0) {
    return { timestamps: [], series: [], hasData: false }
  }

  rows.sort((a, b) => a.ts - b.ts)

  const sortedKeys = Array.from(keySet).toSorted((a, b) => {
    const pa = PRIORITY_SERIES_KEYS.indexOf(a as (typeof PRIORITY_SERIES_KEYS)[number])
    const pb = PRIORITY_SERIES_KEYS.indexOf(b as (typeof PRIORITY_SERIES_KEYS)[number])
    if (pa !== -1 && pb !== -1) return pa - pb
    if (pa !== -1) return -1
    if (pb !== -1) return 1
    return a.localeCompare(b)
  })

  const timestamps = rows.map((r) => r.ts)
  const convertTemp = isTemperature && temperatureUnit === 'fahrenheit'

  const series: ExtractedChartSeries[] = sortedKeys.map((key) => {
    let latest: number | null = null
    const values = rows.map(({ entry }) => {
      const raw = Object.hasOwn(entry, key) ? entry[key] : null
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
      const val = convertTemp ? raw * 1.8 + 32 : raw
      latest = val
      return val
    })
    return {
      key,
      values,
      latest,
      color: getSeriesColor(key, isDark),
    }
  })

  return {
    timestamps,
    series,
    hasData: series.some((s) => s.latest !== null),
  }
}

export function formatChartAxisTime(
  tsSec: number,
  period: MetricsPeriod,
  locale = 'en'
): string {
  if (!Number.isFinite(tsSec)) return ''
  const date = new Date(tsSec * 1000)
  if (period === '5m' || period === '15m' || period === '1h') {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  }
  return new Intl.DateTimeFormat(locale, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatChartValue(
  value: number,
  unit: ChartUnit,
  temperatureUnit: TemperatureUnit = 'celsius'
): string {
  if (!Number.isFinite(value)) return '—'
  switch (unit) {
    case 'percent':
      return `${value.toFixed(1)}%`
    case 'bytes':
      return formatBytes(value, { precision: 1 })
    case 'bytes_per_sec':
      return formatBytes(value, { precision: 1, unit: '/s' })
    case 'iops':
      if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
      return `${Math.round(value)}`
    case 'temperature':
      return `${Math.round(value)} ${temperatureUnit === 'fahrenheit' ? '°F' : '°C'}`
  }
}

export function computeCpuDelta(
  current: SystemInfo | null,
  previous: SystemInfo | null
): number | null {
  if (!current || !previous) return null
  if (!Number.isFinite(current.cpu_average) || !Number.isFinite(previous.cpu_average)) return null
  return current.cpu_average - previous.cpu_average
}

export interface NetworkDeltaSummary {
  totalSpeed: number
  uploadSpeed: number
  downloadSpeed: number
  deltaBytesPerSec: number | null
  deltaPercent: number | null
  direction: 'up' | 'down' | 'flat'
}

export function computeNetworkDelta(
  current: SystemInfo | null,
  previous: SystemInfo | null
): NetworkDeltaSummary {
  const uploadSpeed = current?.network?.upload_speed ?? 0
  const downloadSpeed = current?.network?.download_speed ?? 0
  const totalSpeed = uploadSpeed + downloadSpeed

  if (!current || !previous) {
    return {
      totalSpeed,
      uploadSpeed,
      downloadSpeed,
      deltaBytesPerSec: null,
      deltaPercent: null,
      direction: 'flat',
    }
  }

  const prevTotal =
    (previous.network?.upload_speed ?? 0) + (previous.network?.download_speed ?? 0)
  const deltaBytesPerSec = totalSpeed - prevTotal
  const deltaPercent = prevTotal >= 512 ? (deltaBytesPerSec / prevTotal) * 100 : null
  const direction: 'up' | 'down' | 'flat' =
    deltaBytesPerSec > 0 ? 'up' : deltaBytesPerSec < 0 ? 'down' : 'flat'

  return {
    totalSpeed,
    uploadSpeed,
    downloadSpeed,
    deltaBytesPerSec,
    deltaPercent,
    direction,
  }
}

export function mergeAggregateEntries(
  primary: Record<string, unknown>[],
  secondary: Record<string, unknown>[],
  primaryPrefix: string,
  secondaryPrefix: string
): Record<string, unknown>[] {
  if (secondary.length === 0 && !primaryPrefix) return primary

  const byTs = new Map<number, Record<string, unknown>>()

  const ingest = (entries: Record<string, unknown>[], prefix: string) => {
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue
      const ts = normalizeTsSec(entry.timestamp)
      if (ts === null) continue
      let row = byTs.get(ts)
      if (!row) {
        row = { timestamp: ts }
        byTs.set(ts, row)
      }
      for (const [key, val] of Object.entries(entry)) {
        if (key === 'timestamp' || !Object.hasOwn(entry, key)) continue
        if (typeof val === 'number' && Number.isFinite(val)) {
          const prefixedKey = prefix ? `${prefix}: ${key}` : key
          row[prefixedKey] = val
        }
      }
    }
  }

  ingest(primary, primaryPrefix)
  ingest(secondary, secondaryPrefix)

  return Array.from(byTs.entries())
    .toSorted(([a], [b]) => a - b)
    .map(([, row]) => row)
}
