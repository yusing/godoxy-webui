<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import type { Agent } from '@/lib/api'
  import { api } from '@/lib/api-client'
  import { providerName } from '@/lib/format'
  import type { MetricsPeriod } from '@/lib/persisted.svelte'
  import { isMetricsPeriod } from './server-chart-utils'
  import ServerTelemetryWorkspaceView from './ServerTelemetryWorkspaceView.svelte'
  import { getServersContext, MAIN_SERVER_KEY } from './servers-store.svelte'

  interface Props {
    agent: Agent | null
  }

  let { agent }: Props = $props()

  const serversCtx = getServersContext()
  let mainVersion = $state<string>('')

  $effect(() => {
    if (agent) return
    let cancelled = false
    api.version
      .version()
      .then((res) => {
        if (!cancelled && typeof res.data === 'string') {
          mainVersion = res.data
        }
      })
      .catch(() => {
        // ignore version fetch failure
      })
    return () => {
      cancelled = true
    }
  })

  const urlPeriod = $derived(page.url.searchParams.get('period'))

  $effect(() => {
    if (isMetricsPeriod(urlPeriod) && serversCtx.metricsPeriod.value !== urlPeriod) {
      serversCtx.metricsPeriod.value = urlPeriod
    }
  })

  const activePeriod = $derived<MetricsPeriod>(
    isMetricsPeriod(urlPeriod) ? urlPeriod : serversCtx.metricsPeriod.value
  )

  function selectPeriod(next: MetricsPeriod) {
    serversCtx.metricsPeriod.value = next
    const params = new URLSearchParams(page.url.search)
    params.set('period', next)
    const query = params.toString()
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(`${page.url.pathname}?${query}`, {
      replaceState: true,
    })
  }

  const agentKey = $derived(agent ? agent.name : '')
  const displayName = $derived(
    agent ? providerName(agent.name) : serversCtx.mainServerDisplayName || MAIN_SERVER_KEY
  )
  const address = $derived(agent ? agent.addr : 'localhost')
  const version = $derived(agent ? agent.version : mainVersion)
  const supportsTcp = $derived(agent ? agent.supports_tcp_stream : false)
  const supportsUdp = $derived(agent ? agent.supports_udp_stream : false)

  const currentInfo = $derived(serversCtx.getSystemInfo(agentKey))
  const previousInfo = $derived(serversCtx.getPreviousSystemInfo(agentKey))
</script>

<ServerTelemetryWorkspaceView
  {displayName}
  {address}
  {version}
  {supportsTcp}
  {supportsUdp}
  info={currentInfo}
  {previousInfo}
  period={activePeriod}
  temperatureUnit={serversCtx.temperatureUnit.value}
  onSelectPeriod={selectPeriod}
  agentName={agentKey}
/>
