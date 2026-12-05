<script lang="ts">
  import { Tooltip as TooltipPrimitive } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    text?: string
    content?: Snippet
    side?: 'top' | 'right' | 'bottom' | 'left'
    sideOffset?: number
    disabled?: boolean
    class?: string
    children: Snippet<[{ props: Record<string, unknown> }]>
  }

  let {
    text,
    content,
    side = 'top',
    sideOffset = 6,
    disabled = false,
    class: className = '',
    children,
  }: Props = $props()
</script>

<TooltipPrimitive.Root {disabled}>
  <TooltipPrimitive.Trigger>
    {#snippet child({ props })}
      {@render children({ props })}
    {/snippet}
  </TooltipPrimitive.Trigger>
  {#if text || content}
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        {side}
        {sideOffset}
        class={cn(
          'z-50 max-w-xs rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md',
          className
        )}
      >
        {#if content}
          {@render content()}
        {:else}
          {text}
        {/if}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  {/if}
</TooltipPrimitive.Root>

