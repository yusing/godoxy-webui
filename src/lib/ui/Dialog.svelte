<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui'
  import { X } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    title?: string
    description?: string
    showClose?: boolean
    class?: string
    trigger?: Snippet<[{ props: Record<string, unknown> }]>
    footer?: Snippet
    children?: Snippet
  }

  let {
    open = $bindable(false),
    onOpenChange,
    title,
    description,
    showClose = true,
    class: className = '',
    trigger,
    footer,
    children,
  }: Props = $props()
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
    <DialogPrimitive.Overlay
      class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out"
    />
    <DialogPrimitive.Content
      class={cn(
        'fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border border-border bg-card text-card-foreground shadow-lg outline-none',
        !className.includes('max-w-') && 'max-w-lg',
        className
      )}
    >
      {#if title || description || showClose}
        <div class="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div class="min-w-0 space-y-1">
            {#if title}
              <DialogPrimitive.Title class="text-base font-semibold leading-tight">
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
      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {@render children?.()}
      </div>
      {#if footer}
        <div class="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
          {@render footer()}
        </div>
      {/if}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
</DialogPrimitive.Root>

