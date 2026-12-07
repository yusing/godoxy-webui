import { describe, expect, test } from 'bun:test'
import {
  formatBytes,
  formatGoDuration,
  formatPercent,
  formatRelTime,
  formatRoundedGoDuration,
  formatTemperature,
  providerName,
} from './format'

describe('format', () => {
  test('formatPercent', () => {
    expect(formatPercent(0.12345)).toBe('12.35%')
    expect(formatPercent(1)).toBe('100%')
    expect(formatPercent(0)).toBe('0%')
  })

  test('formatGoDuration', () => {
    expect(formatGoDuration(-1)).toBe('n/a')
    expect(formatGoDuration(0)).toBe('0s')
    expect(formatGoDuration(500_000)).toBe('500μs')
    expect(formatGoDuration(25_000_000)).toBe('25ms')
    expect(formatGoDuration(65 * 1e9)).toBe('1m 5s')
    expect(formatGoDuration((3600 + 120 + 45) * 1e9)).toBe('1h 2m')
    expect(formatGoDuration((86400 * 2 + 3600 * 3 + 60 * 4 + 5) * 1e9)).toBe('2d 3h 4m')
  })

  test('formatRoundedGoDuration', () => {
    expect(formatRoundedGoDuration(0)).toBe('')
    expect(formatRoundedGoDuration(-10)).toBe('')
    expect(formatRoundedGoDuration(400_000_000)).toBe('1s')
    expect(formatRoundedGoDuration(45 * 1e9)).toBe('45s')
    expect(formatRoundedGoDuration(90 * 1e9)).toBe('2m')
    expect(formatRoundedGoDuration(7200 * 1e9)).toBe('2h')
    expect(formatRoundedGoDuration(86400 * 3 * 1e9)).toBe('3d')
  })

  test('formatBytes', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(0, { unit: '/s' })).toBe('0 B/s')
    expect(formatBytes(1024)).toBe('1 KB')
    expect(formatBytes(1536, { precision: 1 })).toBe('1.5 KB')
    expect(formatBytes(1024 ** 3 * 2.5, { precision: 1, unit: '/s' })).toBe('2.5 GB/s')
  })

  test('formatTemperature', () => {
    expect(formatTemperature(42.4, 'celsius')).toBe('42 °C')
    expect(formatTemperature(0, 'fahrenheit')).toBe('32 °F')
    expect(formatTemperature(100, 'fahrenheit')).toBe('212 °F')
  })

  test('formatRelTime handles seconds, ms, and RFC3339 string timestamps', () => {
    const ref = Date.UTC(2026, 11, 5, 12, 0, 0)
    expect(formatRelTime(0, ref)).toBe('never')
    expect(formatRelTime('', ref)).toBe('never')
    expect(formatRelTime('not-a-date', ref)).toBe('never')
    expect(formatRelTime(ref - 500, ref)).toBe('now')
    expect(formatRelTime(ref - 2000, ref)).toBe('just now')
    expect(formatRelTime((ref - 10_000) / 1000, ref)).toBe('10 seconds ago')
    expect(formatRelTime('2026-12-05T11:59:50Z', ref)).toBe('10 seconds ago')
    expect(formatRelTime(ref + 120_000, ref)).toBe('in 2 minutes')
    expect(formatRelTime(ref - 3_600_000, ref)).toBe('1 hour ago')

    const sameYearOld = ref - 86_400_000 * 3
    expect(formatRelTime(sameYearOld, ref)).toMatch(/^12-02 \d{2}:\d{2}:\d{2}$/)

    const prevYear = Date.UTC(2025, 0, 15, 8, 5, 3)
    expect(formatRelTime(prevYear, ref)).toMatch(/^2025-01-15 \d{2}:\d{2}:\d{2}$/)
  })

  test('providerName strips trailing !', () => {
    expect(providerName('docker!')).toBe('docker')
    expect(providerName('docker')).toBe('docker')
  })
})
