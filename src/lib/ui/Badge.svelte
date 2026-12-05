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
    class?: string
    children?: Snippet
  }

  let { variant = 'default', class: className = '', children, ...rest }: Props = $props()

  const variantClasses: Record<BadgeVariant, string> = {
    default: 'bg-primary text-primary-foreground border-transparent',
    secondary: 'bg-secondary text-secondary-foreground border-transparent',
    outline: 'bg-transparent text-foreground border-border',
    destructive: 'bg-destructive/15 text-destructive border-destructive/30',
    success: 'bg-success/15 text-success border-success/30',
    warning: 'bg-warning/15 text-warning border-warning/30',
    info: 'bg-info/15 text-info border-info/30',
    muted: 'bg-muted text-muted-foreground border-border/60',
  }
</script>

<span
  class={cn(
    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap',
    variantClasses[variant],
    className
  )}
  {...rest}
>
  {@render children?.()}
</span>

