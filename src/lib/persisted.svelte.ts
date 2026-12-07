export const PREFS_BROADCAST_CHANNEL = 'godoxy-prefs'

export type UITheme = 'light' | 'dark' | 'system'
export type UILanguage = 'system' | 'en' | 'zh-CN' | 'zh-TW'
export type HomeSearchEngine = 'google' | 'duckduckgo'
export type HomeSortMethod = 'alphabetical' | 'clicks' | 'custom'
export type TemperatureUnit = 'celsius' | 'fahrenheit'
export type MetricsPeriod = '5m' | '15m' | '1h' | '1d' | '1mo'

export interface HomeUIPrefs {
  showKeyboardHints: boolean
  iconThemeAware: boolean
  segmentedByCategories: boolean
}

export interface RoutesDisplaySettings {
  dockerOnly: boolean
  proxmoxOnly: boolean
  hideUnknown: boolean
  hideExcluded: boolean
  hideUptimebar: boolean
}

export interface PlaygroundMockCookie {
  name: string
  value: string
}

export interface PlaygroundMockRequest {
  method: string
  path: string
  host: string
  headers: Record<string, string[]>
  query: Record<string, string[]>
  cookies: PlaygroundMockCookie[]
  body: string
  remoteIP: string
}

export interface PlaygroundMockResponse {
  statusCode: number
  headers: Record<string, string[]>
  body: string
}

export interface PlaygroundDraft {
  rules: string
  mockRequest: PlaygroundMockRequest
  mockResponse: PlaygroundMockResponse
  lang: 'block' | 'yaml'
}

export interface PersistedPrefsMap {
  'ui-theme': UITheme
  'ui-language': UILanguage
  'home.searchEngine': HomeSearchEngine
  'home.sortMethod': HomeSortMethod
  'home.selectedSecondDrive': string
  'home.ui': HomeUIPrefs
  'routes.displaySettings': RoutesDisplaySettings
  'routes.logsAutoScroll': boolean
  'servers.temperatureUnit': TemperatureUnit
  'servers.metricsPeriod': MetricsPeriod
  'playground.draft': PlaygroundDraft
}

export type PersistedPrefKey = keyof PersistedPrefsMap

export const DEFAULT_PLAYGROUND_MOCK_REQUEST: PlaygroundMockRequest = {
  method: 'GET',
  path: '/',
  host: 'localhost',
  headers: {},
  query: {},
  cookies: [],
  body: '',
  remoteIP: '127.0.0.1',
}

export const DEFAULT_PLAYGROUND_MOCK_RESPONSE: PlaygroundMockResponse = {
  statusCode: 200,
  headers: {},
  body: '',
}

export const PREF_DEFAULTS: PersistedPrefsMap = {
  'ui-theme': 'system',
  'ui-language': 'system',
  'home.searchEngine': 'duckduckgo',
  'home.sortMethod': 'alphabetical',
  'home.selectedSecondDrive': '',
  'home.ui': {
    showKeyboardHints: true,
    iconThemeAware: false,
    segmentedByCategories: false,
  },
  'routes.displaySettings': {
    dockerOnly: false,
    proxmoxOnly: false,
    hideUnknown: false,
    hideExcluded: false,
    hideUptimebar: false,
  },
  'routes.logsAutoScroll': true,
  'servers.temperatureUnit': 'celsius',
  'servers.metricsPeriod': '1h',
  'playground.draft': {
    rules: '',
    mockRequest: DEFAULT_PLAYGROUND_MOCK_REQUEST,
    mockResponse: DEFAULT_PLAYGROUND_MOCK_RESPONSE,
    lang: 'block',
  },
}

export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem?: (key: string) => void
}

export interface BroadcastChannelLike {
  postMessage: (message: unknown) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
  removeEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
  close: () => void
}

export interface PersistedStateOptions {
  storage?: StorageLike | null
  channelFactory?: (name: string) => BroadcastChannelLike | null
}

export interface PersistedState<T> {
  value: T
  reset: () => void
  destroy: () => void
}

function cloneDefault<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    return structuredClone(value)
  }
  return value
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage
    }
  } catch {
    // storage disabled
  }
  return null
}

function createDefaultChannel(name: string): BroadcastChannelLike | null {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      return new BroadcastChannel(name)
    }
  } catch {
    // BroadcastChannel unavailable
  }
  return null
}

export function createPersistedState<T>(
  key: string,
  defaultValue: T,
  options: PersistedStateOptions = {}
): PersistedState<T> {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage()
  const channel =
    options.channelFactory !== undefined
      ? options.channelFactory(PREFS_BROADCAST_CHANNEL)
      : createDefaultChannel(PREFS_BROADCAST_CHANNEL)

  let initial = cloneDefault(defaultValue)
  if (storage) {
    try {
      const raw = storage.getItem(key)
      if (raw !== null) {
        try {
          initial = JSON.parse(raw) as T
        } catch {
          const trimmed = raw.trimStart()
          if (
            typeof defaultValue === 'string' &&
            raw.length > 0 &&
            !trimmed.startsWith('{') &&
            !trimmed.startsWith('[')
          ) {
            initial = raw as unknown as T
          } else {
            initial = cloneDefault(defaultValue)
          }
        }
      }
    } catch {
      initial = cloneDefault(defaultValue)
    }
  }

  let current = $state<T>(initial)

  const onMessage = (event: MessageEvent) => {
    const data = event.data as { key?: unknown; value?: unknown } | null
    if (data && data.key === key) {
      current = data.value as T
    }
  }

  channel?.addEventListener('message', onMessage)

  const persist = (next: T) => {
    const plain = typeof next === 'object' && next !== null ? ($state.snapshot(next) as T) : next
    current = plain
    if (storage) {
      try {
        storage.setItem(key, JSON.stringify(plain))
      } catch {
        // ignore quota or privacy mode errors
      }
    }
    try {
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      channel?.postMessage({ key, value: plain })
    } catch {
      // ignore closed channel errors
    }
  }

  return {
    get value(): T {
      return current
    },
    set value(next: T) {
      persist(next)
    },
    reset() {
      persist(cloneDefault(defaultValue))
    },
    destroy() {
      channel?.removeEventListener('message', onMessage)
      channel?.close()
    },
  }
}

export function createPref<K extends PersistedPrefKey>(
  key: K,
  options?: PersistedStateOptions
): PersistedState<PersistedPrefsMap[K]> {
  return createPersistedState<PersistedPrefsMap[K]>(key, PREF_DEFAULTS[key], options)
}
