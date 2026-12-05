<script lang="ts">
  import { ContextMenu as ContextMenuPrimitive } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    class?: string
    trigger: Snippet<[{ props: Record<string, unknown> }]>
    children?: Snippet
  }

  let {
    open = $bindable(false),
    onOpenChange,
    class: className = '',
    trigger,
    children,
  }: Props = $props()
</script>

<ContextMenuPrimitive.Root bind:open {onOpenChange}>
  <ContextMenuPrimitive.Trigger>
    {#snippet child({ props })}
      {@render trigger({ props })}
    {/snippet}
  </ContextMenuPrimitive.Trigger>
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.Content
      class={cn(
        'z-50 min-w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none',
        className
      )}
    >
      {@render children?.()}
    </ContextMenuPrimitive.Content>
  </ContextMenuPrimitive.Portal>
</ContextMenuPrimitive.Root>

