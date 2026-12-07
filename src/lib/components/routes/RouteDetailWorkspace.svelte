<script lang="ts">
  import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
  import ContainerControls from './ContainerControls.svelte'
  import RouteDetailWorkspaceView from './RouteDetailWorkspaceView.svelte'
  import RouteLogsCard from './RouteLogsCard.svelte'
  import RouteStatsBar from './RouteStatsBar.svelte'
  import type { RoutesUptimePeriod } from './routes-store.svelte'

  interface Props {
    route: RouteWithPublicURLs
    uptime?: RouteUptimeAggregate | null
    uptimePeriod?: RoutesUptimePeriod
    onPeriodChange?: (period: RoutesUptimePeriod) => void
  }

  let { route, uptime = null, uptimePeriod = '1h', onPeriodChange }: Props = $props()

  // Proxmox start/stop availability follows the status reported by the live stats stream.
  let proxmoxStatus = $state<string | null>(null)
</script>

<RouteDetailWorkspaceView {route} {uptime} {uptimePeriod} {onPeriodChange}>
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
