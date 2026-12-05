import type { HealthJSON, Route } from '@/lib/api'

export type HomeEventLevel = 'debug' | 'info' | 'warn' | 'error'

interface HomeEventBase {
  uuid: string
  level: HomeEventLevel
  timestamp: number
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

export function presentHomeEvent(event: HomeEvent): PresentedHomeEvent {
  const data = asRecord(event.data)

  if (event.category === 'health') {
    const name = str(data.name) || 'service'
    const isDown = event.action === 'service_down'
    const detail = str(data.detail) || str(data.url) || str(data.status)
    return {
      title: name,
      detail,
      badge: event.action,
      tone: isDown ? 'destructive' : event.action === 'service_up' ? 'success' : 'info',
      routeAlias: str(data.name) || undefined,
    }
  }

  if (event.category === 'acl_event') {
    const ip = str(data.ip) || 'unknown'
    const reason = str(data.reason)
    return {
      title: ip,
      detail: reason,
      badge: `ACL · ${event.action}`,
      tone: event.action === 'blocked' ? 'destructive' : 'warning',
    }
  }

  if (event.category === 'http_event') {
    const ip = str(data.remote_ip)
    const url = str(data.request_url)
    const source = str(data.source)
    const reason = str(data.reason)
    const detailParts = [source, reason].filter(Boolean)
    return {
      title: url || ip || 'HTTP',
      detail: [ip && url ? ip : '', ...detailParts].filter(Boolean).join(' · '),
      badge: `HTTP · ${event.action}`,
      tone: event.action === 'blocked' ? 'destructive' : 'warning',
    }
  }

  if (event.category === 'idle_event') {
    const target = str(data.route) || str(data.container) || 'container'
    const err = str(data.error)
    const msg = str(data.message) || str(data.status)
    const detail = err || msg
    return {
      title: target,
      detail,
      badge: event.action,
      tone: err ? 'destructive' : 'info',
      routeAlias: str(data.route) || undefined,
    }
  }

  if (event.category === 'provider_event') {
    const provider = str(data.provider) || 'provider'
    const actor = str(data.actor)
    const type = str(data.type)
    return {
      title: provider,
      detail: [type, actor].filter(Boolean).join(' · '),
      badge: event.action,
      tone: event.level === 'error' ? 'destructive' : event.level === 'warn' ? 'warning' : 'info',
    }
  }

  if (event.category.startsWith('pool.')) {
    const poolName = event.category.slice('pool.'.length)
    if (event.action === 'removed') {
      const title = str(data.display) || str(data.name) || poolName
      const detail =
        str(data.name) && str(data.display) && str(data.name) !== str(data.display)
          ? str(data.name)
          : poolName
      return {
        title,
        detail,
        badge: 'removed',
        tone: 'warning',
      }
    }

    if (event.category === 'pool.proxmox_nodes') {
      const name = str(data.name) || str(data.id) || 'proxmox'
      return {
        title: name,
        detail: str(data.id) && str(data.id) !== name ? str(data.id) : 'Proxmox node',
        badge: event.action,
        tone: 'info',
      }
    }

    const alias = str(data.alias) || str(data.host) || poolName
    const purl = str(data.purl) || str(data.excluded_reason)
    return {
      title: alias,
      detail: purl || poolName,
      badge: event.action,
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

  return {
    title: event.category || 'event',
    detail: Object.keys(data).length > 0 ? JSON.stringify(data) : '',
    badge: event.action || event.level,
    tone: fallbackTone,
  }
}

export function isHomeEvent(value: unknown): value is HomeEvent {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    typeof obj.uuid === 'string' &&
    obj.uuid.length > 0 &&
    typeof obj.category === 'string' &&
    typeof obj.action === 'string' &&
    typeof obj.timestamp === 'number'
  )
}
