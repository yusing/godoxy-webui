import { describe, expect, test } from 'bun:test'
import { installBfcacheReload } from './bfcache-reload'

describe('bfcache-reload', () => {
  test('reloads window only when pageshow event.persisted is true and cleans up listener', () => {
    const listeners = new Set<(event: PageTransitionEvent) => void>()
    let reloads = 0

    const mockWindow = {
      addEventListener: (_type: 'pageshow', fn: (event: PageTransitionEvent) => void) => {
        listeners.add(fn)
      },
      removeEventListener: (_type: 'pageshow', fn: (event: PageTransitionEvent) => void) => {
        listeners.delete(fn)
      },
      location: {
        reload: () => {
          reloads += 1
        },
      },
    }

    const cleanup = installBfcacheReload(mockWindow)
    expect(listeners.size).toBe(1)

    for (const fn of listeners) {
      fn({ persisted: false } as PageTransitionEvent)
    }
    expect(reloads).toBe(0)

    for (const fn of listeners) {
      fn({ persisted: true } as PageTransitionEvent)
    }
    expect(reloads).toBe(1)

    cleanup()
    expect(listeners.size).toBe(0)
  })
})
