<script module lang="ts">
  import type { SystemInfoAggregateMode } from '@/lib/api'
  import type { ChartUnit } from './server-chart-utils'

  /** One aggregate stream as the chart receives it; see `ServerMetricChartView`. */
  export interface ServerChartFixture {
    entries: Record<string, unknown>[]
    /** Rows of the secondary stream (disk write speed), merged with prefixes like the live chart. */
    secondaryEntries?: Record<string, unknown>[]
    loaded: boolean
    failed?: boolean
  }

  export type ServerChartKey =
    | 'cpu_average'
    | 'memory_usage'
    | 'disks_io_speed'
    | 'disks_iops'
    | 'disk_usage'
    | 'network_speed'
    | 'network_transfer'
    | 'sensor_temperature'
    | 'gpu_usage'

  interface ChartSpec {
    key: ServerChartKey
    mode: SystemInfoAggregateMode
    secondaryMode?: SystemInfoAggregateMode
    titleKey: string
    unit: ChartUnit
    hideWhenEmpty?: boolean
  }

  // Disk read and write share one chart.
  const CHART_SPECS: readonly ChartSpec[] = [
    { key: 'cpu_average', titleKey: 'servers.charts.cpu_average', mode: 'cpu_average', unit: 'percent' },
    { key: 'memory_usage', titleKey: 'servers.charts.memory_usage', mode: 'memory_usage', unit: 'bytes' },
    {
      key: 'disks_io_speed',
      titleKey: 'servers.charts.disks_io_speed',
      mode: 'disks_read_speed',
      secondaryMode: 'disks_write_speed',
      unit: 'bytes_per_sec',
    },
    { key: 'disks_iops', titleKey: 'servers.charts.disks_iops', mode: 'disks_iops', unit: 'iops' },
    { key: 'disk_usage', titleKey: 'servers.charts.disk_usage', mode: 'disk_usage', unit: 'bytes' },
    { key: 'network_speed', titleKey: 'servers.charts.network_speed', mode: 'network_speed', unit: 'bytes_per_sec' },
    { key: 'network_transfer', titleKey: 'servers.charts.network_transfer', mode: 'network_transfer', unit: 'bytes' },
    { key: 'sensor_temperature', titleKey: 'servers.charts.sensor_temperature', mode: 'sensor_temperature', unit: 'temperature' },
    { key: 'gpu_usage', titleKey: 'servers.charts.gpu_usage', mode: 'gpu_usage', unit: 'percent', hideWhenEmpty: true },
  ]
</script>

<script lang="ts">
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
  import type { SystemInfo } from '@/lib/api'
  import { formatBytes, formatTemperature } from '@/lib/format'
  import type { MetricsPeriod, TemperatureUnit } from '@/lib/persisted.svelte'
  import { extractSensors, selectDisks, type TemperatureSeverity } from '@/lib/stats-utils'
  import { Badge, Card, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    computeCpuDelta,
    computeNetworkDelta,
    mergeAggregateEntries,
    METRICS_PERIODS,
  } from './server-chart-utils'
  import ServerMetricChart from './ServerMetricChart.svelte'
  import ServerMetricChartView from './ServerMetricChartView.svelte'

  interface Props {
    displayName: string
    address: string
    version?: string
    supportsTcp?: boolean
    supportsUdp?: boolean
    /** Latest `/metrics/all_system_info` sample; null until the server reports. */
    info: SystemInfo | null
    /** Sample before `info`, used for the CPU, network, and temperature deltas. */
    previousInfo?: SystemInfo | null
    period: MetricsPeriod
    temperatureUnit?: TemperatureUnit
    onSelectPeriod?: (period: MetricsPeriod) => void
    /** Agent name for live chart subscriptions; empty for the main server. */
    agentName?: string
    /**
     * Chart data keyed by chart. When set, charts render these fixtures instead of
     * subscribing; a missing key renders that chart as loading.
     */
    chartData?: Partial<Record<ServerChartKey, ServerChartFixture>>
  }

  let {
    displayName,
    address,
    version = '',
    supportsTcp = false,
    supportsUdp = false,
    info: currentInfo,
    previousInfo = null,
    period: activePeriod,
    temperatureUnit = 'celsius',
    onSelectPeriod,
    agentName = '',
    chartData,
  }: Props = $props()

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

  const readPrefix = $derived(i18n.t('servers.charts.readPrefix'))
  const writePrefix = $derived(i18n.t('servers.charts.writePrefix'))

  function fixtureEntries(spec: ChartSpec, fixture: ServerChartFixture): Record<string, unknown>[] {
    if (!spec.secondaryMode) return fixture.entries
    return mergeAggregateEntries(
      fixture.entries,
      fixture.secondaryEntries ?? [],
      readPrefix,
      writePrefix
    )
  }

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
          onclick={() => onSelectPeriod?.(periodOpt)}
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
                temperatureUnit === 'fahrenheit' ? cpuTempDelta * 1.8 : cpuTempDelta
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
              {formatTemperature(sensors.cpu.sensor.temperature, temperatureUnit)}
            </Badge>
          {/if}
          {#if sensors.disk}
            <Badge variant={severityBadgeVariant(sensors.disk.severity)} class="font-mono text-xs">
              {i18n.t('servers.tiles.diskShort')}
              {formatTemperature(sensors.disk.sensor.temperature, temperatureUnit)}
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
    {#each CHART_SPECS as spec (spec.key)}
      {@const title = i18n.t(spec.titleKey)}
      {#if chartData}
        {@const fixture = chartData[spec.key]}
        <ServerMetricChartView
          entries={fixture ? fixtureEntries(spec, fixture) : []}
          loaded={fixture?.loaded ?? false}
          failed={fixture?.failed ?? false}
          period={activePeriod}
          {title}
          unit={spec.unit}
          temperatureUnit={spec.unit === 'temperature' ? temperatureUnit : undefined}
          hideWhenEmpty={spec.hideWhenEmpty}
        />
      {:else}
        <ServerMetricChart
          {agentName}
          mode={spec.mode}
          secondaryMode={spec.secondaryMode}
          primaryPrefix={spec.secondaryMode ? readPrefix : ''}
          secondaryPrefix={spec.secondaryMode ? writePrefix : ''}
          period={activePeriod}
          {title}
          unit={spec.unit}
          temperatureUnit={spec.unit === 'temperature' ? temperatureUnit : undefined}
          hideWhenEmpty={spec.hideWhenEmpty}
        />
      {/if}
    {/each}
  </div>
</div>
