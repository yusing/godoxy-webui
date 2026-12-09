<script module lang="ts">
  import type { SystemInfo } from '@/lib/api'

  export interface ServersSidebarItem {
    /** Agent name; empty for the main server. */
    id: string
    isMain: boolean
    displayName: string
    /** Address shown while no telemetry has arrived. */
    subtitle: string
    /** Container runtime badge for agents. */
    runtime?: string
    /** Latest telemetry sample; null shows the waiting state. */
    info: SystemInfo | null
    online: boolean
    /** Time of the last telemetry sample, in milliseconds. */
    lastSeenMs: number | null
  }
</script>

<script lang="ts">
  import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronUp,
    Cpu,
    HardDrive,
    MemoryStick,
    Monitor,
    Network,
    Plus,
    Server,
    Thermometer,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { GPUStat } from '@/lib/api'
  import { formatBytes, formatTemperature } from '@/lib/format'
  import type { TemperatureUnit } from '@/lib/persisted.svelte'
  import { extractSensors, selectDisks, type TemperatureSeverity } from '@/lib/stats-utils'
  import { Badge, Button, Skeleton, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'

  interface Props {
    /** Main server first, then agents. */
    items: ServersSidebarItem[]
    /** Agent name of the open server; null or empty for the main server. */
    selectedAgent?: string | null
    /** Shows list skeletons. */
    loading?: boolean
    temperatureUnit?: TemperatureUnit
    /** Wide layout shows the full list; narrow layout collapses it behind a toggle. */
    wide?: boolean
    /** Narrow layout only: whether the list is expanded. */
    listOpen?: boolean
    onSelect?: (item: ServersSidebarItem) => void
    onToggleTemperatureUnit?: () => void
    onAddAgent?: () => void
  }

  let {
    items: serverItems,
    selectedAgent = null,
    loading = false,
    temperatureUnit = 'celsius',
    wide = true,
    listOpen: mobileListOpen = $bindable(false),
    onSelect,
    onToggleTemperatureUnit,
    onAddAgent,
  }: Props = $props()

  const normalizedSelected = $derived(selectedAgent ?? '')
  const activeItem = $derived(
    serverItems.find((item) => item.id === normalizedSelected) ?? serverItems[0]
  )

  function selectServer(item: ServersSidebarItem) {
    mobileListOpen = false
    onSelect?.(item)
  }

  function getGpuBusyPercent(gpus: GPUStat[] | null | undefined): number | null {
    if (!gpus || gpus.length === 0) return null
    let maxBusy = -1
    for (const gpu of gpus) {
      if (!gpu.engines) continue
      for (const val of Object.values(gpu.engines)) {
        if (typeof val === 'number' && Number.isFinite(val) && val > maxBusy) {
          maxBusy = val
        }
      }
    }
    return maxBusy >= 0 ? maxBusy : null
  }

  function severityBadgeVariant(severity: TemperatureSeverity): BadgeVariant {
    if (severity === 'critical') return 'destructive'
    if (severity === 'warning') return 'warning'
    return 'muted'
  }

  function getTopDiskPercent(info: SystemInfo): number | null {
    const { rootDisk } = selectDisks(info.disks)
    if (!rootDisk || !Number.isFinite(rootDisk.stat.used_percent)) return null
    return rootDisk.stat.used_percent
  }

  function formatSampleTime(ms: number | null): string {
    if (!ms) return ''
    return new Intl.DateTimeFormat(i18n.locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(ms))
  }

  const showList = $derived(wide || mobileListOpen)
</script>

<aside
  aria-label={i18n.t('servers.sidebarLabel')}
  class={cn(
    'flex w-full flex-col bg-card/50',
    wide && 'h-full'
  )}
>
  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
    {#if wide}
      <div class="flex items-center gap-2 min-w-0">
        <Server class="h-4 w-4 shrink-0 text-muted-foreground" />
        <h2 class="truncate text-sm font-semibold text-foreground">{i18n.t('nav.servers')}</h2>
        <Badge variant="muted" class="tabular-nums">{serverItems.length}</Badge>
      </div>
    {:else}
      <button
        type="button"
        onclick={() => {
          mobileListOpen = !mobileListOpen
        }}
        aria-expanded={mobileListOpen}
        class="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-accent/60 cursor-pointer"
      >
        <span
          class={cn(
            'h-2 w-2 shrink-0 rounded-full',
            activeItem?.online
              ? 'bg-success'
              : 'bg-muted-foreground/40'
          )}
        ></span>
        <span class="truncate text-sm font-semibold text-foreground">
          {activeItem?.displayName ?? i18n.t('nav.servers')}
        </span>
        <Badge variant="muted" class="tabular-nums">{serverItems.length}</Badge>
        {#if mobileListOpen}
          <ChevronUp class="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
        {:else}
          <ChevronDown class="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
        {/if}
      </button>
    {/if}

    <div class="flex shrink-0 items-center gap-1.5">
      <Button
        variant="outline"
        size="xs"
        onclick={() => onToggleTemperatureUnit?.()}
        aria-label={i18n.t('servers.toggleTempUnit')}
        title={i18n.t('servers.toggleTempUnit')}
        class="font-mono tabular-nums"
      >
        {temperatureUnit === 'celsius' ? '°C' : '°F'}
      </Button>
      <Button variant="default" size="xs" onclick={() => onAddAgent?.()}>
        <Plus class="h-3.5 w-3.5" />
        <span>{i18n.t('servers.addAgent.trigger')}</span>
      </Button>
    </div>
  </div>

  {#if showList}
    <div
      role="listbox"
      aria-label={i18n.t('servers.sidebarLabel')}
      class={cn(
        'flex-1 space-y-2 overflow-y-auto p-3',
        !wide && 'max-h-[55vh] border-t border-border/50 bg-background/60'
      )}
    >
      {#if loading}
        <Skeleton class="h-28 w-full rounded-lg" />
        <Skeleton class="h-28 w-full rounded-lg" />
      {:else}
        {#each serverItems as item (item.id || '__main__')}
          {@const info = item.info}
          {@const isSelected = item.id === normalizedSelected}
          {@const isOnline = item.online}
          {@const lastSeenMs = item.lastSeenMs}
          {@const topDiskPct = info ? getTopDiskPercent(info) : null}
          {@const gpuBusy = info ? getGpuBusyPercent(info.gpus) : null}
          {@const sensors = info ? extractSensors(info.sensors) : { cpu: null, disk: null }}
          <button
            type="button"
            role="option"
            aria-selected={isSelected}
            onclick={() => selectServer(item)}
            class={cn(
              'w-full rounded-lg border p-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring',
              isSelected
                ? 'border-primary/60 bg-accent/60 shadow-xs'
                : 'border-border bg-card hover:border-border/80 hover:bg-accent/30'
            )}
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <span
                  class={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    isOnline ? 'bg-success' : 'bg-muted-foreground/40'
                  )}
                  title={isOnline ? i18n.t('servers.online') : i18n.t('servers.offline')}
                ></span>
                <span class="truncate text-sm font-semibold text-foreground">
                  {item.displayName}
                </span>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                {#if lastSeenMs}
                  <span class="font-mono text-[10px] text-muted-foreground tabular-nums">
                    @ {formatSampleTime(lastSeenMs)}
                  </span>
                {/if}
                {#if item.isMain}
                  <Badge variant="secondary" class="text-[10px]">
                    {i18n.t('servers.mainServer')}
                  </Badge>
                {:else if item.runtime}
                  <Badge variant="outline" class="font-mono text-[10px]">
                    {item.runtime}
                  </Badge>
                {/if}
              </div>
            </div>

            {#if info}
              <!-- One label/value row per metric so every value lines up on the right edge. -->
              <div class="mt-2.5 flex flex-col gap-1.5 text-xs tabular-nums">
                <div class="flex items-center gap-1.5 text-muted-foreground">
                  <Cpu class="h-3.5 w-3.5 shrink-0 text-tone-cpu" />
                  <span class="truncate">{i18n.t('home.stats.cpu')}</span>
                  <span class="ml-auto font-mono font-medium text-foreground">
                    {info.cpu_average.toFixed(1)}%
                  </span>
                </div>

                <div class="flex items-center gap-1.5 text-muted-foreground">
                  <MemoryStick class="h-3.5 w-3.5 shrink-0 text-tone-mem" />
                  <span class="truncate">{i18n.t('home.stats.memory')}</span>
                  <span class="ml-auto font-mono font-medium whitespace-nowrap text-foreground">
                    {formatBytes(info.memory?.used ?? 0, { precision: 1 })} / {formatBytes(
                      info.memory?.total ?? 0,
                      { precision: 1 }
                    )}
                  </span>
                </div>

                <div class="flex items-center gap-1.5 text-muted-foreground">
                  <HardDrive class="h-3.5 w-3.5 shrink-0 text-tone-block" />
                  <span class="truncate">{i18n.t('home.stats.disk')}</span>
                  <span class="ml-auto font-mono font-medium text-foreground">
                    {topDiskPct !== null ? `${topDiskPct.toFixed(0)}%` : '—'}
                  </span>
                </div>

                {#if gpuBusy !== null}
                  <div class="flex items-center gap-1.5 text-muted-foreground">
                    <Monitor class="h-3.5 w-3.5 shrink-0 text-chart-5" />
                    <span class="truncate">{i18n.t('servers.gpu')}</span>
                    <span class="ml-auto font-mono font-medium text-foreground">
                      {gpuBusy.toFixed(0)}%
                    </span>
                  </div>
                {/if}

                <div class="flex items-start gap-1.5 text-muted-foreground">
                  <Network class="mt-px h-3.5 w-3.5 shrink-0 text-tone-net" />
                  <span class="shrink-0">{i18n.t('home.stats.network')}</span>
                  <!-- Wide readings (four-digit KB/s) wrap the download speed onto a second
                       right-aligned line instead of clipping the label. -->
                  <span
                    class="ml-auto flex min-w-0 flex-wrap justify-end gap-x-2 gap-y-0.5 font-mono font-medium whitespace-nowrap text-foreground"
                  >
                    <span
                      class="inline-flex items-center gap-0.5"
                      title={i18n.t('home.stats.upload')}
                    >
                      <ArrowUp class="h-3 w-3 text-tone-net" aria-hidden="true" />
                      <span class="sr-only">{i18n.t('home.stats.upload')}</span>
                      {formatBytes(info.network?.upload_speed ?? 0, { precision: 1, unit: '/s' })}
                    </span>
                    <span
                      class="inline-flex items-center gap-0.5"
                      title={i18n.t('home.stats.download')}
                    >
                      <ArrowDown class="h-3 w-3 text-tone-cpu" aria-hidden="true" />
                      <span class="sr-only">{i18n.t('home.stats.download')}</span>
                      {formatBytes(info.network?.download_speed ?? 0, { precision: 1, unit: '/s' })}
                    </span>
                  </span>
                </div>
              </div>

              {#if sensors.cpu || sensors.disk}
                <div class="mt-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                  {#if sensors.cpu}
                    <Badge
                      variant={severityBadgeVariant(sensors.cpu.severity)}
                      class="gap-1 font-mono text-[10px]"
                    >
                      <Thermometer class="h-3 w-3" />
                      {i18n.t('home.stats.cpu')}
                      {formatTemperature(
                        sensors.cpu.sensor.temperature,
                        temperatureUnit
                      )}
                    </Badge>
                  {/if}
                  {#if sensors.disk}
                    <Badge
                      variant={severityBadgeVariant(sensors.disk.severity)}
                      class="gap-1 font-mono text-[10px]"
                    >
                      <Thermometer class="h-3 w-3" />
                      {i18n.t('servers.nvme')}
                      {formatTemperature(
                        sensors.disk.sensor.temperature,
                        temperatureUnit
                      )}
                    </Badge>
                  {/if}
                </div>
              {/if}
            {:else}
              <div class="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span class="truncate font-mono text-[11px]">{item.subtitle}</span>
                <span>{i18n.t('servers.waitingTelemetry')}</span>
              </div>
            {/if}
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</aside>
