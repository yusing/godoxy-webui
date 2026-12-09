<script lang="ts">
  import { untrack } from 'svelte'
  import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import ContainerControls from './ContainerControls.svelte'
  import RouteDetailWorkspaceView from './RouteDetailWorkspaceView.svelte'
  import RouteLogsCard from './RouteLogsCard.svelte'
  import RouteStatsBar from './RouteStatsBar.svelte'
  import { normalizeUptimePayload, type RoutesUptimePeriod } from './routes-utils'

  interface Props {
    route: RouteWithPublicURLs
  }

  let { route }: Props = $props()

  // The detail page keeps its own period so switching it does not change the sidebar uptime bars.
  let uptimePeriod = $state<RoutesUptimePeriod>('1h')
  let uptime = $state<RouteUptimeAggregate | null>(null)
  let uptimeLoading = $state(true)

  // Proxmox start/stop availability follows the status reported by the live stats stream.
  let proxmoxStatus = $state<string | null>(null)

  const alias = $derived(route.alias)

  $effect(() => {
    const currentAlias = alias
    const period = uptimePeriod
    // Keep the previous sample while only the period changes so the chart does not blank out.
    if (untrack(() => uptime?.alias) !== currentAlias) {
      uptime = null
      uptimeLoading = true
    }
    if (!currentAlias) return
    // keyword is a fuzzy filter on the server; pick the exact alias from the result.
    const sub = wsManager.subscribe<unknown>({
      endpoint: '/metrics/uptime',
      query: { period, keyword: currentAlias },
      onMessage: (data) => {
        uptime = normalizeUptimePayload(data).get(currentAlias) ?? null
        uptimeLoading = false
      },
    })
    return () => sub.unsubscribe()
  })
</script>

<RouteDetailWorkspaceView
  {route}
  {uptime}
  {uptimeLoading}
  {uptimePeriod}
  onPeriodChange={(period) => {
    uptimePeriod = period
  }}
>
  {#snippet controls()}
    <ContainerControls {route} {proxmoxStatus} />
  {/snippet}
  {#snippet stats()}
    <RouteStatsBar
      {route}
      onProxmoxStatusChange={(status) => {
        proxmoxStatus = status
      }}
    />
  {/snippet}
  {#snippet logs()}
    <RouteLogsCard {route} />
  {/snippet}
</RouteDetailWorkspaceView>
