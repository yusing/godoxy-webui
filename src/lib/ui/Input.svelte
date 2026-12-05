<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  interface Props extends Omit<HTMLInputAttributes, 'value'> {
    value?: string | number
    ref?: HTMLInputElement | null
    class?: string
  }

  let {
    value = $bindable(''),
    ref = $bindable(null),
    type = 'text',
    class: className = '',
    ...rest
  }: Props = $props()
</script>

<input
  bind:this={ref}
  bind:value
  {type}
  class={cn(
    'flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
    className
  )}
  {...rest}
/>

