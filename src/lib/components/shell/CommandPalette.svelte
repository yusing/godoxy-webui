<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
  import { api } from '@/lib/api-client'
  import { loadVersion } from '@/lib/version'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import CommandPaletteView, {
    type PaletteApp,
    type PaletteConfigFile,
  } from './CommandPaletteView.svelte'

  interface Props {
    open?: boolean
  }

  let { open = $bindable(false) }: Props = $props()

  let query = $state('')
  let homepageApps = $state<PaletteApp[]>([])
  let routeAliases = $state<string[]>([])
  let agentNames = $state<string[]>([])
  let configFiles = $state<PaletteConfigFile[]>([])
  let version = $state('')
  let isLoadingEntries = false

  async function loadDynamicEntries() {
    if (isLoadingEntries) return
    isLoadingEntries = true
    try {
      const [appsRes, routesRes, agentsRes, filesRes] = await Promise.allSettled([
        api.homepage.items(),
        api.route.list(),
        api.agent.list(),
        api.file.list(),
      ])

      if (appsRes.status === 'fulfilled' && Array.isArray(appsRes.value.data)) {
        const seen = new SvelteMap<string, PaletteApp>()
        for (const cat of appsRes.value.data) {
          for (const item of cat.items ?? []) {
            if (item.show && item.url && !seen.has(item.alias)) {
              seen.set(item.alias, {
                alias: item.alias,
                name: item.name || item.alias,
                url: item.url,
              })
            }
          }
        }
        homepageApps = [...seen.values()].toSorted((a, b) => a.name.localeCompare(b.name))
      }

      if (routesRes.status === 'fulfilled' && Array.isArray(routesRes.value.data)) {
        routeAliases = [
          ...new Set(
            routesRes.value.data
              .map((r) => r.alias)
              .filter((a): a is string => typeof a === 'string' && a.length > 0)
          ),
        ].toSorted()
      }

      if (agentsRes.status === 'fulfilled' && Array.isArray(agentsRes.value.data)) {
        agentNames = [
          ...new Set(
            agentsRes.value.data
              .map((a) => a.name)
              .filter((n): n is string => typeof n === 'string' && n.length > 0)
          ),
        ].toSorted()
      }

      if (filesRes.status === 'fulfilled' && filesRes.value.data) {
        const data = filesRes.value.data
        const next: PaletteConfigFile[] = []
        for (const filename of data.config ?? []) {
          next.push({ type: 'config', filename })
        }
        for (const filename of data.provider ?? []) {
          next.push({ type: 'provider', filename })
        }
        for (const filename of data.middleware ?? []) {
          next.push({ type: 'middleware', filename })
        }
        configFiles = next
      }
    } finally {
      isLoadingEntries = false
    }
  }

  $effect(() => {
    if (open) {
      void loadDynamicEntries()
      void loadVersion().then((value) => {
        version = value
      })
    } else {
      query = ''
    }
  })
</script>

<CommandPaletteView
  bind:open
  bind:query
  {homepageApps}
  {routeAliases}
  {agentNames}
  {configFiles}
  {version}
  onLaunchApp={(app) => {
    void api.homepage.itemClick({ which: app.alias }).catch(() => {})
  }}
  onReconnect={() => wsManager.reconnectAll()}
/>
