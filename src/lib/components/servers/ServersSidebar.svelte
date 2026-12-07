<script lang="ts">
  import { goto } from '$app/navigation'
  import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronUp,
    Cpu,
    HardDrive,
    MemoryStick,
    Monitor,
    Plus,
    Server,
    Thermometer,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { Agent, GPUStat, SystemInfo } from '@/lib/api'
  import { formatBytes, formatTemperature, providerName } from '@/lib/format'
  import { extractSensors, selectDisks, type TemperatureSeverity } from '@/lib/stats-utils'
  import { Badge, Button, Skeleton, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'
  import { getServersContext, MAIN_SERVER_KEY } from './servers-store.svelte'

  interface Props {
    selectedAgent?: string | null
    onAddAgent?: () => void
  }

  let { selectedAgent = null, onAddAgent }: Props = $props()

  const serversCtx = getServersContext()
  let mobileListOpen = $state(false)

  interface ServerListItem {
    id: string
    isMain: boolean
    displayName: string
    subtitle: string
    infoKey: string
    agent: Agent | null
  }

  const serverItems = $derived.by((): ServerListItem[] => {
    const items: ServerListItem[] = [
      {
        id: '',
        isMain: true,
        displayName: serversCtx.mainServerDisplayName || MAIN_SERVER_KEY,
        subtitle: 'localhost',
        infoKey: MAIN_SERVER_KEY,
        agent: null,
      },
    ]
    for (const agent of serversCtx.agents) {
      items.push({
        id: agent.name,
        isMain: false,
        displayName: providerName(agent.name),
        subtitle: agent.addr,
        infoKey: agent.name,
        agent,
      })
    }
    return items
  })

  const normalizedSelected = $derived(selectedAgent ?? '')
  const activeItem = $derived(
    serverItems.find((item) => item.id === normalizedSelected) ?? serverItems[0]
  )
  const activeInfo = $derived(
    activeItem ? (serversCtx.systemInfoByAgent.get(activeItem.infoKey) ?? null) : null
  )

  function toggleTemperatureUnit() {
    serversCtx.temperatureUnit.value =
      serversCtx.temperatureUnit.value === 'celsius' ? 'fahrenheit' : 'celsius'
  }

  function selectServer(item: ServerListItem) {
    mobileListOpen = false
    const target = item.isMain ? '/servers' : `/servers/${encodeURIComponent(item.id)}`
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(target)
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

  const showList = $derived(viewport.isXl || mobileListOpen)
</script>

<aside
  aria-label={i18n.t('servers.sidebarLabel')}
  class={cn(
    'flex w-full flex-col bg-card/50',
    viewport.isXl && 'h-full'
  )}
>
  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
    {#if viewport.isXl}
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
            activeItem && serversCtx.isAgentOnline(activeItem.infoKey)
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
        onclick={toggleTemperatureUnit}
        aria-label={i18n.t('servers.toggleTempUnit')}
        title={i18n.t('servers.toggleTempUnit')}
        class="font-mono tabular-nums"
      >
        {serversCtx.temperatureUnit.value === 'celsius' ? '°C' : '°F'}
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
        !viewport.isXl && 'max-h-[55vh] border-t border-border/50 bg-background/60'
      )}
    >
      {#if !serversCtx.loaded && serversCtx.systemInfoByAgent.size === 0}
        <Skeleton class="h-28 w-full rounded-lg" />
        <Skeleton class="h-28 w-full rounded-lg" />
      {:else}
        {#each serverItems as item (item.id || '__main__')}
          {@const info = serversCtx.systemInfoByAgent.get(item.infoKey) ?? null}
          {@const isSelected = item.id === normalizedSelected}
          {@const isOnline = serversCtx.isAgentOnline(item.infoKey)}
          {@const lastSeenMs = serversCtx.getLastSeenMs(item.infoKey)}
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
                {:else if item.agent?.runtime}
                  <Badge variant="outline" class="font-mono text-[10px]">
                    {item.agent.runtime}
                  </Badge>
                {/if}
              </div>
            </div>

            {#if info}
              <div class="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
                <div class="flex items-center gap-1.5 text-muted-foreground">
                  <Cpu class="h-3.5 w-3.5 shrink-0 text-[var(--tone-cpu)]" />
                  <span class="truncate">{i18n.t('home.stats.cpu')}</span>
                  <span class="ml-auto font-mono font-medium text-foreground">
                    {info.cpu_average.toFixed(1)}%
                  </span>
                </div>

                <div class="flex items-center gap-1.5 text-muted-foreground">
                  <HardDrive class="h-3.5 w-3.5 shrink-0 text-[var(--tone-block)]" />
                  <span class="truncate">{i18n.t('home.stats.disk')}</span>
                  <span class="ml-auto font-mono font-medium text-foreground">
                    {topDiskPct !== null ? `${topDiskPct.toFixed(0)}%` : '—'}
                  </span>
                </div>

                <div class="col-span-2 flex items-center gap-1.5 text-muted-foreground">
                  <MemoryStick class="h-3.5 w-3.5 shrink-0 text-[var(--tone-mem)]" />
                  <span class="truncate">{i18n.t('home.stats.memory')}</span>
                  <span class="ml-auto font-mono font-medium text-foreground">
                    {formatBytes(info.memory?.used ?? 0, { precision: 1 })} / {formatBytes(
                      info.memory?.total ?? 0,
                      { precision: 1 }
                    )}
                  </span>
                </div>

                {#if gpuBusy !== null}
                  <div class="col-span-2 flex items-center gap-1.5 text-muted-foreground">
                    <Monitor class="h-3.5 w-3.5 shrink-0 text-[var(--chart-5)]" />
                    <span class="truncate">{i18n.t('servers.gpu')}</span>
                    <span class="ml-auto font-mono font-medium text-foreground">
                      {gpuBusy.toFixed(0)}%
                    </span>
                  </div>
                {/if}

                <div class="col-span-2 flex items-center gap-2 text-muted-foreground">
                  <span class="inline-flex items-center gap-1 font-mono text-[11px] text-foreground">
                    <ArrowUp class="h-3 w-3 text-[var(--tone-net)]" />
                    {formatBytes(info.network?.upload_speed ?? 0, { precision: 1, unit: '/s' })}
                  </span>
                  <span class="inline-flex items-center gap-1 font-mono text-[11px] text-foreground">
                    <ArrowDown class="h-3 w-3 text-[var(--chart-1)]" />
                    {formatBytes(info.network?.download_speed ?? 0, { precision: 1, unit: '/s' })}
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
                        serversCtx.temperatureUnit.value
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
                        serversCtx.temperatureUnit.value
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
