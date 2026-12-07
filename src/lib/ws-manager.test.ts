import { describe, expect, test } from 'bun:test'
import {
  type WebSocketLike,
  WebSocketManager,
  buildWebSocketKey,
  buildWebSocketUrl,
  computeBackoffMs,
} from './ws-manager.svelte'

class MockSocket implements WebSocketLike {
  readyState = 0
  sent: string[] = []
  closedWith: { code?: number; reason?: string } | null = null
  #listeners = new Map<string, Set<(event: unknown) => void>>()

  constructor(
    public readonly url: string,
    public readonly protocols?: string[]
  ) {}

  addEventListener(type: string, listener: (event: never) => void): void {
    let set = this.#listeners.get(type)
    if (!set) {
      set = new Set()
      this.#listeners.set(type, set)
    }
    set.add(listener as (event: unknown) => void)
  }

  removeEventListener(type: string, listener: (event: never) => void): void {
    this.#listeners.get(type)?.delete(listener as (event: unknown) => void)
  }

  #emit(type: string, event: unknown): void {
    for (const fn of this.#listeners.get(type) ?? []) {
      fn(event)
    }
  }

  send(data: string): void {
    this.sent.push(data)
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3
    this.closedWith = { code, reason }
    this.#emit('close', { code: code ?? 1000, reason: reason ?? '' } as CloseEvent)
  }

  triggerOpen(): void {
    this.readyState = 1
    this.#emit('open', new Event('open'))
  }

  triggerMessage(data: string): void {
    this.#emit('message', { data } as MessageEvent)
  }

  triggerUnexpectedClose(code = 1006): void {
    this.readyState = 3
    this.#emit('close', { code, reason: 'abnormal' } as CloseEvent)
  }
}

describe('ws-manager', () => {
  test('builds ws/wss URLs with repeated query params and canonical keys', () => {
    expect(
      buildWebSocketUrl(
        '/proxmox/tail',
        { node: 'pve', file: ['/a.log', '/b.log'], limit: 100 },
        { protocol: 'https:', host: 'proxy.example.com' }
      )
    ).toBe('wss://proxy.example.com/api/v1/proxmox/tail?file=%2Fa.log&file=%2Fb.log&limit=100&node=pve')

    expect(
      buildWebSocketKey('/proxmox/tail', { b: '2', a: '1' })
    ).toBe(buildWebSocketKey('proxmox/tail', { a: '1', b: '2' }))
  })

  test('computes exponential backoff capped at 3000ms', () => {
    expect(computeBackoffMs(1)).toBe(500)
    expect(computeBackoffMs(2)).toBe(1000)
    expect(computeBackoffMs(3)).toBe(2000)
    expect(computeBackoffMs(4)).toBe(3000)
    expect(computeBackoffMs(10)).toBe(3000)
  })

  test('ref-counts shared subscriptions, deduplicates JSON payloads, and passes CSRF subprotocol', () => {
    const sockets: MockSocket[] = []
    const mgr = new WebSocketManager({
      webSocketFactory: (url, protocols) => {
        const s = new MockSocket(url, protocols)
        sockets.push(s)
        return s
      },
      getLocation: () => ({ protocol: 'http:', host: '127.0.0.1:8888' }),
      getProtocols: () => ['csrf.tok123'],
      pingIntervalMs: 60_000,
    })

    const receivedA: unknown[] = []
    const receivedB: unknown[] = []

    const subA = mgr.subscribe({
      endpoint: '/health',
      deduplicate: true,
      onMessage: (d) => receivedA.push(d),
    })
    const subB = mgr.subscribe({
      endpoint: '/health',
      deduplicate: false,
      onMessage: (d) => receivedB.push(d),
    })

    expect(sockets).toHaveLength(1)
    expect(sockets[0]?.protocols).toEqual(['csrf.tok123'])
    expect(mgr.status).toBe('reconnecting')

    sockets[0]?.triggerOpen()
    expect(mgr.status).toBe('connected')

    sockets[0]?.triggerMessage('pong')
    sockets[0]?.triggerMessage(JSON.stringify({ app: { status: 'healthy' } }))
    sockets[0]?.triggerMessage(JSON.stringify({ app: { status: 'healthy' } }))

    expect(receivedA).toHaveLength(1)
    expect(receivedB).toHaveLength(2)

    subA.unsubscribe()
    expect(mgr.activeConnectionCount).toBe(1)
    expect(sockets[0]?.closedWith).toBeNull()

    subB.unsubscribe()
    expect(mgr.activeConnectionCount).toBe(0)
    expect(sockets[0]?.closedWith?.code).toBe(1000)
    mgr.destroy()
  })

  test('sends heartbeat ping, closes on pong timeout, probes session on unexpected close, and reconnects', async () => {
    const sockets: MockSocket[] = []
    const probes: { code: number; shouldConnect: boolean }[] = []

    const mgr = new WebSocketManager({
      webSocketFactory: (url, protocols) => {
        const s = new MockSocket(url, protocols)
        sockets.push(s)
        return s
      },
      getLocation: () => ({ protocol: 'http:', host: 'localhost' }),
      onUnexpectedClose: (code, shouldConnect) => {
        probes.push({ code, shouldConnect })
      },
      pingIntervalMs: 15,
      pongTimeoutMs: 20,
      backoffBaseMs: 25,
      backoffMaxMs: 50,
    })

    const sub = mgr.subscribe({
      endpoint: '/events',
      deduplicate: false,
      onMessage: () => {},
    })

    sockets[0]?.triggerOpen()
    expect(mgr.status).toBe('connected')

    await new Promise((r) => setTimeout(r, 85))

    expect(sockets[0]?.sent).toContain('ping')
    expect(sockets[0]?.closedWith?.code).toBe(4000)
    expect(probes.length).toBeGreaterThanOrEqual(1)
    expect(probes[0]).toEqual({ code: 4000, shouldConnect: true })
    expect(sockets.length).toBeGreaterThanOrEqual(2)

    sub.unsubscribe()
    mgr.destroy()
  })

  test('reconnectAll reopens all active connections immediately', () => {
    const sockets: MockSocket[] = []
    const mgr = new WebSocketManager({
      webSocketFactory: (url, protocols) => {
        const s = new MockSocket(url, protocols)
        sockets.push(s)
        return s
      },
      getLocation: () => ({ protocol: 'http:', host: 'localhost' }),
      pingIntervalMs: 60_000,
    })

    const sub = mgr.subscribe({ endpoint: '/stats', onMessage: () => {} })
    expect(sockets).toHaveLength(1)

    mgr.reconnectAll()
    expect(sockets).toHaveLength(2)

    sub.unsubscribe()
    expect(mgr.status).toBe('idle')
    mgr.destroy()
  })

  test('starts idle with no connections and transitions to offline after >= 3 reconnect attempts', async () => {
    const sockets: MockSocket[] = []
    const mgr = new WebSocketManager({
      webSocketFactory: (url, protocols) => {
        const s = new MockSocket(url, protocols)
        sockets.push(s)
        return s
      },
      getLocation: () => ({ protocol: 'http:', host: 'localhost' }),
      onUnexpectedClose: () => {},
      pingIntervalMs: 60_000,
      backoffBaseMs: 5,
      backoffMaxMs: 10,
    })

    expect(mgr.status).toBe('idle')
    const sub = mgr.subscribe({ endpoint: '/health', onMessage: () => {} })
    expect(mgr.status).toBe('reconnecting')

    sockets[0]?.triggerUnexpectedClose()
    expect(mgr.status).toBe('reconnecting')

    await new Promise((r) => setTimeout(r, 15))
    sockets[1]?.triggerUnexpectedClose()
    expect(mgr.status).toBe('reconnecting')

    await new Promise((r) => setTimeout(r, 15))
    sockets[2]?.triggerUnexpectedClose()
    expect(mgr.status).toBe('offline')

    sub.unsubscribe()
    expect(mgr.status).toBe('idle')
    mgr.destroy()
  })
})
