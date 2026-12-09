import { dequal } from 'dequal'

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
  channelName?: string
  channelFactory?: (name: string) => BroadcastChannelLike | null
}

export interface PersistedState<T> {
  value: T
  reset: () => void
  destroy: () => void
}

const LEGACY_JUSTSTORE_PREFIX = 'juststore:'

interface LegacyJuststoreMapping {
  namespace: string
  path?: readonly string[]
}

const LEGACY_JUSTSTORE_MAP: Partial<Record<PersistedPrefKey, LegacyJuststoreMapping>> = {
  'home.searchEngine': { namespace: 'homepage', path: ['searchEngine'] },
  'home.sortMethod': { namespace: 'homepage', path: ['settings', 'sortMethod'] },
  'home.selectedSecondDrive': { namespace: 'homepage', path: ['selectedSecondDrive'] },
  'home.ui': { namespace: 'homepage', path: ['ui'] },
  'routes.displaySettings': { namespace: 'routes', path: ['displaySettings'] },
  'routes.logsAutoScroll': { namespace: 'routes', path: ['logsAutoScroll'] },
  'servers.temperatureUnit': { namespace: 'servers', path: ['temperatureUnit'] },
  'servers.metricsPeriod': { namespace: 'servers', path: ['metricsPeriod'] },
  'playground.draft': { namespace: 'playground' },
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cloneDefault<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    return structuredClone(value)
  }
  return value
}

function mergeWithDefaults<T>(defaultValue: T, candidate: unknown): T {
  if (isPlainObject(defaultValue)) {
    if (!isPlainObject(candidate)) {
      return cloneDefault(defaultValue)
    }
    const defaultKeys = Object.keys(defaultValue)
    if (defaultKeys.length === 0) {
      return cloneDefault(candidate) as T
    }
    const merged: Record<string, unknown> = {}
    for (const key of defaultKeys) {
      merged[key] =
        Object.hasOwn(candidate, key) && candidate[key] !== undefined
          ? mergeWithDefaults(defaultValue[key], candidate[key])
          : cloneDefault(defaultValue[key])
    }
    return merged as T
  }
  if (Array.isArray(defaultValue)) {
    return (Array.isArray(candidate) ? cloneDefault(candidate) : cloneDefault(defaultValue)) as T
  }
  if (typeof candidate === typeof defaultValue) {
    return candidate as T
  }
  return defaultValue
}

function readLegacyJuststoreValue<T>(
  storage: StorageLike,
  key: string,
  defaultValue: T
): T | undefined {
  const mapping = LEGACY_JUSTSTORE_MAP[key as PersistedPrefKey]
  if (!mapping) return undefined

  let parsed: unknown
  try {
    const raw = storage.getItem(`${LEGACY_JUSTSTORE_PREFIX}${mapping.namespace}`)
    if (raw === null) return undefined
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }

  let target: unknown = parsed
  if (mapping.path) {
    for (const segment of mapping.path) {
      if (!isPlainObject(target) || !Object.hasOwn(target, segment)) {
        return undefined
      }
      target = target[segment]
    }
  } else if (
    !isPlainObject(target) ||
    !isPlainObject(defaultValue) ||
    !Object.keys(defaultValue).some(k => Object.hasOwn(target, k))
  ) {
    return undefined
  }

  if (target === undefined) return undefined
  if (isPlainObject(defaultValue)) {
    if (!isPlainObject(target)) return undefined
  } else if (Array.isArray(defaultValue)) {
    if (!Array.isArray(target)) return undefined
  } else if (typeof target !== typeof defaultValue) {
    return undefined
  }

  return mergeWithDefaults(defaultValue, target)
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

type PrefListener = (value: unknown) => void

interface SharedChannelEntry {
  channel: BroadcastChannelLike | null
  listener: ((event: MessageEvent) => void) | null
  subscribers: Map<string, Set<PrefListener>>
  count: number
}

const sharedChannels = new Map<string, SharedChannelEntry>()

function dispatchLocal(
  entry: SharedChannelEntry,
  key: string,
  value: unknown,
  exclude?: PrefListener
) {
  const listeners = entry.subscribers.get(key)
  if (!listeners) return
  for (const listener of listeners) {
    if (listener !== exclude) {
      listener(value)
    }
  }
}

function subscribeShared(channelName: string, key: string, listener: PrefListener): () => void {
  let entry = sharedChannels.get(channelName)
  if (!entry) {
    const channel = createDefaultChannel(channelName)
    entry = {
      channel,
      listener: null,
      subscribers: new Map(),
      count: 0,
    }
    if (channel) {
      const currentEntry = entry
      const onMessage = (event: MessageEvent) => {
        const data = event.data as { key?: unknown; value?: unknown } | null
        if (data && typeof data.key === 'string') {
          dispatchLocal(currentEntry, data.key, data.value)
        }
      }
      entry.listener = onMessage
      channel.addEventListener('message', onMessage)
    }
    sharedChannels.set(channelName, entry)
  }

  let listeners = entry.subscribers.get(key)
  if (!listeners) {
    listeners = new Set()
    entry.subscribers.set(key, listeners)
  }
  listeners.add(listener)
  entry.count += 1

  const activeEntry = entry
  let active = true
  return () => {
    if (!active) return
    active = false
    const currentListeners = activeEntry.subscribers.get(key)
    if (currentListeners) {
      currentListeners.delete(listener)
      if (currentListeners.size === 0) {
        activeEntry.subscribers.delete(key)
      }
    }
    activeEntry.count = Math.max(0, activeEntry.count - 1)
    if (activeEntry.count === 0) {
      if (activeEntry.channel) {
        if (activeEntry.listener) {
          activeEntry.channel.removeEventListener('message', activeEntry.listener)
          activeEntry.listener = null
        }
        activeEntry.channel.close()
        activeEntry.channel = null
      }
      if (sharedChannels.get(channelName) === activeEntry) {
        sharedChannels.delete(channelName)
      }
    }
  }
}

function publishShared(channelName: string, key: string, value: unknown, sender: PrefListener) {
  const entry = sharedChannels.get(channelName)
  if (!entry) return
  dispatchLocal(entry, key, value, sender)
  try {
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    entry.channel?.postMessage({ key, value })
  } catch {
    // ignore closed channel errors
  }
}

export function createPersistedState<T>(
  key: string,
  defaultValue: T,
  options: PersistedStateOptions = {}
): PersistedState<T> {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage()
  const channelName = options.channelName ?? PREFS_BROADCAST_CHANNEL
  const useCustomChannel = options.channelFactory !== undefined
  const customChannel = useCustomChannel ? options.channelFactory!(channelName) : null

  let initial = cloneDefault(defaultValue)
  if (storage) {
    try {
      const raw = storage.getItem(key)
      if (raw !== null) {
        try {
          initial = mergeWithDefaults(defaultValue, JSON.parse(raw))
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
      } else {
        const migrated = readLegacyJuststoreValue(storage, key, defaultValue)
        if (migrated !== undefined) {
          initial = migrated
          try {
            storage.setItem(key, JSON.stringify(migrated))
          } catch {
            // ignore quota or privacy mode errors
          }
        }
      }
    } catch {
      initial = cloneDefault(defaultValue)
    }
  }

  let current = $state<T>(initial)

  const onRemoteValue: PrefListener = value => {
    current = mergeWithDefaults(defaultValue, value)
  }

  let cleanupChannel: () => void
  if (useCustomChannel) {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { key?: unknown; value?: unknown } | null
      if (data && data.key === key) {
        onRemoteValue(data.value)
      }
    }
    customChannel?.addEventListener('message', onMessage)
    cleanupChannel = () => {
      customChannel?.removeEventListener('message', onMessage)
      customChannel?.close()
    }
  } else {
    cleanupChannel = subscribeShared(channelName, key, onRemoteValue)
  }

  const persist = (next: T) => {
    const plain = typeof next === 'object' && next !== null ? ($state.snapshot(next) as T) : next
    if (dequal(current, plain)) return
    current = plain
    if (storage) {
      try {
        storage.setItem(key, JSON.stringify(plain))
      } catch {
        // ignore quota or privacy mode errors
      }
    }
    if (useCustomChannel) {
      try {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        customChannel?.postMessage({ key, value: plain })
      } catch {
        // ignore closed channel errors
      }
    } else {
      publishShared(channelName, key, plain, onRemoteValue)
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
      cleanupChannel()
    },
  }
}

export function createPref<K extends PersistedPrefKey>(
  key: K,
  options?: PersistedStateOptions
): PersistedState<PersistedPrefsMap[K]> {
  return createPersistedState<PersistedPrefsMap[K]>(key, PREF_DEFAULTS[key], options)
}
