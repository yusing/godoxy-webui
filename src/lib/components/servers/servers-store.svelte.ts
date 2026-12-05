import { getContext, setContext } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import type { Agent, SystemInfo } from '@/lib/api'
import { api } from '@/lib/api-client'
import { createPref } from '@/lib/persisted.svelte'
import { wsManager } from '@/lib/ws-manager.svelte'

export const MAIN_SERVER_KEY = 'GoDoxy'

const SERVERS_CONTEXT_KEY = Symbol('godoxy-servers-context')

export class ServersContext {
  mainServerDisplayName = $state<string>(MAIN_SERVER_KEY)
  agents = $state<Agent[]>([])
  agentsByName = new SvelteMap<string, Agent>()
  systemInfoByAgent = new SvelteMap<string, SystemInfo>()
  previousInfoByAgent = new SvelteMap<string, SystemInfo>()
  loaded = $state(false)

  temperatureUnit = createPref('servers.temperatureUnit')
  metricsPeriod = createPref('servers.metricsPeriod')

  #unsubAllInfo: (() => void) | null = null
  #disposed = false

  start(): () => void {
    this.#disposed = false
    void this.loadInitial()

    const sub = wsManager.subscribe<Record<string, SystemInfo>>({
      endpoint: '/metrics/all_system_info',
      query: { interval: '3s' },
      onMessage: (payload) => {
        if (!payload || typeof payload !== 'object') return
        for (const [key, info] of Object.entries(payload)) {
          if (!Object.hasOwn(payload, key) || !info || typeof info !== 'object') continue
          const prev = this.systemInfoByAgent.get(key)
          if (prev) {
            this.previousInfoByAgent.set(key, prev)
          }
          this.systemInfoByAgent.set(key, info)
        }
      },
    })

    this.#unsubAllInfo = sub.unsubscribe

    return () => {
      this.destroy()
    }
  }

  async loadInitial(): Promise<void> {
    const [configRes, agentsRes] = await Promise.allSettled([
      api.webui.config(),
      api.agent.list(),
    ])
    if (this.#disposed) return

    if (configRes.status === 'fulfilled') {
      const displayName = configRes.value.data?.display_name?.trim()
      this.mainServerDisplayName = displayName || MAIN_SERVER_KEY
    }

    if (agentsRes.status === 'fulfilled') {
      const list = Array.isArray(agentsRes.value.data) ? agentsRes.value.data : []
      this.setAgents(list)
    }

    this.loaded = true
  }

  async refreshAgents(): Promise<void> {
    try {
      const res = await api.agent.list()
      if (this.#disposed) return
      const list = Array.isArray(res.data) ? res.data : []
      this.setAgents(list)
      this.loaded = true
    } catch {
      // Keep existing agents list on transient refresh error
    }
  }

  setAgents(list: Agent[]): void {
    this.agents = list
    this.agentsByName.clear()
    for (const agent of list) {
      if (agent.name) {
        this.agentsByName.set(agent.name, agent)
      }
    }
  }

  getSystemInfo(agentName: string | null | undefined): SystemInfo | null {
    const key = agentName && agentName.length > 0 ? agentName : MAIN_SERVER_KEY
    return this.systemInfoByAgent.get(key) ?? null
  }

  getPreviousSystemInfo(agentName: string | null | undefined): SystemInfo | null {
    const key = agentName && agentName.length > 0 ? agentName : MAIN_SERVER_KEY
    return this.previousInfoByAgent.get(key) ?? null
  }

  destroy(): void {
    this.#disposed = true
    this.#unsubAllInfo?.()
    this.#unsubAllInfo = null
    this.temperatureUnit.destroy()
    this.metricsPeriod.destroy()
  }
}

export function setServersContext(ctx: ServersContext): ServersContext {
  return setContext(SERVERS_CONTEXT_KEY, ctx)
}

export function getServersContext(): ServersContext {
  return getContext<ServersContext>(SERVERS_CONTEXT_KEY)
}
