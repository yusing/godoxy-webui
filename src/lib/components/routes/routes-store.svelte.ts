import { getContext, setContext } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
import { wsManager } from '@/lib/ws-manager.svelte'
import { normalizeUptimePayload } from './routes-utils'

const ROUTES_CONTEXT_KEY = Symbol('godoxy-routes-context')

export class RoutesContext {
  routes = $state<RouteWithPublicURLs[]>([])
  routesByAlias = new SvelteMap<string, RouteWithPublicURLs>()
  uptimeByAlias = new SvelteMap<string, RouteUptimeAggregate>()
  loaded = $state(false)

  #unsubRoutes: (() => void) | null = null
  #unsubUptime: (() => void) | null = null

  start(): () => void {
    const subRoutes = wsManager.subscribe<RouteWithPublicURLs[]>({
      endpoint: '/route/list',
      onMessage: (data) => {
        const list = Array.isArray(data) ? data : []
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

    const subUptime = wsManager.subscribe<unknown>({
      endpoint: '/metrics/uptime',
      onMessage: (data) => {
        const next = normalizeUptimePayload(data)
        this.uptimeByAlias.clear()
        for (const [k, v] of next.entries()) {
          this.uptimeByAlias.set(k, v)
        }
      },
    })

    this.#unsubRoutes = subRoutes.unsubscribe
    this.#unsubUptime = subUptime.unsubscribe

    return () => {
      this.destroy()
    }
  }

  destroy(): void {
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

