<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui'
  import { X } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  export type SheetSide = 'left' | 'right' | 'top' | 'bottom'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    side?: SheetSide
    title?: string
    description?: string
    showClose?: boolean
    class?: string
    contentClass?: string
    trigger?: Snippet<[{ props: Record<string, unknown> }]>
    footer?: Snippet
    children?: Snippet
  }

  let {
    open = $bindable(false),
    onOpenChange,
    side = 'right',
    title,
    description,
    showClose = true,
    class: className = '',
    contentClass = 'p-4',
    trigger,
    footer,
    children,
  }: Props = $props()

  const sideClasses: Record<SheetSide, string> = {
    right: 'inset-y-0 right-0 h-full w-80 max-w-[90vw] border-l',
    left: 'inset-y-0 left-0 h-full w-80 max-w-[90vw] border-r',
    top: 'inset-x-0 top-0 max-h-[85dvh] w-full border-b',
    bottom: 'inset-x-0 bottom-0 max-h-[85dvh] w-full border-t rounded-t-xl',
  }
</script>

<DialogPrimitive.Root bind:open {onOpenChange}>
  {#if trigger}
    <DialogPrimitive.Trigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </DialogPrimitive.Trigger>
  {/if}
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
    <DialogPrimitive.Content
      class={cn(
        'fixed z-50 flex flex-col border-border bg-card text-card-foreground shadow-xl outline-none',
        sideClasses[side],
        className
      )}
    >
      {#if title || description || showClose}
        <div class="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5">
          <div class="min-w-0 space-y-0.5">
            {#if title}
              <DialogPrimitive.Title class="text-sm font-semibold leading-tight">
                {title}
              </DialogPrimitive.Title>
            {/if}
            {#if description}
              <DialogPrimitive.Description class="text-xs text-muted-foreground">
                {description}
              </DialogPrimitive.Description>
            {/if}
          </div>
          {#if showClose}
            <DialogPrimitive.Close
              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              aria-label="Close"
            >
              <X class="h-4 w-4" />
            </DialogPrimitive.Close>
          {/if}
        </div>
      {/if}
      <div class={cn('min-h-0 flex-1 overflow-y-auto', contentClass)}>
        {@render children?.()}
      </div>
      {#if footer}
        <div class="border-t border-border px-4 py-3">
          {@render footer()}
        </div>
      {/if}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
</DialogPrimitive.Root>

