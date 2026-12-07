import { dequal } from 'dequal'
import { getCSRFWebSocketProtocols } from './csrf'
import { handleUnexpectedWebSocketClose } from './session-recovery'

export type WSConnectionStatus = 'idle' | 'connected' | 'reconnecting' | 'offline'

export type WSQueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | (string | number | boolean)[]

export type WSQueryParams = Record<string, WSQueryValue>

export interface WSSubscribeOptions<T = unknown> {
  endpoint: string
  query?: WSQueryParams
  format?: 'json' | 'text'
  deduplicate?: boolean
  onMessage: (data: T) => void
  onError?: (error: Event) => void
  onOpen?: () => void
  onClose?: (event: CloseEvent) => void
}

export interface WSSubscription {
  unsubscribe: () => void
  send: (payload: string) => boolean
  reconnect: () => void
}

export interface WebSocketLike {
  readonly readyState: number
  send: (data: string) => void
  close: (code?: number, reason?: string) => void
  addEventListener: {
    (type: 'open', listener: (event: Event) => void): void
    (type: 'message', listener: (event: MessageEvent) => void): void
    (type: 'error', listener: (event: Event) => void): void
    (type: 'close', listener: (event: CloseEvent) => void): void
  }
  removeEventListener: {
    (type: 'open', listener: (event: Event) => void): void
    (type: 'message', listener: (event: MessageEvent) => void): void
    (type: 'error', listener: (event: Event) => void): void
    (type: 'close', listener: (event: CloseEvent) => void): void
  }
}

export interface WebSocketManagerConfig {
  webSocketFactory?: (url: string, protocols?: string[]) => WebSocketLike
  getLocation?: () => { protocol: string; host: string } | undefined
  getProtocols?: () => string[] | undefined
  onUnexpectedClose?: (code: number, shouldConnect: boolean) => void
  pingIntervalMs?: number
  pongTimeoutMs?: number
  backoffBaseMs?: number
  backoffMaxMs?: number
}

const WS_OPEN = 1

export function normalizeEndpoint(endpoint: string): string {
  return endpoint.startsWith('/') ? endpoint : `/${endpoint}`
}

export function buildQueryParams(query?: WSQueryParams): URLSearchParams {
  const params = new URLSearchParams()
  if (!query) return params

  const sortedKeys = Object.keys(query).toSorted()
  for (const key of sortedKeys) {
    const value = query[key]
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, String(item))
      }
    } else {
      params.append(key, String(value))
    }
  }
  return params
}

export function buildWebSocketKey(
  endpoint: string,
  query?: WSQueryParams,
  format: 'json' | 'text' = 'json'
): string {
  const normEndpoint = normalizeEndpoint(endpoint)
  const qs = buildQueryParams(query).toString()
  return qs ? `${format}:${normEndpoint}?${qs}` : `${format}:${normEndpoint}`
}

export function buildWebSocketUrl(
  endpoint: string,
  query?: WSQueryParams,
  locationLike?: { protocol: string; host: string }
): string {
  const loc =
    locationLike ??
    (typeof window !== 'undefined'
      ? { protocol: window.location.protocol, host: window.location.host }
      : { protocol: 'http:', host: 'localhost' })

  const protocol = loc.protocol === 'https:' ? 'wss:' : 'ws:'
  const normEndpoint = normalizeEndpoint(endpoint)
  const qs = buildQueryParams(query).toString()
  return `${protocol}//${loc.host}/api/v1${normEndpoint}${qs ? `?${qs}` : ''}`
}

export function computeBackoffMs(attempt: number, baseMs = 500, maxMs = 3000): number {
  const safeAttempt = Math.max(1, attempt)
  return Math.min(baseMs * 2 ** (safeAttempt - 1), maxMs)
}

interface SubscriberEntry {
  deduplicate: boolean
  lastValue: unknown
  hasLastValue: boolean
  onMessage: (data: unknown) => void
  onError?: (error: Event) => void
  onOpen?: () => void
  onClose?: (event: CloseEvent) => void
}

interface ManagedConnection {
  key: string
  endpoint: string
  query?: WSQueryParams
  format: 'json' | 'text'
  subscribers: Set<SubscriberEntry>
  socket: WebSocketLike | null
  detachSocketListeners: (() => void) | null
  status: WSConnectionStatus
  shouldConnect: boolean
  reconnectAttempt: number
  reconnectTimer: ReturnType<typeof setTimeout> | null
  pingTimer: ReturnType<typeof setInterval> | null
  pongTimer: ReturnType<typeof setTimeout> | null
  lastPayload: unknown
  hasLastPayload: boolean
}

export class WebSocketManager {
  #connections = new Map<string, ManagedConnection>()
  #status = $state<WSConnectionStatus>('idle')
  #activeCount = $state(0)
  #config: Required<
    Pick<
      WebSocketManagerConfig,
      'pingIntervalMs' | 'pongTimeoutMs' | 'backoffBaseMs' | 'backoffMaxMs'
    >
  > &
    Omit<
      WebSocketManagerConfig,
      'pingIntervalMs' | 'pongTimeoutMs' | 'backoffBaseMs' | 'backoffMaxMs'
    >

  constructor(config: WebSocketManagerConfig = {}) {
    this.#config = {
      ...config,
      pingIntervalMs: config.pingIntervalMs ?? 2000,
      pongTimeoutMs: config.pongTimeoutMs ?? 8000,
      backoffBaseMs: config.backoffBaseMs ?? 500,
      backoffMaxMs: config.backoffMaxMs ?? 3000,
    }
  }

  get status(): WSConnectionStatus {
    return this.#status
  }

  get activeConnectionCount(): number {
    return this.#activeCount
  }

  subscribe<T = unknown>(options: WSSubscribeOptions<T>): WSSubscription {
    const format = options.format ?? 'json'
    const deduplicate = options.deduplicate ?? true
    const key = buildWebSocketKey(options.endpoint, options.query, format)

    let conn = this.#connections.get(key)
    const subscriber: SubscriberEntry = {
      deduplicate,
      lastValue: undefined,
      hasLastValue: false,
      onMessage: options.onMessage as (data: unknown) => void,
      onError: options.onError,
      onOpen: options.onOpen,
      onClose: options.onClose,
    }

    if (!conn) {
      conn = {
        key,
        endpoint: normalizeEndpoint(options.endpoint),
        query: options.query,
        format,
        subscribers: new Set([subscriber]),
        socket: null,
        detachSocketListeners: null,
        status: 'reconnecting',
        shouldConnect: true,
        reconnectAttempt: 0,
        reconnectTimer: null,
        pingTimer: null,
        pongTimer: null,
        lastPayload: undefined,
        hasLastPayload: false,
      }
      this.#connections.set(key, conn)
      this.#syncGlobalStatus()
      this.#openConnection(conn)
    } else {
      conn.subscribers.add(subscriber)
      if (conn.status === 'connected') {
        subscriber.onOpen?.()
        if (deduplicate && conn.hasLastPayload) {
          subscriber.hasLastValue = true
          subscriber.lastValue = conn.lastPayload
          subscriber.onMessage(conn.lastPayload)
        }
      }
    }

    const managedConn = conn
    let unsubscribed = false

    return {
      unsubscribe: () => {
        if (unsubscribed) return
        unsubscribed = true
        managedConn.subscribers.delete(subscriber)
        if (managedConn.subscribers.size === 0) {
          this.#teardownConnection(managedConn)
          this.#connections.delete(key)
          this.#syncGlobalStatus()
        }
      },
      send: (payload: string) => {
        if (managedConn.socket && managedConn.socket.readyState === WS_OPEN) {
          managedConn.socket.send(payload)
          return true
        }
        return false
      },
      reconnect: () => {
        if (!managedConn.shouldConnect) return
        managedConn.reconnectAttempt = 0
        this.#clearTimers(managedConn)
        this.#closeSocketSilently(managedConn)
        this.#openConnection(managedConn)
      },
    }
  }

  reconnectAll(): void {
    for (const conn of this.#connections.values()) {
      if (!conn.shouldConnect) continue
      conn.reconnectAttempt = 0
      this.#clearTimers(conn)
      this.#closeSocketSilently(conn)
      this.#openConnection(conn)
    }
  }

  destroy(): void {
    for (const conn of this.#connections.values()) {
      this.#teardownConnection(conn)
    }
    this.#connections.clear()
    this.#syncGlobalStatus()
  }

  #openConnection(conn: ManagedConnection): void {
    if (!conn.shouldConnect) return

    const url = buildWebSocketUrl(conn.endpoint, conn.query, this.#config.getLocation?.())
    const protocols = this.#config.getProtocols
      ? this.#config.getProtocols()
      : getCSRFWebSocketProtocols()

    const factory =
      this.#config.webSocketFactory ??
      ((targetUrl: string, protos?: string[]) =>
        protos ? new WebSocket(targetUrl, protos) : new WebSocket(targetUrl))

    let socket: WebSocketLike
    try {
      socket = factory(url, protocols)
    } catch {
      conn.status = 'offline'
      this.#syncGlobalStatus()
      this.#scheduleReconnect(conn)
      return
    }

    conn.socket = socket

    const onOpen = () => {
      if (conn.socket !== socket || !conn.shouldConnect) return
      conn.reconnectAttempt = 0
      conn.status = 'connected'
      this.#syncGlobalStatus()
      this.#startHeartbeat(conn)
      for (const sub of conn.subscribers) {
        sub.onOpen?.()
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (conn.socket !== socket || !conn.shouldConnect) return
      const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '')

      if (raw === 'pong') {
        this.#clearPongTimeout(conn)
        return
      }

      let parsed: unknown = raw
      if (conn.format === 'json') {
        try {
          parsed = JSON.parse(raw)
        } catch {
          return
        }
      }

      conn.lastPayload = parsed
      conn.hasLastPayload = true

      for (const sub of conn.subscribers) {
        if (sub.deduplicate && sub.hasLastValue && dequal(sub.lastValue, parsed)) {
          continue
        }
        sub.lastValue = parsed
        sub.hasLastValue = true
        sub.onMessage(parsed)
      }
    }

    const onError = (event: Event) => {
      if (conn.socket !== socket || !conn.shouldConnect) return
      for (const sub of conn.subscribers) {
        sub.onError?.(event)
      }
    }

    const onClose = (event: CloseEvent) => {
      if (conn.socket !== socket) return
      conn.detachSocketListeners?.()
      conn.detachSocketListeners = null
      conn.socket = null
      this.#clearTimers(conn)

      for (const sub of conn.subscribers) {
        sub.onClose?.(event)
      }

      if (!conn.shouldConnect) {
        return
      }

      if (event.code !== 1000) {
        if (this.#config.onUnexpectedClose) {
          this.#config.onUnexpectedClose(event.code, conn.shouldConnect)
        } else {
          handleUnexpectedWebSocketClose(event.code, conn.shouldConnect)
        }
      }

      this.#scheduleReconnect(conn)
    }

    socket.addEventListener('open', onOpen)
    socket.addEventListener('message', onMessage)
    socket.addEventListener('error', onError)
    socket.addEventListener('close', onClose)

    conn.detachSocketListeners = () => {
      socket.removeEventListener('open', onOpen)
      socket.removeEventListener('message', onMessage)
      socket.removeEventListener('error', onError)
      socket.removeEventListener('close', onClose)
    }
  }

  #startHeartbeat(conn: ManagedConnection): void {
    this.#clearHeartbeatTimers(conn)
    conn.pingTimer = setInterval(() => {
      if (!conn.socket || conn.socket.readyState !== WS_OPEN) return
      try {
        conn.socket.send('ping')
      } catch {
        return
      }
      if (!conn.pongTimer) {
        conn.pongTimer = setTimeout(() => {
          conn.pongTimer = null
          if (!conn.socket) return
          const staleSocket = conn.socket
          staleSocket.close(4000, 'pong timeout')
        }, this.#config.pongTimeoutMs)
      }
    }, this.#config.pingIntervalMs)
  }

  #scheduleReconnect(conn: ManagedConnection): void {
    if (!conn.shouldConnect) return
    if (conn.reconnectTimer) {
      clearTimeout(conn.reconnectTimer)
    }
    conn.reconnectAttempt += 1
    const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    conn.status = browserOffline || conn.reconnectAttempt >= 3 ? 'offline' : 'reconnecting'
    this.#syncGlobalStatus()
    const delay = computeBackoffMs(
      conn.reconnectAttempt,
      this.#config.backoffBaseMs,
      this.#config.backoffMaxMs
    )
    conn.reconnectTimer = setTimeout(() => {
      conn.reconnectTimer = null
      this.#openConnection(conn)
    }, delay)
  }

  #clearPongTimeout(conn: ManagedConnection): void {
    if (conn.pongTimer) {
      clearTimeout(conn.pongTimer)
      conn.pongTimer = null
    }
  }

  #clearHeartbeatTimers(conn: ManagedConnection): void {
    if (conn.pingTimer) {
      clearInterval(conn.pingTimer)
      conn.pingTimer = null
    }
    this.#clearPongTimeout(conn)
  }

  #clearTimers(conn: ManagedConnection): void {
    this.#clearHeartbeatTimers(conn)
    if (conn.reconnectTimer) {
      clearTimeout(conn.reconnectTimer)
      conn.reconnectTimer = null
    }
  }

  #closeSocketSilently(conn: ManagedConnection): void {
    const socket = conn.socket
    if (!socket) return
    conn.socket = null
    conn.detachSocketListeners?.()
    conn.detachSocketListeners = null
    try {
      socket.close(1000, 'client closed')
    } catch {
      // ignore close errors
    }
  }

  #teardownConnection(conn: ManagedConnection): void {
    conn.shouldConnect = false
    this.#clearTimers(conn)
    this.#closeSocketSilently(conn)
  }

  #syncGlobalStatus(): void {
    this.#activeCount = this.#connections.size
    if (this.#connections.size === 0) {
      this.#status = 'idle'
      return
    }
    let hasOffline = false
    let hasReconnecting = false
    for (const conn of this.#connections.values()) {
      if (conn.status === 'offline') hasOffline = true
      if (conn.status === 'reconnecting') hasReconnecting = true
    }
    if (hasOffline) {
      this.#status = 'offline'
    } else if (hasReconnecting) {
      this.#status = 'reconnecting'
    } else {
      this.#status = 'connected'
    }
  }
}

export const wsManager = new WebSocketManager()
