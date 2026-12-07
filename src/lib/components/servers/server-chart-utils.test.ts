import { describe, expect, it } from 'bun:test'
import type { SystemInfo } from '@/lib/api'
import { extractSensors } from '@/lib/stats-utils'
import {
  computeCpuDelta,
  computeNetworkDelta,
  extractAggregateSeries,
  formatChartAxisTime,
  formatChartValue,
  getSeriesColor,
  isMetricsPeriod,
  mergeAggregateEntries,
  METRICS_PERIODS,
} from './server-chart-utils'

function makeSystemInfo(overrides: Partial<SystemInfo> = {}): SystemInfo {
  return {
    cpu_average: 25,
    disks: {},
    disks_io: {},
    memory: { available: 4e9, total: 8e9, used: 4e9, used_percent: 50 },
    network: { bytes_recv: 0, bytes_sent: 0, download_speed: 1000, upload_speed: 500 },
    sensors: [],
    timestamp: 1700000000,
    ...overrides,
  }
}

describe('server-chart-utils', () => {
  it('validates chronological metrics periods', () => {
    expect(METRICS_PERIODS).toEqual(['5m', '15m', '1h', '1d', '1mo'])
    expect(isMetricsPeriod('1h')).toBe(true)
    expect(isMetricsPeriod('1mo')).toBe(true)
    expect(isMetricsPeriod('7d')).toBe(false)
    expect(isMetricsPeriod(null)).toBe(false)
  })

  it('assigns fixed OKLCH colors to primary metrics and deterministic colors to others', () => {
    expect(getSeriesColor('cpu_average', false)).toContain('oklch(')
    expect(getSeriesColor('memory_usage', true)).toContain('oklch(')
    expect(getSeriesColor('upload', false)).not.toBe(getSeriesColor('download', false))
    expect(getSeriesColor('nvme0n1', false)).toBe(getSeriesColor('nvme0n1', false))
    expect(getSeriesColor('nvme0n1', false)).not.toBe(getSeriesColor('sda', false))
  })

  it('extracts sorted aggregate series and converts Fahrenheit when requested', () => {
    const result = extractAggregateSeries(
      [
        { timestamp: 1700000060, coretemp_package_id_0: 50, nvme_composite: 40 },
        { timestamp: 1700000000, coretemp_package_id_0: 45, nvme_composite: 38 },
      ],
      { isTemperature: true, temperatureUnit: 'fahrenheit' }
    )

    expect(result.hasData).toBe(true)
    expect(result.timestamps).toEqual([1700000000, 1700000060])
    expect(result.series.map((s) => s.key)).toEqual(['coretemp_package_id_0', 'nvme_composite'])
    expect(result.series[0]?.values).toEqual([113, 122])
    expect(result.series[0]?.latest).toBe(122)
  })

  it('formats short-period timestamps as time-only and long-period timestamps with date', () => {
    const ts = 1700000000
    const shortFmt = formatChartAxisTime(ts, '1h', 'en')
    const longFmt = formatChartAxisTime(ts, '1d', 'en')
    expect(shortFmt).toMatch(/\d{2}:\d{2}/)
    expect(longFmt.length).toBeGreaterThan(shortFmt.length)
  })

  it('formats chart values across all units', () => {
    expect(formatChartValue(42.34, 'percent')).toBe('42.3%')
    expect(formatChartValue(1024, 'bytes')).toBe('1.0 KB')
    expect(formatChartValue(2048, 'bytes_per_sec')).toBe('2.0 KB/s')
    expect(formatChartValue(1500, 'iops')).toBe('1.5k')
    expect(formatChartValue(65.4, 'temperature', 'celsius')).toBe('65 °C')
    expect(formatChartValue(149.7, 'temperature', 'fahrenheit')).toBe('150 °F')
  })

  it('computes CPU and Network deltas between ticks', () => {
    const prev = makeSystemInfo({
      cpu_average: 20,
      network: { bytes_recv: 0, bytes_sent: 0, download_speed: 600, upload_speed: 400 },
    })
    const curr = makeSystemInfo({
      cpu_average: 27.5,
      network: { bytes_recv: 0, bytes_sent: 0, download_speed: 900, upload_speed: 600 },
    })

    expect(computeCpuDelta(curr, prev)).toBeCloseTo(7.5)
    expect(computeCpuDelta(curr, null)).toBeNull()

    const net = computeNetworkDelta(curr, prev)
    expect(net.totalSpeed).toBe(1500)
    expect(net.deltaBytesPerSec).toBe(500)
    expect(net.deltaPercent).toBeCloseTo(50)
    expect(net.direction).toBe('up')

    const tinyPrev = makeSystemInfo({
      network: { bytes_recv: 0, bytes_sent: 0, download_speed: 5, upload_speed: 5 },
    })
    const spike = makeSystemInfo({
      network: { bytes_recv: 0, bytes_sent: 0, download_speed: 5000, upload_speed: 5000 },
    })
    expect(computeNetworkDelta(spike, tinyPrev).deltaPercent).toBeNull()
  })

  it('extractSensors returns CPU and NVMe readings with severity', () => {
    const extracted = extractSensors([
      { name: 'coretemp_package_id_0', temperature: 82, high: 80, critical: 95 },
      { name: 'nvme_composite', temperature: 76, high: 70, critical: 75 },
    ])
    expect(extracted.cpu?.severity).toBe('warning')
    expect(extracted.disk?.severity).toBe('critical')
  })

  it('merges primary and secondary aggregate entries with prefixed series keys', () => {
    const merged = mergeAggregateEntries(
      [
        { timestamp: 1700000060, sda: 2048 },
        { timestamp: 1700000000, sda: 1024 },
      ],
      [{ timestamp: 1700000000, sda: 512, nvme0n1: 4096 }],
      'Read',
      'Write'
    )

    expect(merged).toEqual([
      { timestamp: 1700000000, 'Read: sda': 1024, 'Write: sda': 512, 'Write: nvme0n1': 4096 },
      { timestamp: 1700000060, 'Read: sda': 2048 },
    ])
  })
})
