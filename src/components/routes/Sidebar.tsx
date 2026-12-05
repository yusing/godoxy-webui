import { ArrowDown, ArrowUp, Filter } from 'lucide-react'
import { type FieldPath, Render } from 'juststore'
import { Suspense, useEffect } from 'react'
import {
  type RouteDisplaySettings,
  setSelectedRoute,
  store,
  useSelectedRoute,
} from '@/components/routes/store'
import { useWebSocketApi } from '@/hooks/websocket'
import { useTranslation } from '@/i18n'
import type { RouteStatusesByAlias, UptimeAggregate } from '@/lib/api'
import { toastError } from '@/lib/toast'
import { cn, getOwnValue } from '@/lib/utils'
import { AppIcon } from '../AppIcon'
import { Kbd } from '../ui/kbd'
import { Label } from '../ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { ScrollArea } from '../ui/scroll-area'
import { Switch } from '../ui/switch'
import RoutePercentageText from './PercentageText'
import RoutesSidebarSearchBox from './SearchBox'
import RouteUptimeBar from './UptimeBar'

export default function RoutesSidebar({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <div className={cn('routes-sidebar flex h-full min-h-0 flex-col rounded-2xl', className)}>
      <div className="routes-sidebar-header sidebar-header sticky top-0 z-10 px-3 py-3 flex items-center justify-between">
        <Label className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
          {t('routes.sidebar.title')}
        </Label>
        <Popover>
          <PopoverTrigger aria-label={t('routes.sidebar.filters')}>
            <Filter className="size-4 text-muted-foreground hover:text-foreground transition-colors" />
          </PopoverTrigger>
          <PopoverContent className="flex flex-col gap-2">
            <Setting field="dockerOnly" label={t('routes.sidebar.dockerOnly')} />
            <Setting field="proxmoxOnly" label={t('routes.sidebar.proxmoxOnly')} />
            <Setting field="hideUnknown" label={t('routes.sidebar.hideUnknown')} />
            <Setting field="hideExcluded" label={t('routes.sidebar.hideExcluded')} />
            <Setting field="hideUptimebar" label={t('routes.sidebar.hideUptimebar')} />
          </PopoverContent>
        </Popover>
      </div>
      <RoutesSidebarSearchBox />
      <RoutesSidebarKeyboardHints />
      <RoutesSidebarItemList />
      <Suspense>
        <RoutesUptimeProvider />
      </Suspense>
      <SelectedRouteResetter />
      {/* <ScrollIntoSelectedRoute /> */}
      <RoutesSidebarArrowNavigation />
    </div>
  )
}

function isVisibleElement(element: HTMLElement | null) {
  return !!element && (element.offsetParent !== null || element.getClientRects().length > 0)
}

function getVisibleRouteItems() {
  // Sidebar is rendered twice for responsiveness, so we need to filter out the invisible elements
  // See app/routes/page.tsx
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('.sidebar-item-list .route-item:not([hidden])')
  ).filter(isVisibleElement)
}

function setActiveRouteByIndex(index: number) {
  const items = getVisibleRouteItems()
  if (items.length === 0) return

  const prevActive = document.querySelector('.route-item[data-active="true"]')
  if (prevActive) prevActive.removeAttribute('data-active')

  const clampedIndex = Math.max(0, Math.min(index, items.length - 1))
  const nextActive = items[clampedIndex]
  if (nextActive) {
    nextActive.setAttribute('data-active', 'true')
    nextActive.scrollIntoView({ block: 'nearest' })
  }
}

function handleRouteKeyDown(e: KeyboardEvent) {
  switch (e.key) {
    case 'Tab': {
      e.preventDefault()
      break
    }
    case 'ArrowDown': {
      e.preventDefault()
      const items = getVisibleRouteItems()
      if (items.length === 0) return

      const currentIndex = items.findIndex(item => item.getAttribute('data-active') === 'true')
      if (currentIndex < 0) {
        setActiveRouteByIndex(0)
        break
      }
      if (currentIndex >= items.length - 1) return

      setActiveRouteByIndex(currentIndex + 1)
      break
    }
    case 'ArrowUp': {
      e.preventDefault()
      const items = getVisibleRouteItems()
      if (items.length === 0) return

      const currentIndex = items.findIndex(item => item.getAttribute('data-active') === 'true')
      const prevIndex = Math.max(currentIndex - 1, 0)
      setActiveRouteByIndex(prevIndex)
      break
    }
    case 'Enter': {
      e.preventDefault()
      const active = document.querySelector<HTMLButtonElement>('.route-item[data-active="true"]')
      if (!active) return

      const routeId = active.id.replace('route-', '')
      if (!routeId) return

      setSelectedRoute(routeId)
      store.mobileDialogOpen.set(true)
      break
    }
    case 'Escape': {
      e.preventDefault()
      const active = document.querySelector('.route-item[data-active="true"]')
      if (active) active.removeAttribute('data-active')
      break
    }
  }
}

function RoutesSidebarArrowNavigation() {
  useEffect(() => {
    document.addEventListener('keydown', handleRouteKeyDown)
    return () => document.removeEventListener('keydown', handleRouteKeyDown)
  }, [])

  return null
}

function RoutesSidebarKeyboardHints() {
  const { t } = useTranslation()
  return (
    <div className="routes-sidebar-hints sidebar-keyboard-hints px-3 py-2 text-xs text-muted-foreground flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1">
        <Kbd>
          <ArrowUp className="h-3 w-3" />
        </Kbd>
        <Kbd>
          <ArrowDown className="h-3 w-3" />
        </Kbd>
        <span>{t('routes.sidebar.move')}</span>
      </div>
      <div className="flex items-center gap-1">
        <Kbd>Enter</Kbd>
        <span>{t('routes.sidebar.select')}</span>
      </div>
      <div className="flex items-center gap-1">
        <Kbd>Esc</Kbd>
        <span>{t('routes.sidebar.clear')}</span>
      </div>
      <div className="flex items-center gap-1">
        <Kbd>A-Z</Kbd>
        <span>{t('routes.sidebar.search')}</span>
      </div>
    </div>
  )
}

function Setting({ field, label }: { field: FieldPath<RouteDisplaySettings>; label: string }) {
  const displaySettings = store.displaySettings[field].use()
  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={displaySettings}
        onCheckedChange={checked => store.displaySettings[field].set(checked)}
      />
      <Label>{label}</Label>
    </div>
  )
}

function RoutesSidebarItemList() {
  const keys = store.routeKeys.use() ?? []
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="sidebar-item-list space-y-2 px-2 py-2">
        {keys.map(key => {
          return <RoutesSidebarItem key={key} routeKey={key} alias={key} />
        })}
      </div>
    </ScrollArea>
  )
}

function RoutesSidebarItem({ alias, routeKey }: { alias: string; routeKey: string }) {
  const [hideUnknown, hideExcluded, dockerOnly, proxmoxOnly] = store.displaySettings.useCompute(
    settings => [
      settings.hideUnknown,
      settings.hideExcluded,
      settings.dockerOnly,
      settings.proxmoxOnly,
    ]
  )
  const currentStatus = store.useCompute(
    'uptime',
    data => getOwnValue(data, routeKey)?.current_status,
    [routeKey]
  )
  const [isDocker, isProxmox, displayName, excluded] = store.useCompute(
    'routeDetails',
    data => {
      const details = getOwnValue(data, routeKey)
      if (!details) return [false, false, '', false]
      return [
        Boolean(details.container),
        Boolean(details.proxmox),
        details.homepage.name,
        details.excluded,
      ]
    },
    [routeKey]
  )

  const hideUptimebarState = store.displaySettings.hideUptimebar

  if (hideUnknown && (!currentStatus || currentStatus === 'unknown')) return null
  if (hideExcluded && excluded) return null
  if (dockerOnly && !isDocker) return null
  if (proxmoxOnly && !isProxmox) return null

  return (
    <button
      id={`route-${routeKey}`}
      type="button"
      onClick={() => {
        setSelectedRoute(routeKey)
        store.mobileDialogOpen.set(true)
      }}
      className={cn(
        'route-item w-full text-left p-3 rounded-xl border border-border/40',
        'data-[active=true]:border-primary/70 data-[active=true]:bg-primary/10',
        'focus:outline-none focus-visible:outline-none focus-visible:ring-0', // prevents double border when focused + arrow navigation
        'hover:bg-muted/50 transition-colors'
      )}
    >
      <div className="flex justify-between items-center gap-4 flex-1">
        <div className="mt-0.5 flex items-center gap-2">
          <AppIcon alias={alias} size={18} />
          <Label className="route-display-name">{displayName || alias}</Label>
        </div>
        <Render state={hideUptimebarState}>
          {hideUptimebar => (
            <Label
              className={cn(
                'text-sm font-mono tabular-nums',
                hideUptimebar && 'w-[10ch] text-right'
              )}
            >
              <RoutePercentageText routeKey={routeKey} />
            </Label>
          )}
        </Render>
      </div>
      <RouteUptimeBar routeKey={routeKey} className="mt-2" />
    </button>
  )
}

function RoutesUptimeProvider() {
  useWebSocketApi<RouteStatusesByAlias>({
    endpoint: '/metrics/uptime',
    onMessage: uptime => {
      const keys = Object.keys(uptime.statuses ?? {})
      store.set('routeKeys', keys.toSorted())
    },
    onError: toastError,
  })

  useWebSocketApi<UptimeAggregate>({
    endpoint: '/metrics/uptime',
    query: {
      period: '1h',
    },
    onMessage: uptime => {
      store.set('uptime', Object.fromEntries(uptime.data.map(route => [route.alias, route])))
    },
    onError: toastError,
  })

  return null
}

function SelectedRouteResetter() {
  const selectedRoute = useSelectedRoute()
  const routeKeys = store.routeKeys.use()

  useEffect(() => {
    if (routeKeys && routeKeys.length > 0) {
      if (!selectedRoute || !routeKeys.some(route => route === selectedRoute)) {
        setSelectedRoute(routeKeys[0]!)
      }
    }
  }, [selectedRoute, routeKeys])

  return null
}

// function ScrollIntoSelectedRoute() {
//   const selectedRoute = useSelectedRoute()
//   useEffect(() => {
//     if (selectedRoute) {
//       const el = document.getElementById(`route-${selectedRoute}`)
//       if (el) {
//         el.scrollIntoView({ behavior: 'smooth' })
//         el.setAttribute('data-active', 'true')
//       }
//     }
//   }, [selectedRoute])

//   return null
// }
