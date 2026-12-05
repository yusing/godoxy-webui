<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link'
  export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

  interface Props extends HTMLButtonAttributes {
    variant?: ButtonVariant
    size?: ButtonSize
    class?: string
    children?: Snippet
  }

  let {
    variant = 'default',
    size = 'md',
    type = 'button',
    class: className = '',
    children,
    ...rest
  }: Props = $props()

  const variantClasses: Record<ButtonVariant, string> = {
    default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    outline:
      'border border-border bg-card text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground',
    ghost: 'hover:bg-accent hover:text-accent-foreground',
    destructive: 'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90',
    link: 'text-primary underline-offset-4 hover:underline',
  }

  const sizeClasses: Record<ButtonSize, string> = {
    xs: 'h-7 rounded-sm px-2 text-xs gap-1',
    sm: 'h-8 rounded-md px-3 text-xs gap-1.5',
    md: 'h-9 rounded-md px-3.5 text-sm gap-2',
    lg: 'h-10 rounded-md px-5 text-sm gap-2',
    icon: 'h-9 w-9 rounded-md p-0',
    'icon-sm': 'h-8 w-8 rounded-md p-0',
  }
</script>

<button
  {type}
  class={cn(
    'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    variantClasses[variant],
    variant === 'ghost' && !/(?:^|\s)text-/.test(className) && 'text-foreground',
    sizeClasses[size],
    className
  )}
  {...rest}
>
  {@render children?.()}
</button>

