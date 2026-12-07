import { normalizeTimestampMs } from './format'

export interface IdentifiableEvent {
  uuid: string
}

export interface EventListBufferOptions<T extends IdentifiableEvent> {
  maxSize?: number
  flushIntervalMs?: number
  onFlush: (events: T[]) => void
}

export class EventListBuffer<T extends IdentifiableEvent> {
  #maxSize: number
  #flushIntervalMs: number
  #onFlush: (events: T[]) => void
  #events: T[] = []
  #pending: T[] = []
  #seen = new Set<string>()
  #timer: ReturnType<typeof setTimeout> | null = null

  constructor(options: EventListBufferOptions<T>) {
    this.#maxSize = options.maxSize ?? 100
    this.#flushIntervalMs = options.flushIntervalMs ?? 150
    this.#onFlush = options.onFlush
  }

  push(event: T): void {
    if (!event.uuid || this.#seen.has(event.uuid)) return
    this.#seen.add(event.uuid)
    this.#pending.unshift(event)
    this.#scheduleFlush()
  }

  pushMany(events: T[]): void {
    for (const event of events) {
      if (!event.uuid || this.#seen.has(event.uuid)) continue
      this.#seen.add(event.uuid)
      this.#pending.unshift(event)
    }
    if (this.#pending.length > 0) {
      this.#scheduleFlush()
    }
  }

  flushNow(): T[] {
    if (this.#timer) {
      clearTimeout(this.#timer)
      this.#timer = null
    }
    if (this.#pending.length === 0) {
      return this.#events
    }

    const merged = [...this.#pending, ...this.#events]
    this.#pending = []

    if (merged.length > this.#maxSize) {
      const dropped = merged.slice(this.#maxSize)
      for (const item of dropped) {
        this.#seen.delete(item.uuid)
      }
      this.#events = merged.slice(0, this.#maxSize)
    } else {
      this.#events = merged
    }

    this.#onFlush(this.#events)
    return this.#events
  }

  getEvents(): T[] {
    return this.#events
  }

  clear(): void {
    if (this.#timer) {
      clearTimeout(this.#timer)
      this.#timer = null
    }
    this.#pending = []
    this.#events = []
    this.#seen.clear()
    this.#onFlush(this.#events)
  }

  destroy(): void {
    if (this.#timer) {
      clearTimeout(this.#timer)
      this.#timer = null
    }
    this.#pending = []
  }

  #scheduleFlush(): void {
    if (this.#timer) return
    this.#timer = setTimeout(() => {
      this.#timer = null
      this.flushNow()
    }, this.#flushIntervalMs)
  }
}

export function getAdaptiveRelTimeIntervalMs(
  timestamp: number | string,
  now: number = Date.now()
): number {
  const tsMs = normalizeTimestampMs(timestamp)
  const nowMs = normalizeTimestampMs(now)
  if (!Number.isFinite(tsMs) || !Number.isFinite(nowMs)) return 600_000
  const ageMs = Math.abs(nowMs - tsMs)

  if (ageMs < 60_000) return 1000
  if (ageMs < 3_600_000) return 10_000
  if (ageMs < 86_400_000) return 60_000
  return 600_000
}
