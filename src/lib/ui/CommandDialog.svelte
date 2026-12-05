<script lang="ts">
  import { Command as CommandPrimitive, Dialog as DialogPrimitive } from 'bits-ui'
  import { Search } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    open?: boolean
    onOpenChange?: (open: boolean) => void
    value?: string
    placeholder?: string
    title?: string
    emptyText?: string
    shouldFilter?: boolean
    class?: string
    children?: Snippet
  }

  let {
    open = $bindable(false),
    onOpenChange,
    value = $bindable(''),
    placeholder = 'Type a command or search...',
    title = 'Command Palette',
    emptyText = 'No results found.',
    shouldFilter = true,
    class: className = '',
    children,
  }: Props = $props()
</script>

<DialogPrimitive.Root bind:open {onOpenChange}>
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
    <DialogPrimitive.Content
      class={cn(
        'fixed top-[18%] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none',
        className
      )}
    >
      <DialogPrimitive.Title class="sr-only">{title}</DialogPrimitive.Title>
      <CommandPrimitive.Root
        {shouldFilter}
        class="flex h-full w-full flex-col overflow-hidden"
      >
        <div class="flex items-center gap-2 border-b border-border px-3.5">
          <Search class="h-4 w-4 shrink-0 text-muted-foreground" />
          <CommandPrimitive.Input
            bind:value
            {placeholder}
            class="h-11 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
          <kbd
            class="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block"
          >
            ESC
          </kbd>
        </div>
        <CommandPrimitive.List class="max-h-[min(60dvh,420px)] overflow-y-auto p-1.5">
          <CommandPrimitive.Empty class="py-8 text-center text-sm text-muted-foreground">
            {emptyText}
          </CommandPrimitive.Empty>
          {@render children?.()}
        </CommandPrimitive.List>
      </CommandPrimitive.Root>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
</DialogPrimitive.Root>

