<script lang="ts">
  import { goto } from '$app/navigation'
  import { providerName } from '@/lib/format'
  import { viewport } from '@/lib/viewport.svelte'
  import { getServersContext, MAIN_SERVER_KEY } from './servers-store.svelte'
  import ServersSidebarView, { type ServersSidebarItem } from './ServersSidebarView.svelte'

  interface Props {
    selectedAgent?: string | null
    onAddAgent?: () => void
  }

  let { selectedAgent = null, onAddAgent }: Props = $props()

  const serversCtx = getServersContext()
  let mobileListOpen = $state(false)

  function toItem(
    id: string,
    infoKey: string,
    fields: Pick<ServersSidebarItem, 'isMain' | 'displayName' | 'subtitle' | 'runtime'>
  ): ServersSidebarItem {
    return {
      id,
      ...fields,
      info: serversCtx.systemInfoByAgent.get(infoKey) ?? null,
      online: serversCtx.isAgentOnline(infoKey),
      lastSeenMs: serversCtx.getLastSeenMs(infoKey),
    }
  }

  const serverItems = $derived.by((): ServersSidebarItem[] => {
    const items: ServersSidebarItem[] = [
      toItem('', MAIN_SERVER_KEY, {
        isMain: true,
        displayName: serversCtx.mainServerDisplayName || MAIN_SERVER_KEY,
        subtitle: 'localhost',
      }),
    ]
    for (const agent of serversCtx.agents) {
      items.push(
        toItem(agent.name, agent.name, {
          isMain: false,
          displayName: providerName(agent.name),
          subtitle: agent.addr,
          runtime: agent.runtime,
        })
      )
    }
    return items
  })

  function toggleTemperatureUnit() {
    serversCtx.temperatureUnit.value =
      serversCtx.temperatureUnit.value === 'celsius' ? 'fahrenheit' : 'celsius'
  }

  function selectServer(item: ServersSidebarItem) {
    const target = item.isMain ? '/servers' : `/servers/${encodeURIComponent(item.id)}`
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(target)
  }
</script>

<ServersSidebarView
  items={serverItems}
  {selectedAgent}
  loading={!serversCtx.loaded && serversCtx.systemInfoByAgent.size === 0}
  temperatureUnit={serversCtx.temperatureUnit.value}
  wide={viewport.isXl}
  bind:listOpen={mobileListOpen}
  onSelect={selectServer}
  onToggleTemperatureUnit={toggleTemperatureUnit}
  {onAddAgent}
/>
