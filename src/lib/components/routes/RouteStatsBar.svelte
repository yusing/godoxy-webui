<script lang="ts">
  import type {
    ContainerStatsResponse,
    ProxmoxNodeStats,
    RouteWithPublicURLs,
  } from '@/lib/api'
  import {
    calculateDockerStats,
    parseProxmoxLxcStats,
    type ComputedDockerStats,
    type ParsedProxmoxLxcStats,
  } from '@/lib/stats-utils'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import RouteStatsBarView from './RouteStatsBarView.svelte'

  interface Props {
    route: RouteWithPublicURLs
    onProxmoxStatusChange?: (status: string | null) => void
  }

  let { route, onProxmoxStatusChange }: Props = $props()

  let dockerStats = $state<ComputedDockerStats | null>(null)
  let proxmoxLxcStats = $state<ParsedProxmoxLxcStats | null>(null)
  let proxmoxNodeStats = $state<ProxmoxNodeStats | null>(null)

  const dockerId = $derived(route.container?.container_id?.trim() || '')
  const proxmoxNode = $derived(route.proxmox?.node?.trim() || '')
  const proxmoxVmid = $derived(route.proxmox?.vmid ?? 0)

  $effect(() => {
    dockerStats = null
    proxmoxLxcStats = null
    proxmoxNodeStats = null
    onProxmoxStatusChange?.(null)

    if (dockerId) {
      const sub = wsManager.subscribe<ContainerStatsResponse>({
        endpoint: `/docker/stats/${encodeURIComponent(dockerId)}`,
        onMessage: (data) => {
          dockerStats = calculateDockerStats(data)
        },
      })
      return () => sub.unsubscribe()
    }

    if (proxmoxNode && proxmoxVmid > 0) {
      const sub = wsManager.subscribe<string>({
        endpoint: `/proxmox/stats/${encodeURIComponent(proxmoxNode)}/${proxmoxVmid}`,
        format: 'text',
        onMessage: (line) => {
          const parsed = parseProxmoxLxcStats(line)
          proxmoxLxcStats = parsed
          onProxmoxStatusChange?.(parsed?.status ?? null)
        },
      })
      return () => sub.unsubscribe()
    }

    if (proxmoxNode) {
      const sub = wsManager.subscribe<ProxmoxNodeStats>({
        endpoint: `/proxmox/stats/${encodeURIComponent(proxmoxNode)}`,
        onMessage: (data) => {
          proxmoxNodeStats = data
        },
      })
      return () => sub.unsubscribe()
    }
  })

  const hasStatsSource = $derived(Boolean(dockerId || proxmoxNode))
</script>

<RouteStatsBarView
  {dockerStats}
  {proxmoxLxcStats}
  {proxmoxNodeStats}
  hasSource={hasStatsSource}
/>
