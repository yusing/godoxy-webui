import { getContext, setContext } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
import { wsManager } from '@/lib/ws-manager.svelte'
import { normalizeUptimePayload } from './routes-utils'

export type RoutesUptimePeriod = '5m' | '15m' | '1h' | '1d' | '1mo'

const ROUTES_CONTEXT_KEY = Symbol('godoxy-routes-context')

export class RoutesContext {
  routes = $state<RouteWithPublicURLs[]>([])
  routesByAlias = new SvelteMap<string, RouteWithPublicURLs>()
  uptimeByAlias = new SvelteMap<string, RouteUptimeAggregate>()
  uptimePeriod = $state<RoutesUptimePeriod>('1h')
  loaded = $state(false)

  #unsubRoutes: (() => void) | null = null
  #unsubUptime: (() => void) | null = null
  #started = false

  #subscribeUptime(): void {
    this.#unsubUptime?.()
    const subUptime = wsManager.subscribe<unknown>({
      endpoint: '/metrics/uptime',
      query: { period: this.uptimePeriod },
      onMessage: (data) => {
        const next = normalizeUptimePayload(data)
        this.uptimeByAlias.clear()
        for (const [k, v] of next.entries()) {
          this.uptimeByAlias.set(k, v)
        }
      },
    })
    this.#unsubUptime = subUptime.unsubscribe
  }

  setUptimePeriod(period: RoutesUptimePeriod): void {
    if (this.uptimePeriod === period) return
    this.uptimePeriod = period
    if (this.#started) {
      this.#subscribeUptime()
    }
  }

  start(): () => void {
    this.#started = true
    const subRoutes = wsManager.subscribe<RouteWithPublicURLs[]>({
      endpoint: '/route/list',
      onMessage: (data) => {
        const list = Array.isArray(data) ? [...data] : []
        list.sort((a, b) => (a.alias || '').localeCompare(b.alias || ''))
        this.routes = list
        this.routesByAlias.clear()
        for (const r of list) {
          if (r.alias) {
            this.routesByAlias.set(r.alias, r)
          }
        }
        this.loaded = true
      },
    })

    this.#subscribeUptime()

    this.#unsubRoutes = subRoutes.unsubscribe

    return () => {
      this.destroy()
    }
  }

  destroy(): void {
    this.#started = false
    this.#unsubRoutes?.()
    this.#unsubUptime?.()
    this.#unsubRoutes = null
    this.#unsubUptime = null
  }
}

export function setRoutesContext(ctx: RoutesContext): RoutesContext {
  return setContext(ROUTES_CONTEXT_KEY, ctx)
}

export function getRoutesContext(): RoutesContext {
  return getContext<RoutesContext>(ROUTES_CONTEXT_KEY)
}
