<script lang="ts">
  import { i18n } from '@/i18n/index.svelte'
  import { cn } from '@/lib/utils'
  import type { HealthStatus } from '@/types/health'

  type NormalizedHealth = 'healthy' | 'unhealthy' | 'napping' | 'starting' | 'unknown'

  interface Props {
    status?: HealthStatus | string | null
    showLabel?: boolean
    compact?: boolean
    size?: 'sm' | 'md'
    class?: string
  }

  let {
    status,
    showLabel = true,
    compact = false,
    size = 'sm',
    class: className = '',
  }: Props = $props()

  const normalized = $derived.by<NormalizedHealth>(() => {
    switch (status) {
      case 'healthy':
        return 'healthy'
      case 'unhealthy':
      case 'error':
        return 'unhealthy'
      case 'napping':
        return 'napping'
      case 'starting':
        return 'starting'
      default:
        return 'unknown'
    }
  })

  const styles: Record<NormalizedHealth, { dot: string; badge: string }> = {
    healthy: {
      dot: 'bg-tone-running',
      badge: 'border-tone-running/30 bg-tone-running/12 text-tone-running',
    },
    unhealthy: {
      dot: 'bg-tone-stopped',
      badge: 'border-tone-stopped/30 bg-tone-stopped/12 text-tone-stopped',
    },
    napping: {
      dot: 'bg-tone-napping',
      badge: 'border-tone-napping/30 bg-tone-napping/12 text-tone-napping',
    },
    starting: {
      dot: 'bg-tone-starting animate-pulse',
      badge: 'border-tone-starting/30 bg-tone-starting/12 text-tone-starting',
    },
    unknown: {
      dot: 'bg-muted-foreground/60',
      badge: 'border-border bg-muted text-muted-foreground',
    },
  }

  const fullLabel = $derived(i18n.t(`health.${normalized}`))
  const displayLabel = $derived(compact ? i18n.t(`health.compact.${normalized}`) : fullLabel)
</script>

<span
  class={cn(
    'inline-flex items-center gap-1.5 rounded-full border font-medium leading-none whitespace-nowrap',
    compact
      ? 'px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide'
      : size === 'sm'
        ? 'px-2 py-0.5 text-[11px]'
        : 'px-2.5 py-1 text-xs',
    styles[normalized].badge,
    className
  )}
  title={fullLabel}
>
  {#if !compact}
    <span class={cn('h-1.5 w-1.5 shrink-0 rounded-full', styles[normalized].dot)}></span>
  {/if}
  {#if showLabel}
    <span>{displayLabel}</span>
  {/if}
</span>

