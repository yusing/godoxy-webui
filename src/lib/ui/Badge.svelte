<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  export type BadgeVariant =
    | 'default'
    | 'secondary'
    | 'outline'
    | 'destructive'
    | 'success'
    | 'warning'
    | 'info'
    | 'muted'

  interface Props extends HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant
    /** Force a leading dot for `muted`, e.g. when it is one status among dotted siblings. */
    dot?: boolean
    class?: string
    children?: Snippet
  }

  let {
    variant = 'default',
    dot = false,
    class: className = '',
    children,
    ...rest
  }: Props = $props()

  // Status variants render a colored dot before muted text. Neutral variants
  // (counts, versions, labels) render plain text: a dot there carries no meaning.
  const dotClasses: Partial<Record<BadgeVariant, string>> = {
    destructive: 'bg-destructive',
    success: 'bg-success',
    warning: 'bg-warning',
    info: 'bg-info',
  }

  const textClasses: Record<BadgeVariant, string> = {
    default: 'text-foreground',
    secondary: 'text-foreground',
    outline: 'text-foreground',
    destructive: 'text-muted-foreground',
    success: 'text-muted-foreground',
    warning: 'text-muted-foreground',
    info: 'text-muted-foreground',
    muted: 'text-muted-foreground',
  }

  const dotClass = $derived(
    dotClasses[variant] ?? (dot && variant === 'muted' ? 'bg-muted-foreground' : undefined)
  )
</script>

<span
  class={cn(
    'inline-flex items-center gap-1.5 text-xs font-medium leading-tight whitespace-nowrap',
    textClasses[variant],
    className
  )}
  {...rest}
>
  {#if dotClass}
    <span class={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotClass)} aria-hidden="true"></span>
  {/if}
  {@render children?.()}
</span>

