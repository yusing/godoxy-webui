<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  interface Props extends Omit<HTMLTextareaAttributes, 'value'> {
    value?: string
    ref?: HTMLTextAreaElement | null
    class?: string
  }

  let {
    value = $bindable(''),
    ref = $bindable(null),
    class: className = '',
    ...rest
  }: Props = $props()
</script>

<textarea
  bind:this={ref}
  bind:value
  class={cn(
    'flex min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
    className
  )}
  {...rest}
></textarea>

