import { describe, expect, it } from 'bun:test'
import { isHomeEvent, parseEventTimestampMs, presentHomeEvent, type HomeEvent } from './events'

describe('presentHomeEvent', () => {
  it('handles health service_up with latency and service_down', () => {
    const up = presentHomeEvent({
      uuid: '1',
      level: 'info',
      timestamp: '2026-12-06T11:00:00Z',
      category: 'health',
      action: 'service_up',
      data: { name: 'grafana', url: 'http://10.0.0.2:3000', detail: 'OK', latency: 12 },
    })
    expect(up.tone).toBe('success')
    expect(up.title).toBe('grafana')
    expect(up.detail).toContain('12ms')
    expect(up.badge).toBe('Healthy')
    expect(up.routeAlias).toBe('grafana')

    const down = presentHomeEvent({
      uuid: '2',
      level: 'error',
      timestamp: 1700000001,
      category: 'health',
      action: 'service_down',
      data: { name: 'grafana', detail: 'connection refused' },
    })
    expect(down.tone).toBe('destructive')
    expect(down.detail).toBe('connection refused')
  })

  it('handles acl_event and http_event', () => {
    const acl = presentHomeEvent({
      uuid: '3',
      level: 'warn',
      timestamp: 1700000002,
      category: 'acl_event',
      action: 'blocked',
      data: { ip: '1.2.3.4', reason: 'country blocked' },
    })
    expect(acl.tone).toBe('destructive')
    expect(acl.title).toBe('1.2.3.4')
    expect(acl.detail).toBe('country blocked')

    const http = presentHomeEvent({
      uuid: '4',
      level: 'warn',
      timestamp: 1700000003,
      category: 'http_event',
      action: 'blocked',
      data: { remote_ip: '5.6.7.8', request_url: '/admin', source: 'rule', reason: 'forbidden' },
    })
    expect(http.tone).toBe('destructive')
    expect(http.title).toBe('/admin')
    expect(http.detail).toContain('5.6.7.8')
    expect(http.detail).toContain('forbidden')
  })

  it('handles idle_event localized summaries and destructive on error', () => {
    const ok = presentHomeEvent({
      uuid: '5',
      level: 'info',
      timestamp: 1700000004,
      category: 'idle_event',
      action: 'waking_dep',
      data: { container: 'jellyfin', route: 'jellyfin', message: 'Waking dependency: postgres' },
    })
    expect(ok.tone).toBe('info')
    expect(ok.badge).toBe('is waking postgres')
    expect(ok.routeAlias).toBe('jellyfin')

    const err = presentHomeEvent({
      uuid: '6',
      level: 'error',
      timestamp: 1700000005,
      category: 'idle_event',
      action: 'wake',
      data: { container: 'jellyfin', error: 'timeout' },
    })
    expect(err.tone).toBe('destructive')
    expect(err.detail).toBe('timeout')
  })

  it('handles provider_event and pool.* events', () => {
    const prov = presentHomeEvent({
      uuid: '7',
      level: 'info',
      timestamp: 1700000006,
      category: 'provider_event',
      action: 'reloaded',
      data: { provider: 'docker', type: 'container', actor: 'nginx' },
    })
    expect(prov.title).toBe('nginx')
    expect(prov.detail).toContain('container')
    expect(prov.detail).toContain('docker')
    expect(prov.badge).toBe('reloaded')

    const pve = presentHomeEvent({
      uuid: '8',
      level: 'info',
      timestamp: 1700000007,
      category: 'pool.proxmox_nodes',
      action: 'added',
      data: { name: 'pve1', id: 'node-1' },
    })
    expect(pve.title).toBe('pve1')
    expect(pve.detail).toBe('node-1')

    const route = presentHomeEvent({
      uuid: '9',
      level: 'info',
      timestamp: 1700000008,
      category: 'pool.http_routes',
      action: 'reloaded',
      data: { alias: 'api', purl: 'http://10.0.0.5:8080' },
    })
    expect(route.title).toBe('api')
    expect(route.tone).toBe('success')
    expect(route.routeAlias).toBe('api')

    const removed = presentHomeEvent({
      uuid: '10',
      level: 'info',
      timestamp: 1700000009,
      category: 'pool.stream_routes',
      action: 'removed',
      data: { name: 'ssh', display: 'SSH Tunnel', removed_at: 1700000009 },
    })
    expect(removed.title).toBe('SSH Tunnel')
    expect(removed.badge).toBe('removed')
    expect(removed.tone).toBe('warning')
  })

  it('validates HomeEvent shape with both RFC3339 string and numeric timestamps', () => {
    const rfcEvent: HomeEvent = {
      uuid: 'abc-rfc',
      level: 'info',
      timestamp: '2026-12-06T11:30:00Z',
      category: 'health',
      action: 'service_up',
      data: {},
    }
    const valid: HomeEvent = {
      uuid: 'abc',
      level: 'info',
      timestamp: 123,
      category: 'health',
      action: 'service_up',
      data: {},
    }
    expect(isHomeEvent(rfcEvent)).toBe(true)
    expect(isHomeEvent(valid)).toBe(true)
    expect(parseEventTimestampMs('2026-12-06T11:30:00Z')).toBe(Date.parse('2026-12-06T11:30:00Z'))
    expect(isHomeEvent({ uuid: 'x', category: 'a', action: 'b', timestamp: 'not-a-timestamp' })).toBe(
      false
    )
    expect(isHomeEvent({ uuid: '', category: 'a', action: 'b', timestamp: 1 })).toBe(false)
    expect(isHomeEvent(null)).toBe(false)
  })
})

