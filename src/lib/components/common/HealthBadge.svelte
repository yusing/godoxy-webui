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

  const dotClasses: Record<NormalizedHealth, string> = {
    healthy: 'bg-tone-running',
    unhealthy: 'bg-tone-stopped',
    napping: 'bg-tone-napping',
    starting: 'bg-tone-starting animate-pulse',
    unknown: 'bg-muted-foreground/60',
  }

  const fullLabel = $derived(i18n.t(`health.${normalized}`))
  const displayLabel = $derived(compact ? i18n.t(`health.compact.${normalized}`) : fullLabel)
</script>

<!-- Same dot + muted text style as the shared Badge. -->
<span
  class={cn(
    'inline-flex items-center gap-1.5 font-medium leading-none whitespace-nowrap text-muted-foreground',
    compact
      ? 'font-mono text-[10px] font-semibold tracking-wide'
      : size === 'sm'
        ? 'text-[11px]'
        : 'text-xs',
    className
  )}
  title={fullLabel}
>
  <span class={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotClasses[normalized])} aria-hidden="true"
  ></span>
  {#if showLabel}
    <span>{displayLabel}</span>
  {/if}
</span>

