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
    getItem: k => map.get(k) ?? null,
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

  test('merges partial persisted objects with defaults and ignores mistyped fields', () => {
    const storage = createMemoryStorage()
    storage.map.set('home.ui', JSON.stringify({ showKeyboardHints: false }))
    storage.map.set(
      'routes.displaySettings',
      JSON.stringify({ dockerOnly: true, hideUnknown: 'invalid' })
    )
    storage.map.set(
      'playground.draft',
      JSON.stringify({
        rules: 'pass',
        mockRequest: {
          method: 'POST',
          headers: { 'X-Test': ['1'] },
        },
      })
    )

    const homeUi = createPref('home.ui', { storage, channelFactory: () => null })
    expect(homeUi.value).toEqual({
      showKeyboardHints: false,
      iconThemeAware: false,
      segmentedByCategories: false,
    })

    const routesDisplay = createPref('routes.displaySettings', {
      storage,
      channelFactory: () => null,
    })
    expect(routesDisplay.value).toEqual({
      dockerOnly: true,
      proxmoxOnly: false,
      hideUnknown: false,
      hideExcluded: false,
      hideUptimebar: false,
    })

    const draft = createPref('playground.draft', { storage, channelFactory: () => null })
    expect(draft.value).toEqual({
      rules: 'pass',
      mockRequest: {
        ...PREF_DEFAULTS['playground.draft'].mockRequest,
        method: 'POST',
        headers: { 'X-Test': ['1'] },
      },
      mockResponse: PREF_DEFAULTS['playground.draft'].mockResponse,
      lang: 'block',
    })

    homeUi.destroy()
    routesDisplay.destroy()
    draft.destroy()
  })

  test('migrates legacy juststore keys without deleting them and respects existing new keys', () => {
    const storage = createMemoryStorage()
    storage.map.set(
      'juststore:homepage',
      JSON.stringify({
        searchEngine: 'google',
        selectedSecondDrive: '/mnt/data',
        ui: { iconThemeAware: true },
        settings: { sortMethod: 'custom', secondDriveOptions: ['/mnt/data'] },
        systemInfo: { uptime: 123 },
      })
    )
    storage.map.set(
      'juststore:routes',
      JSON.stringify({
        displaySettings: { proxmoxOnly: true },
        logsAutoScroll: false,
        routeKeys: ['app1'],
      })
    )
    storage.map.set(
      'juststore:servers',
      JSON.stringify({
        temperatureUnit: 'fahrenheit',
        metricsPeriod: '1d',
        agents: {},
      })
    )
    storage.map.set(
      'juststore:playground',
      JSON.stringify({
        rules: 'redirect /a /b',
        lang: 'yaml',
        mockRequest: { path: '/a', query: { foo: ['bar'] } },
        mockResponse: { statusCode: 201 },
        playgroundResponse: { status: 302 },
      })
    )
    // Pre-existing new key must take precedence over legacy juststore value
    storage.map.set('servers.metricsPeriod', JSON.stringify('5m'))

    const opts = { storage, channelFactory: () => null }
    const searchEngine = createPref('home.searchEngine', opts)
    const sortMethod = createPref('home.sortMethod', opts)
    const secondDrive = createPref('home.selectedSecondDrive', opts)
    const homeUi = createPref('home.ui', opts)
    const routesDisplay = createPref('routes.displaySettings', opts)
    const logsAutoScroll = createPref('routes.logsAutoScroll', opts)
    const tempUnit = createPref('servers.temperatureUnit', opts)
    const metricsPeriod = createPref('servers.metricsPeriod', opts)
    const draft = createPref('playground.draft', opts)

    expect(searchEngine.value).toBe('google')
    expect(sortMethod.value).toBe('custom')
    expect(secondDrive.value).toBe('/mnt/data')
    expect(homeUi.value).toEqual({
      showKeyboardHints: true,
      iconThemeAware: true,
      segmentedByCategories: false,
    })
    expect(routesDisplay.value).toEqual({
      dockerOnly: false,
      proxmoxOnly: true,
      hideUnknown: false,
      hideExcluded: false,
      hideUptimebar: false,
    })
    expect(logsAutoScroll.value).toBe(false)
    expect(tempUnit.value).toBe('fahrenheit')
    expect(metricsPeriod.value).toBe('5m')
    expect(draft.value).toEqual({
      rules: 'redirect /a /b',
      lang: 'yaml',
      mockRequest: {
        ...PREF_DEFAULTS['playground.draft'].mockRequest,
        path: '/a',
        query: { foo: ['bar'] },
      },
      mockResponse: {
        ...PREF_DEFAULTS['playground.draft'].mockResponse,
        statusCode: 201,
      },
    })
    expect('playgroundResponse' in draft.value).toBe(false)

    // Migrated values are persisted under the new keys, while legacy keys remain intact
    expect(storage.map.get('home.sortMethod')).toBe('"custom"')
    expect(storage.map.get('servers.temperatureUnit')).toBe('"fahrenheit"')
    expect(storage.map.has('juststore:homepage')).toBe(true)
    expect(storage.map.has('juststore:routes')).toBe(true)
    expect(storage.map.has('juststore:servers')).toBe(true)
    expect(storage.map.has('juststore:playground')).toBe(true)

    for (const p of [
      searchEngine,
      sortMethod,
      secondDrive,
      homeUi,
      routesDisplay,
      logsAutoScroll,
      tempUnit,
      metricsPeriod,
      draft,
    ]) {
      p.destroy()
    }
  })

  test('ignores malformed or wrong-typed legacy juststore payloads', () => {
    const storage = createMemoryStorage()
    storage.map.set('juststore:homepage', '{corrupt-json')
    storage.map.set('juststore:servers', JSON.stringify({ temperatureUnit: 42 }))
    storage.map.set('juststore:playground', JSON.stringify({ unrelated: true }))

    const opts = { storage, channelFactory: () => null }
    const sortMethod = createPref('home.sortMethod', opts)
    const tempUnit = createPref('servers.temperatureUnit', opts)
    const draft = createPref('playground.draft', opts)

    expect(sortMethod.value).toBe('alphabetical')
    expect(tempUnit.value).toBe('celsius')
    expect(draft.value).toEqual(PREF_DEFAULTS['playground.draft'])
    expect(storage.map.has('home.sortMethod')).toBe(false)
    expect(storage.map.has('servers.temperatureUnit')).toBe(false)
    expect(storage.map.has('playground.draft')).toBe(false)

    sortMethod.destroy()
    tempUnit.destroy()
    draft.destroy()
  })

  test('multiplexes over one shared BroadcastChannel, syncs in-tab, deduplicates writes, and closes on last destroy', () => {
    const originalBC = globalThis.BroadcastChannel
    let constructed = 0
    let closed = 0
    const posted: unknown[] = []
    let activeListener: ((e: MessageEvent) => void) | null = null

    class FakeBroadcastChannel {
      name: string
      constructor(name: string) {
        this.name = name
        constructed += 1
      }
      postMessage(message: unknown) {
        posted.push(message)
      }
      addEventListener(_type: 'message', listener: (e: MessageEvent) => void) {
        activeListener = listener
      }
      removeEventListener(_type: 'message', listener: (e: MessageEvent) => void) {
        if (activeListener === listener) activeListener = null
      }
      close() {
        closed += 1
      }
    }

    globalThis.BroadcastChannel = FakeBroadcastChannel as unknown as typeof BroadcastChannel
    try {
      const storage = createMemoryStorage()
      let writes = 0
      const trackedStorage: StorageLike = {
        getItem: k => storage.getItem(k),
        setItem: (k, v) => {
          writes += 1
          storage.setItem(k, v)
        },
      }

      const channelName = 'godoxy-prefs-test-multiplex'
      const a = createPref('home.ui', { storage: trackedStorage, channelName })
      const b = createPref('home.ui', { storage: trackedStorage, channelName })
      const c = createPref('servers.temperatureUnit', { storage: trackedStorage, channelName })

      expect(constructed).toBe(1)

      // No-op structurally equal write is skipped
      a.value = { ...PREF_DEFAULTS['home.ui'] }
      expect(writes).toBe(0)
      expect(posted.length).toBe(0)

      // Real change writes once, syncs in-tab to b, and broadcasts once
      a.value = { ...PREF_DEFAULTS['home.ui'], iconThemeAware: true }
      expect(writes).toBe(1)
      expect(posted.length).toBe(1)
      expect(b.value.iconThemeAware).toBe(true)

      // Remote BroadcastChannel message merges defaults and updates subscribers
      activeListener?.({
        data: { key: 'home.ui', value: { showKeyboardHints: false } },
      } as MessageEvent)
      expect(a.value).toEqual({
        showKeyboardHints: false,
        iconThemeAware: false,
        segmentedByCategories: false,
      })
      expect(b.value).toEqual(a.value)

      // Channel stays open until the last subscriber destroys
      a.destroy()
      b.destroy()
      expect(closed).toBe(0)
      c.destroy()
      expect(closed).toBe(1)
      expect(activeListener).toBeNull()
    } finally {
      globalThis.BroadcastChannel = originalBC
    }
  })
})
