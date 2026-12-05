<script lang="ts">
  import { ScrollArea as ScrollAreaPrimitive } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    orientation?: 'vertical' | 'horizontal' | 'both'
    class?: string
    viewportClass?: string
    children?: Snippet
  }

  let {
    orientation = 'vertical',
    class: className = '',
    viewportClass = '',
    children,
  }: Props = $props()
</script>

<ScrollAreaPrimitive.Root class={cn('relative overflow-hidden', className)}>
  <ScrollAreaPrimitive.Viewport class={cn('h-full w-full', viewportClass)}>
    {@render children?.()}
  </ScrollAreaPrimitive.Viewport>
  {#if orientation === 'vertical' || orientation === 'both'}
    <ScrollAreaPrimitive.Scrollbar
      orientation="vertical"
      class="flex w-2 touch-none p-0.5 transition-colors select-none"
    >
      <ScrollAreaPrimitive.Thumb class="relative flex-1 rounded-full bg-muted-foreground/30 hover:bg-muted-foreground/50" />
    </ScrollAreaPrimitive.Scrollbar>
  {/if}
  {#if orientation === 'horizontal' || orientation === 'both'}
    <ScrollAreaPrimitive.Scrollbar
      orientation="horizontal"
      class="flex h-2 touch-none flex-col p-0.5 transition-colors select-none"
    >
      <ScrollAreaPrimitive.Thumb class="relative flex-1 rounded-full bg-muted-foreground/30 hover:bg-muted-foreground/50" />
    </ScrollAreaPrimitive.Scrollbar>
  {/if}
  <ScrollAreaPrimitive.Corner />
</ScrollAreaPrimitive.Root>

