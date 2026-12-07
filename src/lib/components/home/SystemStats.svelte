<script lang="ts">
  import { ArrowDown, ArrowUp, Clock, Cpu, HardDrive, MemoryStick, Network } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { StatsResponse, SystemInfo } from '@/lib/api'
  import { formatBytes, formatGoDuration } from '@/lib/format'
  import { createPref } from '@/lib/persisted.svelte'
  import { selectDisks } from '@/lib/stats-utils'
  import { Skeleton } from '@/lib/ui'
  import { wsManager } from '@/lib/ws-manager.svelte'

  let systemInfo = $state<SystemInfo | null>(null)
  let stats = $state<StatsResponse | null>(null)

  const secondDrivePref = createPref('home.selectedSecondDrive')

  $effect(() => {
    const subSys = wsManager.subscribe<SystemInfo>({
      endpoint: '/metrics/system_info',
      query: { interval: '2s' },
      onMessage: (data) => {
        systemInfo = data
      },
    })
    const subStats = wsManager.subscribe<StatsResponse>({
      endpoint: '/stats',
      onMessage: (data) => {
        stats = data
      },
    })

    return () => {
      subSys.unsubscribe()
      subStats.unsubscribe()
      secondDrivePref.destroy()
    }
  })

  const diskSelection = $derived(selectDisks(systemInfo?.disks, secondDrivePref.value))

  const cpuPercent = $derived(
    systemInfo ? Math.round((systemInfo.cpu_average ?? 0) * 100) / 100 : null
  )
  const memPercent = $derived(
    systemInfo?.memory ? Math.round((systemInfo.memory.used_percent ?? 0) * 100) / 100 : null
  )
  const rootDisk = $derived(diskSelection.rootDisk)
  const rootDiskPercent = $derived(
    rootDisk ? Math.round((rootDisk.stat.used_percent ?? 0) * 100) / 100 : null
  )
  const secondDisk = $derived(
    diskSelection.selectedSecondDrive
      ? (diskSelection.sortedDisks.find((d) => d.path === diskSelection.selectedSecondDrive) ??
          null)
      : null
  )
  const uptimeText = $derived(
    stats && typeof stats.uptime === 'number' ? formatGoDuration(stats.uptime * 1e9) : null
  )

  function clampPct(value: number | null): number {
    if (value === null || !Number.isFinite(value)) return 0
    return Math.max(0, Math.min(100, value))
  }
</script>

<section
  aria-label={i18n.t('home.stats.ariaLabel')}
  class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
>
  <div
    class="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-xs"
  >
    <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span class="truncate font-medium">{i18n.t('home.stats.uptime')}</span>
      <Clock class="h-3.5 w-3.5 shrink-0 text-primary" />
    </div>
    {#if uptimeText !== null}
      <div class="truncate text-base font-semibold tracking-tight tabular-nums text-foreground">
        {uptimeText}
      </div>
    {:else}
      <Skeleton class="h-5 w-20" />
    {/if}
  </div>

  <div
    class="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-xs"
  >
    <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span class="truncate font-medium">{i18n.t('home.stats.cpu')}</span>
      <Cpu class="h-3.5 w-3.5 shrink-0 text-tone-cpu" />
    </div>
    {#if cpuPercent !== null}
      <div class="space-y-1.5">
        <div class="text-base font-semibold tracking-tight tabular-nums text-foreground">
          {cpuPercent.toFixed(2)}%
        </div>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full bg-tone-cpu transition-[width] duration-300"
            style:width="{clampPct(cpuPercent)}%"
          ></div>
        </div>
      </div>
    {:else}
      <div class="space-y-1.5">
        <Skeleton class="h-6 w-16" />
        <Skeleton class="h-1.5 w-full" />
      </div>
    {/if}
  </div>

  <div
    class="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-xs"
  >
    <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span class="truncate font-medium">{i18n.t('home.stats.memory')}</span>
      <MemoryStick class="h-3.5 w-3.5 shrink-0 text-tone-mem" />
    </div>
    {#if systemInfo?.memory && memPercent !== null}
      <div class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-2">
          <span class="text-base font-semibold tracking-tight tabular-nums text-foreground">
            {memPercent.toFixed(2)}%
          </span>
          <span class="truncate text-[11px] text-muted-foreground tabular-nums">
            {formatBytes(systemInfo.memory.used, { precision: 1 })} / {formatBytes(systemInfo.memory.total, { precision: 1 })}
          </span>
        </div>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full bg-tone-mem transition-[width] duration-300"
            style:width="{clampPct(memPercent)}%"
          ></div>
        </div>
      </div>
    {:else}
      <div class="space-y-1.5">
        <Skeleton class="h-6 w-24" />
        <Skeleton class="h-1.5 w-full" />
      </div>
    {/if}
  </div>

  <div
    class="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-xs"
  >
    <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span class="truncate font-medium">
        {i18n.t('home.stats.disk')}
        {#if rootDisk}
          <span class="font-mono text-[11px]">({rootDisk.path})</span>
        {/if}
      </span>
      <HardDrive class="h-3.5 w-3.5 shrink-0 text-tone-block" />
    </div>
    {#if rootDisk && rootDiskPercent !== null}
      <div class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-2">
          <span class="text-base font-semibold tracking-tight tabular-nums text-foreground">
            {rootDiskPercent.toFixed(1)}%
          </span>
          <span class="truncate text-[11px] text-muted-foreground tabular-nums">
            {formatBytes(rootDisk.stat.used, { precision: 1 })} / {formatBytes(rootDisk.stat.total, { precision: 1 })}
          </span>
        </div>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full bg-tone-block transition-[width] duration-300"
            style:width="{clampPct(rootDiskPercent)}%"
          ></div>
        </div>
        {#if secondDisk}
          <div
            class="hidden items-center justify-between gap-1.5 pt-0.5 text-[11px] text-muted-foreground xl:flex"
          >
            <span class="truncate font-mono">{secondDisk.path}</span>
            <span class="shrink-0 tabular-nums">
              {formatBytes(secondDisk.stat.used, { precision: 1 })} / {formatBytes(secondDisk.stat.total, { precision: 1 })}
            </span>
          </div>
        {/if}
      </div>
    {:else}
      <div class="space-y-1.5">
        <Skeleton class="h-6 w-24" />
        <Skeleton class="h-1.5 w-full" />
      </div>
    {/if}
  </div>

  <div
    class="col-span-2 flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-xs sm:col-span-1 sm:flex-col sm:items-stretch sm:justify-between sm:gap-2"
  >
    <div
      class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground sm:justify-between sm:gap-2"
    >
      <span class="truncate font-medium">{i18n.t('home.stats.network')}</span>
      <Network class="h-3.5 w-3.5 shrink-0 text-tone-net" />
    </div>
    {#if systemInfo?.network}
      <div
        class="ml-auto flex shrink-0 items-center gap-3 text-xs whitespace-nowrap tabular-nums sm:ml-0 sm:flex-col sm:items-stretch sm:gap-0.5"
      >
        <div class="flex items-center justify-between gap-1.5 sm:gap-2">
          <span class="inline-flex items-center gap-1 text-muted-foreground">
            <ArrowUp class="h-3 w-3 text-tone-net" />
            <span>{i18n.t('home.stats.upload')}</span>
          </span>
          <span class="font-semibold text-foreground">
            {formatBytes(systemInfo.network.upload_speed ?? 0, { precision: 1, unit: '/s' })}
          </span>
        </div>
        <div class="flex items-center justify-between gap-1.5 sm:gap-2">
          <span class="inline-flex items-center gap-1 text-muted-foreground">
            <ArrowDown class="h-3 w-3 text-tone-cpu" />
            <span>{i18n.t('home.stats.download')}</span>
          </span>
          <span class="font-semibold text-foreground">
            {formatBytes(systemInfo.network.download_speed ?? 0, { precision: 1, unit: '/s' })}
          </span>
        </div>
      </div>
    {:else}
      <div
        class="ml-auto flex shrink-0 items-center gap-3 sm:ml-0 sm:flex-col sm:items-stretch sm:gap-1"
      >
        <Skeleton class="h-4 w-24" />
        <Skeleton class="h-4 w-20" />
      </div>
    {/if}
  </div>
</section>

