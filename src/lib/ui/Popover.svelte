<script lang="ts">
  import { Popover as PopoverPrimitive } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    align?: 'start' | 'center' | 'end'
    side?: 'top' | 'right' | 'bottom' | 'left'
    sideOffset?: number
    class?: string
    trigger: Snippet<[{ props: Record<string, unknown> }]>
    children?: Snippet
  }

  let {
    open = $bindable(false),
    onOpenChange,
    align = 'center',
    side = 'bottom',
    sideOffset = 6,
    class: className = '',
    trigger,
    children,
  }: Props = $props()
</script>

<PopoverPrimitive.Root bind:open {onOpenChange}>
  <PopoverPrimitive.Trigger>
    {#snippet child({ props })}
      {@render trigger({ props })}
    {/snippet}
  </PopoverPrimitive.Trigger>
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      {align}
      {side}
      {sideOffset}
      class={cn(
        'z-50 w-72 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md outline-none',
        className
      )}
    >
      {@render children?.()}
    </PopoverPrimitive.Content>
  </PopoverPrimitive.Portal>
</PopoverPrimitive.Root>

