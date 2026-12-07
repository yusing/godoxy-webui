<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import {
    ArrowDown,
    ArrowUp,
    Cpu,
    HardDrive,
    MemoryStick,
    Network,
    Server,
    Thermometer,
    TrendingDown,
    TrendingUp,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { Agent } from '@/lib/api'
  import { api } from '@/lib/api-client'
  import { formatBytes, formatTemperature, providerName } from '@/lib/format'
  import type { MetricsPeriod } from '@/lib/persisted.svelte'
  import { extractSensors, selectDisks, type TemperatureSeverity } from '@/lib/stats-utils'
  import { Badge, Card, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    computeCpuDelta,
    computeNetworkDelta,
    isMetricsPeriod,
    METRICS_PERIODS,
  } from './server-chart-utils'
  import ServerMetricChart from './ServerMetricChart.svelte'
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

  const cpuDelta = $derived(computeCpuDelta(currentInfo, previousInfo))
  const rootDisk = $derived(currentInfo ? selectDisks(currentInfo.disks).rootDisk : null)
  const networkSummary = $derived(computeNetworkDelta(currentInfo, previousInfo))
  const sensors = $derived(currentInfo ? extractSensors(currentInfo.sensors) : { cpu: null, disk: null })
  const prevSensors = $derived(previousInfo ? extractSensors(previousInfo.sensors) : { cpu: null, disk: null })
  const cpuTempDelta = $derived(
    sensors.cpu && prevSensors.cpu
      ? sensors.cpu.sensor.temperature - prevSensors.cpu.sensor.temperature
      : null
  )

  function severityBadgeVariant(severity: TemperatureSeverity): BadgeVariant {
    if (severity === 'critical') return 'destructive'
    if (severity === 'warning') return 'warning'
    return 'muted'
  }
</script>

<div class="space-y-4 p-4 sm:p-6">
  <!-- Header -->
  <div class="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
    <div class="min-w-0 space-y-1.5">
      <div class="flex flex-wrap items-center gap-2">
        <Server class="h-4 w-4 shrink-0 text-muted-foreground" />
        <h1 class="truncate text-lg font-semibold tracking-tight text-foreground">
          {displayName}
        </h1>
        {#if version}
          <Badge variant="outline" class="font-mono text-[11px] tabular-nums">{version}</Badge>
        {/if}
        {#if supportsTcp}
          <Badge variant="info" class="text-[11px]">{i18n.t('servers.tcpStream')}</Badge>
        {/if}
        {#if supportsUdp}
          <Badge variant="info" class="text-[11px]">{i18n.t('servers.udpStream')}</Badge>
        {/if}
      </div>
      <p class="font-mono text-xs text-muted-foreground">{address}</p>
    </div>

    <!-- Chronological Period Pills -->
    <div
      role="group"
      aria-label="Metrics period"
      class="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-muted/60 p-1"
    >
      {#each METRICS_PERIODS as periodOpt (periodOpt)}
        {@const isActive = activePeriod === periodOpt}
        <button
          type="button"
          onclick={() => selectPeriod(periodOpt)}
          aria-pressed={isActive}
          class={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring',
            isActive
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {i18n.t(`servers.periods.${periodOpt}`)}
        </button>
      {/each}
    </div>
  </div>

  <!-- 5 Summary Tiles -->
  <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
    <!-- Tile 1: CPU -->
    <Card contentClass="p-3.5">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{i18n.t('servers.tiles.cpu')}</span>
        <Cpu class="h-3.5 w-3.5 text-[var(--tone-cpu)]" />
      </div>
      <div class="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
        <span class="font-mono text-xl font-semibold text-foreground">
          {currentInfo ? `${currentInfo.cpu_average.toFixed(1)}%` : '—'}
        </span>
        {#if cpuDelta !== null}
          <span
            class={cn(
              'font-mono text-xs font-medium',
              cpuDelta > 0
                ? 'text-warning'
                : cpuDelta < 0
                  ? 'text-success'
                  : 'text-muted-foreground'
            )}
          >
            {cpuDelta > 0 ? '+' : ''}{cpuDelta.toFixed(1)}%
          </span>
        {/if}
      </div>
    </Card>

    <!-- Tile 2: Memory -->
    <Card contentClass="p-3.5">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{i18n.t('servers.tiles.memory')}</span>
        <MemoryStick class="h-3.5 w-3.5 text-[var(--tone-mem)]" />
      </div>
      <div class="mt-1.5 tabular-nums">
        <div class="flex items-baseline justify-between gap-2">
          <span class="font-mono text-xl font-semibold text-foreground">
            {currentInfo?.memory ? `${currentInfo.memory.used_percent.toFixed(1)}%` : '—'}
          </span>
        </div>
        {#if currentInfo?.memory}
          <p class="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
            {formatBytes(currentInfo.memory.used, { precision: 1 })} / {formatBytes(
              currentInfo.memory.total,
              { precision: 1 }
            )}
          </p>
        {/if}
      </div>
    </Card>

    <!-- Tile 3: Root Disk -->
    <Card contentClass="p-3.5">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{i18n.t('servers.tiles.rootDisk')}</span>
        <HardDrive class="h-3.5 w-3.5 text-[var(--tone-block)]" />
      </div>
      <div class="mt-1.5 tabular-nums">
        <span class="font-mono text-xl font-semibold text-foreground">
          {rootDisk ? `${rootDisk.stat.used_percent.toFixed(1)}%` : '—'}
        </span>
        {#if rootDisk}
          <p class="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
            {formatBytes(rootDisk.stat.used, { precision: 1 })} / {formatBytes(
              rootDisk.stat.total,
              { precision: 1 }
            )}
          </p>
        {/if}
      </div>
    </Card>

    <!-- Tile 4: Network -->
    <Card contentClass="p-3.5">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{i18n.t('servers.tiles.network')}</span>
        <Network class="h-3.5 w-3.5 text-[var(--tone-net)]" />
      </div>
      <div class="mt-1.5 tabular-nums">
        <div class="flex items-baseline justify-between gap-1.5">
          <span class="truncate font-mono text-lg font-semibold text-foreground">
            {currentInfo ? formatBytes(networkSummary.totalSpeed, { precision: 1, unit: '/s' }) : '—'}
          </span>
          {#if networkSummary.deltaPercent !== null}
            <span
              class={cn(
                'inline-flex items-center gap-0.5 font-mono text-[11px] font-medium',
                networkSummary.direction === 'up'
                  ? 'text-[var(--tone-net)]'
                  : 'text-muted-foreground'
              )}
            >
              {#if networkSummary.direction === 'up'}
                <TrendingUp class="h-3 w-3" />
              {:else if networkSummary.direction === 'down'}
                <TrendingDown class="h-3 w-3" />
              {/if}
              {networkSummary.deltaPercent > 0 ? '+' : ''}{networkSummary.deltaPercent.toFixed(0)}%
            </span>
          {/if}
        </div>
        {#if currentInfo}
          <div class="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span class="inline-flex items-center gap-0.5">
              <ArrowUp class="h-2.5 w-2.5 text-[var(--tone-net)]" />
              {formatBytes(networkSummary.uploadSpeed, { precision: 1, unit: '/s' })}
            </span>
            <span class="inline-flex items-center gap-0.5">
              <ArrowDown class="h-2.5 w-2.5 text-[var(--chart-1)]" />
              {formatBytes(networkSummary.downloadSpeed, { precision: 1, unit: '/s' })}
            </span>
          </div>
        {/if}
      </div>
    </Card>

    <!-- Tile 5: Temperature -->
    <Card contentClass="p-3.5" class="col-span-2 sm:col-span-1">
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{i18n.t('servers.tiles.temperature')}</span>
        <div class="flex items-center gap-1.5">
          {#if cpuTempDelta !== null && Math.abs(cpuTempDelta) >= 0.5}
            <span
              class={cn(
                'font-mono text-[11px] font-medium tabular-nums',
                cpuTempDelta > 0 ? 'text-warning' : 'text-success'
              )}
            >
              {cpuTempDelta > 0 ? '+' : ''}{Math.round(
                serversCtx.temperatureUnit.value === 'fahrenheit' ? cpuTempDelta * 1.8 : cpuTempDelta
              )}°
            </span>
          {/if}
          <Thermometer class="h-3.5 w-3.5 text-warning" />
        </div>
      </div>
      <div class="mt-2 flex flex-wrap items-center gap-1.5 tabular-nums">
        {#if sensors.cpu || sensors.disk}
          {#if sensors.cpu}
            <Badge variant={severityBadgeVariant(sensors.cpu.severity)} class="font-mono text-xs">
              {i18n.t('servers.tiles.cpuShort')}
              {formatTemperature(sensors.cpu.sensor.temperature, serversCtx.temperatureUnit.value)}
            </Badge>
          {/if}
          {#if sensors.disk}
            <Badge variant={severityBadgeVariant(sensors.disk.severity)} class="font-mono text-xs">
              {i18n.t('servers.tiles.diskShort')}
              {formatTemperature(sensors.disk.sensor.temperature, serversCtx.temperatureUnit.value)}
            </Badge>
          {/if}
        {:else}
          <span class="text-xs text-muted-foreground">{i18n.t('servers.tiles.noSensors')}</span>
        {/if}
      </div>
    </Card>
  </div>

  <!-- Time-Series Charts (disk read and write share one chart) -->
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <ServerMetricChart
      agentName={agentKey}
      mode="cpu_average"
      period={activePeriod}
      title={i18n.t('servers.charts.cpu_average')}
      unit="percent"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="memory_usage"
      period={activePeriod}
      title={i18n.t('servers.charts.memory_usage')}
      unit="bytes"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="disks_read_speed"
      secondaryMode="disks_write_speed"
      primaryPrefix={i18n.t('servers.charts.readPrefix')}
      secondaryPrefix={i18n.t('servers.charts.writePrefix')}
      period={activePeriod}
      title={i18n.t('servers.charts.disks_io_speed')}
      unit="bytes_per_sec"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="disks_iops"
      period={activePeriod}
      title={i18n.t('servers.charts.disks_iops')}
      unit="iops"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="disk_usage"
      period={activePeriod}
      title={i18n.t('servers.charts.disk_usage')}
      unit="bytes"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="network_speed"
      period={activePeriod}
      title={i18n.t('servers.charts.network_speed')}
      unit="bytes_per_sec"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="network_transfer"
      period={activePeriod}
      title={i18n.t('servers.charts.network_transfer')}
      unit="bytes"
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="sensor_temperature"
      period={activePeriod}
      title={i18n.t('servers.charts.sensor_temperature')}
      unit="temperature"
      temperatureUnit={serversCtx.temperatureUnit.value}
    />
    <ServerMetricChart
      agentName={agentKey}
      mode="gpu_usage"
      period={activePeriod}
      title={i18n.t('servers.charts.gpu_usage')}
      unit="percent"
      hideWhenEmpty
    />
  </div>
</div>
