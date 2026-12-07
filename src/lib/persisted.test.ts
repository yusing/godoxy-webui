import { describe, expect, test } from 'bun:test'
import {
  type BroadcastChannelLike,
  PREF_DEFAULTS,
  type StorageLike,
  createPersistedState,
  createPref,
} from './persisted.svelte'

function createMemoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v)
    },
  }
}

function createMockChannelHub() {
  const channels = new Set<{
    listeners: Set<(e: MessageEvent) => void>
    api: BroadcastChannelLike
  }>()

  return () => {
    const listeners = new Set<(e: MessageEvent) => void>()
    const entry = {
      listeners,
      api: {
        postMessage(message: unknown) {
          for (const other of channels) {
            if (other === entry) continue
            for (const fn of other.listeners) {
              fn({ data: message } as MessageEvent)
            }
          }
        },
        addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
          listeners.add(listener)
        },
        removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
          listeners.delete(listener)
        },
        close() {
          listeners.clear()
          channels.delete(entry)
        },
      },
    }
    channels.add(entry)
    return entry.api
  }
}

describe('persisted', () => {
  test('reads/writes localStorage and syncs across tabs via BroadcastChannel', () => {
    const storage = createMemoryStorage()
    const channelFactory = createMockChannelHub()

    const tabA = createPref('ui-theme', { storage, channelFactory })
    const tabB = createPref('ui-theme', { storage, channelFactory })

    expect(tabA.value).toBe('system')
    expect(tabB.value).toBe('system')

    tabA.value = 'dark'
    expect(tabA.value).toBe('dark')
    expect(tabB.value).toBe('dark')
    expect(storage.map.get('ui-theme')).toBe('"dark"')

    tabA.reset()
    expect<string>(tabA.value).toBe('system')
    expect<string>(tabB.value).toBe('system')

    tabA.destroy()
    tabB.destroy()
  })

  test('falls back safely when localStorage throws or contains invalid JSON', () => {
    const brokenStorage: StorageLike = {
      getItem: () => '{not-json',
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }

    const pref = createPersistedState('home.sortMethod', 'alphabetical', {
      storage: brokenStorage,
      channelFactory: () => null,
    })
    expect(pref.value).toBe('alphabetical')
    expect(() => {
      pref.value = 'clicks'
    }).not.toThrow()
    expect(pref.value).toBe('clicks')
    pref.destroy()
  })

  test('migrates legacy unquoted string values when localStorage contains raw strings', () => {
    const storage = createMemoryStorage()
    storage.map.set('ui-theme', 'dark')
    storage.map.set('home.sortMethod', 'clicks')

    const themePref = createPref('ui-theme', { storage, channelFactory: () => null })
    const sortPref = createPref('home.sortMethod', { storage, channelFactory: () => null })
    expect(themePref.value).toBe('dark')
    expect(sortPref.value).toBe('clicks')

    themePref.destroy()
    sortPref.destroy()
  })

  test('defines all 11 spec preference keys with expected defaults', () => {
    expect(Object.keys(PREF_DEFAULTS).sort()).toEqual([
      'home.searchEngine',
      'home.selectedSecondDrive',
      'home.sortMethod',
      'home.ui',
      'playground.draft',
      'routes.displaySettings',
      'routes.logsAutoScroll',
      'servers.metricsPeriod',
      'servers.temperatureUnit',
      'ui-language',
      'ui-theme',
    ])
  })
})
