<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteStatus } from '@/lib/api'
  import { formatRelTime } from '@/lib/format'
  import { cn } from '@/lib/utils'
  import { computeUptimeBarCount } from './routes-utils'

  interface Props {
    statuses?: RouteStatus[]
    class?: string
  }

  let { statuses = [], class: className = '' }: Props = $props()

  let containerEl = $state<HTMLDivElement | null>(null)
  let barCount = $state(12)
  let hoveredIdx = $state<number | null>(null)

  $effect(() => {
    const el = containerEl
    if (!el || typeof ResizeObserver === 'undefined') return
    barCount = computeUptimeBarCount(el.clientWidth)
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        barCount = computeUptimeBarCount(entry.contentRect.width)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  })

  const slots = $derived.by<(RouteStatus | null)[]>(() => {
    const slice = statuses.slice(-barCount)
    const padCount = Math.max(0, barCount - slice.length)
    return [...Array.from<null>({ length: padCount }).fill(null), ...slice]
  })

  function barColor(status?: RouteStatus['status'] | null): string {
    switch (status) {
      case 'healthy':
        return 'bg-tone-running'
      case 'unhealthy':
        return 'bg-tone-stopped'
      case 'napping':
        return 'bg-tone-napping'
      case 'starting':
        return 'bg-tone-starting'
      default:
        return 'bg-muted-foreground/25'
    }
  }

  const hoveredSlot = $derived(hoveredIdx !== null ? (slots[hoveredIdx] ?? null) : null)
</script>

<div
  bind:this={containerEl}
  class={cn('relative flex h-[18px] w-full items-center gap-[2px]', className)}
  onmouseleave={() => {
    hoveredIdx = null
  }}
  role="presentation"
>
  {#each slots as slot, idx (idx)}
    <span
      role="presentation"
      onmouseenter={() => {
        hoveredIdx = slot ? idx : null
      }}
      class={cn(
        'h-[18px] w-[6px] shrink-0 rounded-[2px] transition-opacity',
        barColor(slot?.status),
        hoveredIdx !== null && hoveredIdx !== idx && 'opacity-65'
      )}
    ></span>
  {/each}

  {#if hoveredSlot}
    <div
      class="pointer-events-none absolute -top-9 right-0 z-30 flex items-center gap-2 rounded-md border border-border bg-popover px-2 py-1 text-[10px] text-popover-foreground shadow-md whitespace-nowrap tabular-nums"
    >
      <span class="font-semibold">{i18n.t(`health.${hoveredSlot.status}`)}</span>
      <span class="text-muted-foreground">{formatRelTime(hoveredSlot.timestamp, Date.now(), i18n.locale)}</span>
      <span class="font-mono">{Math.round(hoveredSlot.latency)}ms</span>
    </div>
  {/if}
</div>

