import type {
  HealthInfoWithoutDetail,
  RouteStatus,
  RouteUptimeAggregate,
  RouteWithPublicURLs,
} from '@/lib/api'
import type { RoutesDisplaySettings } from '@/lib/persisted.svelte'
import { fuzzyMatch } from '@/lib/match'

export const UPTIME_PERIODS = ['5m', '15m', '1h', '1d', '1mo'] as const
export type RoutesUptimePeriod = (typeof UPTIME_PERIODS)[number]

export function normalizeUptimePayload(
  payload: unknown
): Map<string, RouteUptimeAggregate> {
  const map = new Map<string, RouteUptimeAggregate>()
  if (!payload || typeof payload !== 'object') return map

  const obj = payload as Record<string, unknown>
  if (Array.isArray(obj.data)) {
    for (const item of obj.data) {
      if (item && typeof item === 'object' && typeof (item as RouteUptimeAggregate).alias === 'string') {
        const agg = item as RouteUptimeAggregate
        map.set(agg.alias, {
          ...agg,
          statuses: Array.isArray(agg.statuses) ? agg.statuses : [],
        })
      }
    }
    return map
  }

  // Fallback for un-periodized StatusByAlias payload: { statuses: Record<alias, HealthInfoWithoutDetail>, timestamp }
  if (obj.statuses && typeof obj.statuses === 'object' && !Array.isArray(obj.statuses)) {
    const ts = typeof obj.timestamp === 'number' ? obj.timestamp : 0
    for (const [alias, raw] of Object.entries(obj.statuses as Record<string, unknown>)) {
      if (!raw || typeof raw !== 'object') continue
      const info = raw as Partial<HealthInfoWithoutDetail>
      const status = info.status ?? 'unknown'
      const latency = typeof info.latency === 'number' ? info.latency : 0
      map.set(alias, {
        alias,
        uptime: status === 'healthy' ? 1 : 0,
        downtime: status === 'unhealthy' || status === 'error' ? 1 : 0,
        idle: status === 'napping' ? 1 : 0,
        avg_latency: latency,
        current_status: status === 'error' ? 'unhealthy' : status,
        statuses: [{ timestamp: ts, status: status === 'error' ? 'unhealthy' : status, latency }],
      })
    }
    return map
  }

  for (const [alias, raw] of Object.entries(obj)) {
    if (!raw || typeof raw !== 'object') continue
    const rec = raw as Partial<RouteUptimeAggregate>
    if (typeof rec.uptime !== 'number' && !Array.isArray(rec.statuses)) continue
    map.set(alias, {
      alias: typeof rec.alias === 'string' && rec.alias ? rec.alias : alias,
      uptime: typeof rec.uptime === 'number' ? rec.uptime : 0,
      downtime: typeof rec.downtime === 'number' ? rec.downtime : 0,
      idle: typeof rec.idle === 'number' ? rec.idle : 0,
      avg_latency: typeof rec.avg_latency === 'number' ? rec.avg_latency : 0,
      current_status: rec.current_status ?? 'unknown',
      statuses: Array.isArray(rec.statuses) ? (rec.statuses as RouteStatus[]) : [],
    })
  }
  return map
}

export function computeUptimeBarCount(width: number): number {
  if (!Number.isFinite(width) || width <= 0) return 12
  return Math.max(12, Math.floor((width + 2) / 8))
}

/**
 * Stable unique key for a route row in keyed `{#each}` blocks.
 *
 * `/api/v1/route/list` can emit multiple entries sharing the same `alias`
 * (load-balanced targets, excluded containers, or HTTP + stream routes).
 * Keying solely by `alias` triggers Svelte 5's `each_key_duplicate` error.
 */
export function routeRowKey(route: RouteWithPublicURLs, idx: number): string {
  return [
    route.provider ?? '',
    route.alias,
    route.scheme,
    route.agent ?? '',
    route.container?.container_id ?? '',
    route.purl ?? '',
    route.lurl ?? '',
    route.excluded ? '1' : '0',
    String(idx),
  ].join('|')
}

export function filterRoutesList(
  routes: RouteWithPublicURLs[],
  uptimeByAlias: ReadonlyMap<string, RouteUptimeAggregate>,
  settings: RoutesDisplaySettings,
  query: string
): RouteWithPublicURLs[] {
  const q = query.trim()
  return routes.filter((route) => {
    if (settings.dockerOnly && !route.container?.container_id) return false
    if (settings.proxmoxOnly && !route.proxmox?.node) return false
    if (settings.hideExcluded && route.excluded) return false
    if (settings.hideUnknown) {
      const status = route.health?.status ?? uptimeByAlias.get(route.alias)?.current_status ?? 'unknown'
      if (status === 'unknown') return false
    }
    if (q) {
      const displayName = route.homepage?.name?.trim() || ''
      if (!fuzzyMatch(q, route.alias) && !(displayName && fuzzyMatch(q, displayName))) {
        return false
      }
    }
    return true
  })
}

