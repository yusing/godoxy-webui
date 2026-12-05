import { describe, expect, test } from 'bun:test'
import { EventListBuffer, getAdaptiveRelTimeIntervalMs } from './event-list-buffer'

describe('event-list-buffer', () => {
  test('throttles, prepends newest first, deduplicates by uuid, and caps ring size', async () => {
    const flushes: { uuid: string }[][] = []
    const buf = new EventListBuffer<{ uuid: string }>({
      maxSize: 3,
      flushIntervalMs: 15,
      onFlush: (events) => flushes.push([...events]),
    })

    buf.push({ uuid: '1' })
    buf.push({ uuid: '2' })
    buf.push({ uuid: '1' }) // duplicate ignored
    expect(flushes).toHaveLength(0)

    await new Promise((r) => setTimeout(r, 30))
    expect(flushes).toHaveLength(1)
    expect(flushes[0]?.map((e) => e.uuid)).toEqual(['2', '1'])

    buf.push({ uuid: '3' })
    buf.push({ uuid: '4' })
    buf.flushNow()
    expect(buf.getEvents().map((e) => e.uuid)).toEqual(['4', '3', '2'])
    buf.destroy()
  })

  test('calculates adaptive relative-time tick intervals', () => {
    const now = 1_700_000_000_000
    expect(getAdaptiveRelTimeIntervalMs(now - 30_000, now)).toBe(1000)
    expect(getAdaptiveRelTimeIntervalMs(now - 120_000, now)).toBe(10_000)
    expect(getAdaptiveRelTimeIntervalMs(now - 7_200_000, now)).toBe(60_000)
    expect(getAdaptiveRelTimeIntervalMs(now - 100_000_000, now)).toBe(600_000)
  })
})
