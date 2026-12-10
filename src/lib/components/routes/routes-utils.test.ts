import { describe, expect, it } from 'bun:test'
import type { RouteWithPublicURLs } from '@/lib/api'
import { computeUptimeBarCount, filterRoutesList, normalizeUptimePayload, routeRowKey } from './routes-utils'

describe('routes-utils', () => {
  it('normalizes both record-keyed and array-wrapped uptime payloads', () => {
    const byRecord = normalizeUptimePayload({
      app1: { uptime: 0.99, statuses: [{ timestamp: 1, status: 'healthy', latency: 12 }] },
    })
    expect(byRecord.get('app1')?.uptime).toBe(0.99)
    expect(byRecord.get('app1')?.statuses).toHaveLength(1)

    const byArray = normalizeUptimePayload({
      total: 1,
      data: [{ alias: 'app2', uptime: 1, downtime: 0, idle: 0, avg_latency: 5, current_status: 'healthy', statuses: [] }],
    })
    expect(byArray.get('app2')?.uptime).toBe(1)

    const byStatusMap = normalizeUptimePayload({
      statuses: {
        app3: { status: 'healthy', latency: 8, sleep_in: 0, uptime: 120 },
      },
      timestamp: 1700000000,
    })
    expect(byStatusMap.get('app3')?.current_status).toBe('healthy')
    expect(byStatusMap.get('app3')?.statuses).toHaveLength(1)
    expect(byStatusMap.get('app3')?.statuses[0]?.latency).toBe(8)
  })

  it('computes uptime bar count with floor((width + 2) / 8) and minimum 12', () => {
    expect(computeUptimeBarCount(0)).toBe(12)
    expect(computeUptimeBarCount(80)).toBe(12)
    expect(computeUptimeBarCount(160)).toBe(20)
    expect(computeUptimeBarCount(240)).toBe(30)
  })

  it('filters routes by display settings and fuzzy query', () => {
    const base = {
      alias: 'grafana',
      excluded: false,
      health: { status: 'healthy' },
      homepage: { name: 'Grafana' },
      container: { container_id: 'abc' },
      proxmox: null,
    } as unknown as RouteWithPublicURLs

    const pve = {
      alias: 'pve-box',
      excluded: true,
      health: { status: 'unknown' },
      homepage: { name: 'PVE' },
      container: null,
      proxmox: { node: 'pve1', vmid: 101 },
    } as unknown as RouteWithPublicURLs

    const emptyMap = new Map()
    const all = [base, pve]

    expect(
      filterRoutesList(all, emptyMap, { dockerOnly: true, proxmoxOnly: false, hideUnknown: false, hideExcluded: false, hideUptimebar: false }, '')
    ).toHaveLength(1)

    expect(
      filterRoutesList(all, emptyMap, { dockerOnly: false, proxmoxOnly: true, hideUnknown: false, hideExcluded: false, hideUptimebar: false }, '')
    ).toHaveLength(1)

    expect(
      filterRoutesList(all, emptyMap, { dockerOnly: false, proxmoxOnly: false, hideUnknown: true, hideExcluded: false, hideUptimebar: false }, '')
    ).toHaveLength(1)

    expect(
      filterRoutesList(all, emptyMap, { dockerOnly: false, proxmoxOnly: false, hideUnknown: false, hideExcluded: true, hideUptimebar: false }, '')
    ).toHaveLength(1)

    expect(
      filterRoutesList(all, emptyMap, { dockerOnly: false, proxmoxOnly: false, hideUnknown: false, hideExcluded: false, hideUptimebar: false }, 'graf')
    ).toHaveLength(1)
  })

  it('builds unique row keys even when multiple routes share the same alias', () => {
    const httpRoute = {
      alias: 'app',
      provider: 'docker',
      scheme: 'http',
      agent: '',
      purl: 'app:8080',
      excluded: false,
      container: { container_id: 'aaaa1111' },
    } as unknown as RouteWithPublicURLs

    const streamRoute = {
      ...httpRoute,
      scheme: 'tcp',
      purl: 'app:9000',
    } as unknown as RouteWithPublicURLs

    const excludedDup = {
      ...httpRoute,
      excluded: true,
      container: { container_id: 'bbbb2222' },
    } as unknown as RouteWithPublicURLs

    const keys = [httpRoute, streamRoute, excludedDup, httpRoute].map((r, idx) => routeRowKey(r, idx))
    expect(new Set(keys).size).toBe(4)
  })
})

