import { i18n } from '@/i18n/index.svelte'
import type { HealthJSON, Route } from '@/lib/api'
import { normalizeTimestampMs } from '@/lib/format'

export type HomeEventLevel = 'debug' | 'info' | 'warn' | 'error'

interface HomeEventBase {
  uuid: string
  level: HomeEventLevel
  timestamp: string | number
}

export interface HealthHomeEvent extends HomeEventBase {
  category: 'health'
  action: 'service_up' | 'service_down' | (string & {})
  data: Partial<HealthJSON>
}

export interface AclHomeEvent extends HomeEventBase {
  category: 'acl_event'
  action: 'blocked' | (string & {})
  data: { ip?: string; reason?: string }
}

export interface HttpHomeEvent extends HomeEventBase {
  category: 'http_event'
  action: 'blocked' | (string & {})
  data: {
    remote_ip?: string
    request_url?: string
    source?: string
    reason?: string
  }
}

export interface IdleHomeEvent extends HomeEventBase {
  category: 'idle_event'
  action: string
  data: {
    container?: string
    route?: string
    status?: string
    message?: string
    error?: string
  }
}

export interface ProviderHomeEvent extends HomeEventBase {
  category: 'provider_event'
  action: string
  data: {
    provider?: string
    type?: string
    actor?: string
  }
}

export interface PoolProxmoxNodesEvent extends HomeEventBase {
  category: 'pool.proxmox_nodes'
  action: 'added' | 'reloaded'
  data: { name?: string; id?: string }
}

export interface PoolRoutesEvent extends HomeEventBase {
  category: 'pool.http_routes' | 'pool.stream_routes' | 'pool.excluded_routes'
  action: 'added' | 'reloaded'
  data: Partial<Route>
}

export interface PoolRemovedEvent extends HomeEventBase {
  category: `pool.${string}`
  action: 'removed'
  data: { name?: string; display?: string; removed_at?: number | string }
}

export interface GenericHomeEvent extends HomeEventBase {
  category: string
  action: string
  data?: Record<string, unknown> | null
}

export type HomeEvent =
  | HealthHomeEvent
  | AclHomeEvent
  | HttpHomeEvent
  | IdleHomeEvent
  | ProviderHomeEvent
  | PoolProxmoxNodesEvent
  | PoolRoutesEvent
  | PoolRemovedEvent
  | GenericHomeEvent

export type EventTone = 'success' | 'destructive' | 'warning' | 'info' | 'muted'

export interface PresentedHomeEvent {
  title: string
  detail: string
  badge: string
  tone: EventTone
  routeAlias?: string
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : value != null ? String(value) : ''
}

export function parseEventTimestampMs(ts: string | number): number {
  return normalizeTimestampMs(ts)
}

function idleEventSummary(action: string, status?: string, message?: string): string {
  switch (action) {
    case 'starting':
      return i18n.t('home.events.idle.waking')
    case 'ready':
      return i18n.t('home.events.idle.ready')
    case 'napping':
    case 'sleep':
      return status === 'paused'
        ? i18n.t('home.events.idle.paused')
        : i18n.t('home.events.idle.sleep')
    case 'awaken':
      return i18n.t('home.events.idle.awaken')
    case 'waking_dep': {
      if (message) {
        const dep = message.replace(/^Waking dependency:\s*/i, '')
        if (dep !== message) return i18n.t('home.events.idle.wakingDep', { dep })
        return message
      }
      return i18n.t('home.events.idle.wakingDepGeneric')
    }
    case 'dep_ready': {
      if (message) {
        const dep = message.replace(/^Dependency woke:\s*/i, '')
        if (dep !== message) return i18n.t('home.events.idle.depReady', { dep })
        return message
      }
      return i18n.t('home.events.idle.depReadyGeneric')
    }
    case 'container_woke':
      return i18n.t('home.events.idle.containerWoke')
    case 'waiting_ready':
      return i18n.t('home.events.idle.waitingReady')
    case 'error':
    case 'sleep_error':
      return i18n.t('home.events.idle.failed')
    default:
      return message || action.replaceAll('_', ' ')
  }
}

function poolActionLabel(action: string): string {
  if (action === 'added') return i18n.t('home.events.actions.added')
  if (action === 'removed') return i18n.t('home.events.actions.removed')
  if (action === 'reloaded') return i18n.t('home.events.actions.reloaded')
  return action.replaceAll('_', ' ')
}

export function presentHomeEvent(event: HomeEvent): PresentedHomeEvent {
  const data = asRecord(event.data)

  if (event.category === 'health') {
    const name = str(data.name) || 'service'
    const isDown = event.action === 'service_down'
    const isUp = event.action === 'service_up'
    const rawLatency = typeof data.latency === 'number' && Number.isFinite(data.latency) ? data.latency : null
    if (isUp) {
      const upSummary =
        rawLatency !== null && rawLatency > 0
          ? i18n.t('home.events.isUp', { latency: `${Math.round(rawLatency)}ms` })
          : i18n.t('home.events.isUpNoLatency')
      return {
        title: name,
        detail: str(data.detail) && str(data.detail) !== 'OK' ? `${upSummary} · ${str(data.detail)}` : upSummary,
        badge: i18n.t('health.healthy'),
        tone: 'success',
        routeAlias: str(data.name) || undefined,
      }
    }
    if (isDown) {
      const reason = str(data.detail) || str(data.url) || str(data.status)
      return {
        title: name,
        detail: reason || i18n.t('home.events.wentDown'),
        badge: i18n.t('home.events.wentDown'),
        tone: 'destructive',
        routeAlias: str(data.name) || undefined,
      }
    }
    return {
      title: name,
      detail: str(data.detail) || str(data.url) || str(data.status),
      badge: event.action.replaceAll('_', ' '),
      tone: 'info',
      routeAlias: str(data.name) || undefined,
    }
  }

  if (event.category === 'acl_event') {
    const ip = str(data.ip) || 'unknown'
    const reason = str(data.reason)
    return {
      title: ip,
      detail: reason,
      badge: event.action === 'blocked' ? i18n.t('home.events.ipBlocked') : `ACL · ${event.action}`,
      tone: event.action === 'blocked' ? 'destructive' : 'warning',
    }
  }

  if (event.category === 'http_event') {
    const ip = str(data.remote_ip)
    const url = str(data.request_url)
    const source = str(data.source)
    const reason = str(data.reason)
    const blockedPrefix = source ? i18n.t('home.events.blockedBy', { source }) : 'HTTP'
    const detailParts = [
      ip && url ? ip : '',
      url && source ? i18n.t('home.events.toUrl', { url }) : '',
      reason,
    ].filter(Boolean)
    return {
      title: url || ip || 'HTTP',
      detail: detailParts.join(' · '),
      badge: event.action === 'blocked' ? blockedPrefix : `HTTP · ${event.action}`,
      tone: event.action === 'blocked' ? 'destructive' : 'warning',
    }
  }

  if (event.category === 'idle_event') {
    const target = str(data.route) || str(data.container) || 'container'
    const err = str(data.error)
    const summary = idleEventSummary(event.action, str(data.status), str(data.message))
    return {
      title: target,
      detail: err || summary,
      badge: summary,
      tone: err ? 'destructive' : 'info',
      routeAlias: str(data.route) || undefined,
    }
  }

  if (event.category === 'provider_event') {
    const provider = str(data.provider) || 'provider'
    const actor = str(data.actor)
    const type = str(data.type)
    const actionLabel = poolActionLabel(event.action)
    return {
      title: actor || provider,
      detail: [type, actor ? i18n.t('home.events.provider', { provider }) : '']
        .filter(Boolean)
        .join(' · '),
      badge: actionLabel,
      tone: event.level === 'error' ? 'destructive' : event.level === 'warn' ? 'warning' : 'info',
    }
  }

  if (event.category.startsWith('pool.')) {
    const poolName = event.category.slice('pool.'.length)
    const actionLabel = poolActionLabel(event.action)
    if (event.action === 'removed') {
      const title = str(data.display) || str(data.name) || poolName
      const detail =
        str(data.name) && str(data.display) && str(data.name) !== str(data.display)
          ? str(data.name)
          : poolName
      return {
        title,
        detail,
        badge: actionLabel,
        tone: 'warning',
      }
    }

    if (event.category === 'pool.proxmox_nodes') {
      const name = str(data.name) || str(data.id) || 'proxmox'
      return {
        title: name,
        detail: str(data.id) && str(data.id) !== name ? str(data.id) : 'Proxmox',
        badge: actionLabel,
        tone: 'info',
      }
    }

    const routeTypeMap: Record<string, string> = {
      'pool.http_routes': i18n.t('home.events.routeTypes.http'),
      'pool.stream_routes': i18n.t('home.events.routeTypes.stream'),
      'pool.excluded_routes': i18n.t('home.events.routeTypes.excluded'),
    }
    const routeTypeLabel = routeTypeMap[event.category] ?? poolName
    const alias = str(data.alias) || str(data.host) || poolName
    const purl = str(data.purl) || str(data.excluded_reason)
    return {
      title: alias,
      detail: purl || routeTypeLabel,
      badge: actionLabel,
      tone: event.category === 'pool.excluded_routes' ? 'muted' : 'success',
      routeAlias: str(data.alias) || undefined,
    }
  }

  const fallbackTone: EventTone =
    event.level === 'error'
      ? 'destructive'
      : event.level === 'warn'
        ? 'warning'
        : event.level === 'info'
          ? 'info'
          : 'muted'

  const summaryParts = Object.entries(data)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v)}`)

  return {
    title: (event.category || 'event').replaceAll('_', ' '),
    detail: summaryParts.join(' · '),
    badge: (event.action || event.level).replaceAll('_', ' '),
    tone: fallbackTone,
  }
}

export function isHomeEvent(value: unknown): value is HomeEvent {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  const hasValidTs =
    (typeof obj.timestamp === 'number' && Number.isFinite(obj.timestamp)) ||
    (typeof obj.timestamp === 'string' &&
      obj.timestamp.trim().length > 0 &&
      Number.isFinite(Date.parse(obj.timestamp)))
  return (
    typeof obj.uuid === 'string' &&
    obj.uuid.length > 0 &&
    typeof obj.category === 'string' &&
    typeof obj.action === 'string' &&
    hasValidTs
  )
}
