import { Activity, Box, FileQuestionMark, Moon, RouteIcon, Shield } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/components/i18n'
import { useWebSocketApi } from '@/hooks/websocket'
import type { Event as ApiEvent, EventsLevel, HealthJSON, Route } from '@/lib/api'
import { formatRelTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import {
  createBufferedPrependListUpdater,
  type BufferedPrependListUpdater,
} from './event-list-buffer'
import { store } from './store'

export { EventsList, EventsWatcher }

type PoolAction = 'added' | 'removed' | 'reloaded'
type RemovedPoolData = { name: string; display: string; removed_at: string }

type EventCommon = {
  level: EventsLevel
  timestamp: string
  uuid: string
  action: string
}

type HomeEvent = EventCommon &
  (
    | {
        category: 'health'
        action: 'service_down' | 'service_up'
        data: HealthJSON
      }
    | {
        category: 'acl_event'
        action: 'blocked'
        data: { ip: string; reason: string }
      }
    | {
        category: 'http_event'
        action: 'blocked'
        data: {
          remote_ip: string
          request_url: string
          source: string
          reason: string
        }
      }
    | {
        category: 'idle_event'
        action: string
        data: {
          container: string
          route?: string
          status?: string
          message?: string
          error?: string
        }
      }
    | {
        category: 'provider_event'
        action: string
        data: { provider: string; type: string; actor: string }
      }
    | {
        category: 'pool.proxmox_nodes'
        action: Exclude<PoolAction, 'removed'>
        data: { name: string; id: string }
      }
    | {
        category: 'pool.http_routes' | 'pool.stream_routes' | 'pool.excluded_routes'
        action: Exclude<PoolAction, 'removed'>
        data: Route
      }
    | {
        category:
          | 'pool.proxmox_nodes'
          | 'pool.http_routes'
          | 'pool.stream_routes'
          | 'pool.excluded_routes'
        action: 'removed'
        data: RemovedPoolData
      }
  )

function EventsList({ mobileDrawer = false }: { mobileDrawer?: boolean }) {
  const { t } = useI18n()
  const events = store.events.use() ?? []
  const [isExpanded, setIsExpanded] = useState(false)
  const touchStartYRef = useRef<number | null>(null)
  const touchDeltaYRef = useRef(0)
  const pullOpenThreshold = 20
  const pullCloseThreshold = 28

  const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!mobileDrawer) return
    touchStartYRef.current = event.touches[0]?.clientY ?? null
    touchDeltaYRef.current = 0
  }

  const onTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!mobileDrawer || touchStartYRef.current == null) return
    touchDeltaYRef.current =
      (event.touches[0]?.clientY ?? touchStartYRef.current) - touchStartYRef.current
  }

  const onTouchEnd = () => {
    if (!mobileDrawer) return
    const delta = touchDeltaYRef.current
    if (!isExpanded && delta < -pullOpenThreshold) {
      setIsExpanded(true)
    } else if (isExpanded && delta > pullCloseThreshold) {
      setIsExpanded(false)
    }
    touchStartYRef.current = null
    touchDeltaYRef.current = 0
  }

  return (
    <Card
      className={cn(
        'backdrop-blur bg-card/50',
        mobileDrawer
          ? [
              'py-3 gap-2 h-auto min-h-0 overflow-hidden rounded-t-2xl rounded-b-none border-x border-t border-b-0 transition-[max-height] duration-300 ease-in-out',
              isExpanded ? 'max-h-[65svh]' : 'max-h-14',
            ]
          : 'h-full min-h-0 ring-0 xl:shadow-none xl:bg-inherit xl:py-0'
      )}
    >
      <CardHeader
        className={cn('shrink-0', mobileDrawer && 'py-0')}
        onClick={() => mobileDrawer && setIsExpanded(prev => !prev)}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {mobileDrawer ? (
          <div className="mx-auto h-1 w-10 my-1 rounded-full bg-muted-foreground/35" />
        ) : null}
        <CardTitle className="text-base">{t('i18n_home.live_activity')}</CardTitle>
        <CardDescription className="hidden sm:block">
          {t('i18n_home.recent_events_description')}
        </CardDescription>
      </CardHeader>
      <CardContent
        className={cn(
          'min-h-0 flex-1',
          mobileDrawer &&
            'pb-6 max-h-[calc(65svh-5rem)] transition-opacity overflow-y-auto duration-300 ease-in-out',
          mobileDrawer && (isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none')
        )}
      >
        <div className="space-y-2 h-full overflow-y-auto px-1 -mx-1">
          {events.map(event => (
            <EventRow key={event.uuid} event={event as HomeEvent} />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function levelClassname(level: EventsLevel) {
  switch (level) {
    case 'debug':
      return 'bg-muted text-muted-foreground'
    case 'info':
      return 'bg-muted text-muted-foreground'
    case 'warn':
      return 'bg-warning/20 text-warning-foreground'
    case 'error':
      return 'bg-destructive/15 text-destructive'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

function EventRow({ event }: { event: HomeEvent }) {
  const { t } = useI18n()
  const isHealthServiceDown = event.category === 'health' && event.action === 'service_down'
  const isIdleError = event.category === 'idle_event' && event.action === 'error'

  let icon: React.ReactNode
  let label: string
  switch (event.category) {
    case 'health':
      icon = <Activity className="size-3.5" />
      label = t('i18n_home.event_health')
      break
    case 'pool.proxmox_nodes':
    case 'pool.http_routes':
    case 'pool.stream_routes':
    case 'pool.excluded_routes':
      icon = <RouteIcon className="size-3.5" />
      label = t('i18n_home.event_proxy')
      break
    case 'provider_event':
      icon = <Box className="size-3.5" />
      label = event.data.type // file / docker
      break
    case 'acl_event':
      icon = <Shield className="size-3.5" />
      label = t('i18n_home.event_acl')
      break
    case 'http_event':
      icon = <Shield className="size-3.5" />
      label = t('i18n_home.event_http')
      break
    case 'idle_event':
      icon = <Moon className="size-3.5" />
      label = t('i18n_home.event_idle')
      break
    default:
      icon = <FileQuestionMark className="size-3.5" />
      label = t('i18n_home.event_unknown')
  }

  return (
    <div
      data-slot="card"
      className="flex items-start justify-between gap-3 rounded-lg px-3 py-2 bg-card supports-backdrop-filter:bg-card/55 supports-backdrop-filter:backdrop-blur border border-border/30 shadow-sm"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1 bg-info/20 text-info-foreground">
            {icon}
            {label}
          </Badge>
          <RelTimeBadge
            timestamp={new Date(event.timestamp)}
            level={event.level}
            destructive={isHealthServiceDown || isIdleError}
          />
        </div>
        <div className="text-sm leading-snug">
          <EventData event={event} />
        </div>
      </div>
    </div>
  )
}

function relTimeRefreshMs(timestamp: Date, now = Date.now()) {
  const diff = Math.abs(timestamp.getTime() - now)
  if (diff < 60 * 1000) return 1000
  if (diff < 60 * 60 * 1000) return 10 * 1000
  if (diff < 24 * 60 * 60 * 1000) return 60 * 1000
  return 10 * 60 * 1000
}

function RelTimeBadge({
  timestamp,
  level,
  destructive,
}: {
  timestamp: Date
  level: EventsLevel
  destructive: boolean
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timeout = setTimeout(
      () => {
        setNow(Date.now())
      },
      relTimeRefreshMs(timestamp, now)
    )
    return () => clearTimeout(timeout)
  }, [now, timestamp])

  return (
    <Badge
      className={cn('font-medium uppercase', !destructive && levelClassname(level))}
      variant={destructive ? 'destructive' : 'secondary'}
    >
      {formatRelTime(timestamp, now)}
    </Badge>
  )
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string

const wakingDependencyPrefix = /^Waking dependency:\s*/i
const dependencyWokePrefix = /^Dependency woke:\s*/i

function idleEventSummary(t: TranslateFn, action: string, status?: string, message?: string) {
  switch (action) {
    case 'starting':
      return t('i18n_home.is_starting')
    case 'ready':
      return t('i18n_home.is_ready')
    case 'napping':
    case 'sleep':
      return status === 'paused' ? t('i18n_home.was_paused') : t('i18n_home.went_to_sleep')
    case 'awaken':
      return t('i18n_home.woke_up')
    case 'waking_dep': {
      if (message && wakingDependencyPrefix.test(message)) {
        return t('i18n_home.is_waking_name', {
          name: message.replace(wakingDependencyPrefix, ''),
        })
      }
      return message || t('i18n_home.is_waking_dependency')
    }
    case 'dep_ready': {
      if (message && dependencyWokePrefix.test(message)) {
        return t('i18n_home.dependency_ready_named', {
          name: message.replace(dependencyWokePrefix, ''),
        })
      }
      return message || t('i18n_home.dependency_is_ready')
    }
    case 'container_woke':
      return t('i18n_home.started')
    case 'waiting_ready':
      return t('i18n_home.is_waiting_ready')
    case 'error':
    case 'sleep_error':
      return t('i18n_home.event_failed')
    default:
      return message || action.replaceAll('_', ' ')
  }
}

function EventData({ event }: { event: HomeEvent }) {
  const { t } = useI18n()
  switch (event.category) {
    case 'pool.proxmox_nodes': {
      if (event.action === 'removed') {
        return (
          <span>
            <strong>{event.data.display || event.data.name}</strong>{' '}
            {t('i18n_home.event_removed')}
          </span>
        )
      }
      return (
        <span>
          {event.data.name} <strong>({event.data.id})</strong> {event.action}
        </span>
      )
    }
    case 'pool.http_routes':
    case 'pool.stream_routes':
    case 'pool.excluded_routes': {
      const names = {
        'pool.http_routes': t('i18n_home.http_route'),
        'pool.stream_routes': t('i18n_home.stream_route'),
        'pool.excluded_routes': t('i18n_home.excluded_route'),
      }
      const type = names[event.category]
      return (
        <span>
          {type}{' '}
          <strong>
            {event.action === 'removed' ? event.data.display || event.data.name : event.data.alias}
          </strong>{' '}
          {event.action}
        </span>
      )
    }
    case 'provider_event': {
      return (
        <div className="space-y-0.5">
          <span>
            <strong>{event.data.actor}</strong> {event.action}
          </span>
          <div className="text-xs text-muted-foreground wrap-break-word">
            {t('i18n_home.provider_label', { provider: event.data.provider })}
          </div>
        </div>
      )
    }
    case 'acl_event': {
      return (
        <div className="space-y-0.5">
          <span>
            {t('i18n_home.ip_blocked')} <strong>{event.data.ip}</strong>
          </span>
          <div className="text-xs text-muted-foreground wrap-break-word">{event.data.reason}</div>
        </div>
      )
    }
    case 'http_event': {
      return (
        <div className="space-y-0.5">
          <span>
            {t('i18n_home.blocked_source', { source: event.data.source })}{' '}
            <strong>{event.data.remote_ip}</strong>
          </span>
          <div className="text-xs text-muted-foreground wrap-break-word">
            {t('i18n_home.to_url', { url: event.data.request_url })}
          </div>
          <div className="text-xs text-muted-foreground wrap-break-word">{event.data.reason}</div>
        </div>
      )
    }
    case 'health': {
      switch (event.action) {
        case 'service_down':
          return (
            <div className="space-y-0.5">
              <span>
                <strong>{event.data.name}</strong>{' '}
                {t('i18n_home.event_went_down')}
              </span>
              {event.data.detail ? (
                <div className="text-xs text-muted-foreground wrap-break-word">
                  {event.data.detail}
                </div>
              ) : null}
            </div>
          )
        case 'service_up':
          return (
            <span>
              <strong>{event.data.name}</strong>{' '}
              {t('i18n_home.event_is_up', { latency: event.data.latency })}
            </span>
          )
      }
    }
    case 'idle_event': {
      const name = event.data.route || event.data.container
      const summary = idleEventSummary(
        t,
        event.action,
        event.data.status,
        event.data.message
      )
      return (
        <div className="space-y-0.5">
          <span>
            <strong>{name}</strong> {summary}
          </span>
          {event.data.error ? (
            <div className="text-xs text-muted-foreground wrap-break-word">{event.data.error}</div>
          ) : null}
        </div>
      )
    }
  }
}

function EventsWatcher() {
  const eventsBufferRef = useRef<BufferedPrependListUpdater<HomeEvent> | null>(null)

  if (!eventsBufferRef.current) {
    eventsBufferRef.current = createBufferedPrependListUpdater<ApiEvent, HomeEvent>({
      limit: 50,
      throttleMs: 75,
      set: store.events.set,
    })
  }

  useEffect(() => {
    store.events.reset()
    return () => {
      eventsBufferRef.current?.clear()
    }
  }, [])

  useWebSocketApi<HomeEvent>({
    endpoint: '/events',
    onMessage: data => {
      eventsBufferRef.current?.enqueue(data)
    },
  })
  return null
}
