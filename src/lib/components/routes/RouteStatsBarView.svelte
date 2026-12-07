<script lang="ts">
  import { Clock, Cpu, HardDrive, MemoryStick, Network, Server } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { ProxmoxNodeStats } from '@/lib/api'
  import { formatBytes } from '@/lib/format'
  import type { ComputedDockerStats, ParsedProxmoxLxcStats } from '@/lib/stats-utils'
  import { Badge, Skeleton } from '@/lib/ui'

  interface Props {
    /** Latest Docker container sample. Takes precedence over the Proxmox samples. */
    dockerStats?: ComputedDockerStats | null
    /** Latest Proxmox LXC/VM sample. */
    proxmoxLxcStats?: ParsedProxmoxLxcStats | null
    /** Latest Proxmox node sample (node-level routes, no VMID). */
    proxmoxNodeStats?: ProxmoxNodeStats | null
    /** The route has a Docker or Proxmox telemetry source; shows a skeleton until the first sample. */
    hasSource?: boolean
  }

  let {
    dockerStats = null,
    proxmoxLxcStats = null,
    proxmoxNodeStats = null,
    hasSource = false,
  }: Props = $props()

  function pveStatusVariant(status: string) {
    if (status === 'running') return 'success' as const
    if (status === 'stopped') return 'destructive' as const
    return 'warning' as const
  }
</script>

{#if dockerStats}
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2 text-xs tabular-nums">
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Cpu class="h-3.5 w-3.5 text-tone-cpu" />
      <span class="font-medium">{dockerStats.cpuPercent.toFixed(1)}%</span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <MemoryStick class="h-3.5 w-3.5 text-tone-mem" />
      <span class="font-medium">
        {dockerStats.memoryPercent.toFixed(1)}%
        <span class="font-normal text-muted-foreground">
          ({formatBytes(dockerStats.memoryUsage, { precision: 1 })} / {formatBytes(dockerStats.memoryLimit, { precision: 1 })})
        </span>
      </span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Network class="h-3.5 w-3.5 text-tone-net" />
      <span class="font-medium">
        ↓ {formatBytes(dockerStats.networkRx, { precision: 1 })} · ↑ {formatBytes(dockerStats.networkTx, { precision: 1 })}
      </span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <HardDrive class="h-3.5 w-3.5 text-tone-block" />
      <span class="font-medium">
        R {formatBytes(dockerStats.blockRead, { precision: 1 })} · W {formatBytes(dockerStats.blockWrite, { precision: 1 })}
      </span>
    </span>
  </div>
{:else if proxmoxLxcStats}
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2 text-xs tabular-nums">
    <Badge variant={pveStatusVariant(proxmoxLxcStats.status)}>
      {proxmoxLxcStats.status}
    </Badge>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Cpu class="h-3.5 w-3.5 text-tone-cpu" />
      <span class="font-medium">{proxmoxLxcStats.cpuPercent}</span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <MemoryStick class="h-3.5 w-3.5 text-tone-mem" />
      <span class="font-medium">{proxmoxLxcStats.memPercent} <span class="font-normal text-muted-foreground">({proxmoxLxcStats.memUsageLimit})</span></span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Network class="h-3.5 w-3.5 text-tone-net" />
      <span class="font-medium">{proxmoxLxcStats.netIO}</span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <HardDrive class="h-3.5 w-3.5 text-tone-block" />
      <span class="font-medium">{proxmoxLxcStats.blockIO}</span>
    </span>
  </div>
{:else if proxmoxNodeStats}
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2 text-xs tabular-nums">
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Server class="h-3.5 w-3.5 text-tone-pve" />
      <span class="font-medium">{proxmoxNodeStats.pve_version || i18n.t('routes.proxmoxNode')}</span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <Cpu class="h-3.5 w-3.5 text-tone-cpu" />
      <span class="font-medium">{proxmoxNodeStats.cpu_usage}</span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <MemoryStick class="h-3.5 w-3.5 text-tone-mem" />
      <span class="font-medium">
        {proxmoxNodeStats.mem_pct}
        <span class="font-normal text-muted-foreground">({proxmoxNodeStats.mem_usage} / {proxmoxNodeStats.mem_total})</span>
      </span>
    </span>
    <span class="inline-flex items-center gap-1.5 text-foreground">
      <HardDrive class="h-3.5 w-3.5 text-tone-block" />
      <span class="font-medium">
        {proxmoxNodeStats.rootfs_pct}
        <span class="font-normal text-muted-foreground">({proxmoxNodeStats.rootfs_usage} / {proxmoxNodeStats.rootfs_total})</span>
      </span>
    </span>
    <span class="text-muted-foreground">
      {i18n.t('routes.loadAvg')}: <span class="font-mono text-foreground">{proxmoxNodeStats.load_avg_1m} / {proxmoxNodeStats.load_avg_5m} / {proxmoxNodeStats.load_avg_15m}</span>
    </span>
    {#if proxmoxNodeStats.uptime}
      <span class="inline-flex items-center gap-1 text-muted-foreground">
        <Clock class="h-3 w-3" />
        <span class="text-foreground">{proxmoxNodeStats.uptime}</span>
      </span>
    {/if}
    {#if proxmoxNodeStats.kernel_version}
      <span class="font-mono text-muted-foreground">
        {i18n.t('routes.cards.kernel')}: <span class="text-foreground">{proxmoxNodeStats.kernel_version}</span>
      </span>
    {/if}
    {#if proxmoxNodeStats.cpu_model}
      <span class="text-muted-foreground">
        {i18n.t('routes.cards.cpuModel')}: <span class="text-foreground">{proxmoxNodeStats.cpu_model}</span>
      </span>
    {/if}
  </div>
{:else if hasSource}
  <div class="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2">
    <Skeleton class="h-5 w-16" />
    <Skeleton class="h-5 w-32" />
    <Skeleton class="h-5 w-28" />
    <Skeleton class="h-5 w-28" />
  </div>
{/if}

