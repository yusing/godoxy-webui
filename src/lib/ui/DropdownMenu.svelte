<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui'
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
    align = 'end',
    side = 'bottom',
    sideOffset = 6,
    class: className = '',
    trigger,
    children,
  }: Props = $props()
</script>

<DropdownMenuPrimitive.Root bind:open {onOpenChange}>
  <DropdownMenuPrimitive.Trigger>
    {#snippet child({ props })}
      {@render trigger({ props })}
    {/snippet}
  </DropdownMenuPrimitive.Trigger>
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      {align}
      {side}
      {sideOffset}
      class={cn(
        'z-50 min-w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none',
        className
      )}
    >
      {@render children?.()}
    </DropdownMenuPrimitive.Content>
  </DropdownMenuPrimitive.Portal>
</DropdownMenuPrimitive.Root>

