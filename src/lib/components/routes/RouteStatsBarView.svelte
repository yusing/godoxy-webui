<script lang="ts">
  import { Clock, Cpu, HardDrive, MemoryStick, Network, Server } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { ProxmoxNodeStats } from '@/lib/api'
  import { formatBytes } from '@/lib/format'
  import type { ComputedDockerStats, ParsedProxmoxLxcStats } from '@/lib/stats-utils'
  import { Badge, Skeleton } from '@/lib/ui'
  import { cn } from '@/lib/utils'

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

  const stripClass =
    'flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2 text-xs tabular-nums'
  const groupClass = 'flex flex-wrap items-center gap-x-4 gap-y-1.5'

  function pveStatusVariant(status: string) {
    if (status === 'running') return 'success' as const
    if (status === 'stopped') return 'destructive' as const
    return 'warning' as const
  }
</script>

<!-- Each strip has two groups: usage first, then I/O or host details. The groups share one line
     when they fit and otherwise wrap as whole groups, so a single metric never ends up alone. -->
{#snippet metric(Icon: typeof Cpu, iconClass: string, label: string, value: string, detail?: string)}
  <span class="inline-flex items-center gap-1.5 text-muted-foreground">
    <Icon class={cn('h-3.5 w-3.5 shrink-0', iconClass)} />
    <span>{label}</span>
    <span class="font-medium text-foreground">
      {value}
      {#if detail}
        <span class="font-normal text-muted-foreground">({detail})</span>
      {/if}
    </span>
  </span>
{/snippet}

{#if dockerStats}
  <div class={stripClass}>
    <div class={groupClass}>
      {@render metric(Cpu, 'text-tone-cpu', i18n.t('home.stats.cpu'), `${dockerStats.cpuPercent.toFixed(1)}%`)}
      {@render metric(
        MemoryStick,
        'text-tone-mem',
        i18n.t('home.stats.memory'),
        `${dockerStats.memoryPercent.toFixed(1)}%`,
        `${formatBytes(dockerStats.memoryUsage, { precision: 1 })} / ${formatBytes(dockerStats.memoryLimit, { precision: 1 })}`
      )}
    </div>
    <div class={groupClass}>
      {@render metric(
        Network,
        'text-tone-net',
        i18n.t('home.stats.network'),
        `↓ ${formatBytes(dockerStats.networkRx, { precision: 1 })} · ↑ ${formatBytes(dockerStats.networkTx, { precision: 1 })}`
      )}
      {@render metric(
        HardDrive,
        'text-tone-block',
        i18n.t('home.stats.disk'),
        `R ${formatBytes(dockerStats.blockRead, { precision: 1 })} · W ${formatBytes(dockerStats.blockWrite, { precision: 1 })}`
      )}
    </div>
  </div>
{:else if proxmoxLxcStats}
  <div class={stripClass}>
    <div class={groupClass}>
      <Badge variant={pveStatusVariant(proxmoxLxcStats.status)}>
        {proxmoxLxcStats.status}
      </Badge>
      {@render metric(Cpu, 'text-tone-cpu', i18n.t('home.stats.cpu'), proxmoxLxcStats.cpuPercent)}
      {@render metric(
        MemoryStick,
        'text-tone-mem',
        i18n.t('home.stats.memory'),
        proxmoxLxcStats.memPercent,
        proxmoxLxcStats.memUsageLimit
      )}
    </div>
    <div class={groupClass}>
      {@render metric(Network, 'text-tone-net', i18n.t('home.stats.network'), proxmoxLxcStats.netIO)}
      {@render metric(HardDrive, 'text-tone-block', i18n.t('home.stats.disk'), proxmoxLxcStats.blockIO)}
    </div>
  </div>
{:else if proxmoxNodeStats}
  <div class={stripClass}>
    <div class={groupClass}>
      <span class="inline-flex items-center gap-1.5 text-foreground">
        <Server class="h-3.5 w-3.5 text-tone-pve" />
        <span class="font-medium">{proxmoxNodeStats.pve_version || i18n.t('routes.proxmoxNode')}</span>
      </span>
      {@render metric(Cpu, 'text-tone-cpu', i18n.t('home.stats.cpu'), proxmoxNodeStats.cpu_usage)}
      {@render metric(
        MemoryStick,
        'text-tone-mem',
        i18n.t('home.stats.memory'),
        proxmoxNodeStats.mem_pct,
        `${proxmoxNodeStats.mem_usage} / ${proxmoxNodeStats.mem_total}`
      )}
      {@render metric(
        HardDrive,
        'text-tone-block',
        i18n.t('home.stats.disk'),
        proxmoxNodeStats.rootfs_pct,
        `${proxmoxNodeStats.rootfs_usage} / ${proxmoxNodeStats.rootfs_total}`
      )}
    </div>
    <div class={groupClass}>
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
  </div>
{:else if hasSource}
  <div class="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-muted/25 px-3.5 py-2">
    <Skeleton class="h-5 w-16" />
    <Skeleton class="h-5 w-32" />
    <Skeleton class="h-5 w-28" />
    <Skeleton class="h-5 w-28" />
  </div>
{/if}

