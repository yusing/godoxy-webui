<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  export type AlertVariant = 'default' | 'destructive' | 'warning' | 'success' | 'info'

  interface Props extends HTMLAttributes<HTMLDivElement> {
    variant?: AlertVariant
    title?: string
    icon?: Snippet
    children?: Snippet
    class?: string
  }

  let {
    variant = 'default',
    title,
    icon,
    children,
    class: className = '',
    ...rest
  }: Props = $props()

  const variantClasses: Record<AlertVariant, string> = {
    default: 'border-border bg-card text-foreground',
    destructive: 'border-destructive/40 bg-destructive/10 text-foreground',
    warning: 'border-warning/40 bg-warning/10 text-warning',
    success: 'border-success/40 bg-success/10 text-success',
    info: 'border-info/40 bg-info/10 text-info',
  }
</script>

<div
  role="alert"
  class={cn(
    'flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm',
    variantClasses[variant],
    className
  )}
  {...rest}
>
  {#if icon}
    <div class={cn('mt-0.5 shrink-0', variant === 'destructive' && 'text-destructive')}>
      {@render icon()}
    </div>
  {/if}
  <div class="min-w-0 flex-1 space-y-1">
    {#if title}
      <div class={cn('font-medium leading-snug', variant === 'destructive' && 'text-destructive')}>{title}</div>
    {/if}
    {#if children}
      <div class="text-xs leading-relaxed text-foreground/90">
        {@render children()}
      </div>
    {/if}
  </div>
</div>

