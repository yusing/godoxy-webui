<script lang="ts">
  import { Combobox as ComboboxPrimitive } from 'bits-ui'
  import { Check, ChevronsUpDown } from '@lucide/svelte'
  import { cn } from '@/lib/utils'

  export interface ComboboxOption {
    value: string
    label: string
    disabled?: boolean
  }

  interface Props {
    value?: string
    onValueChange?: (value: string) => void
    search?: string
    options: ComboboxOption[]
    placeholder?: string
    emptyText?: string
    disabled?: boolean
    class?: string
    contentClass?: string
  }

  let {
    value = $bindable(''),
    onValueChange,
    search = $bindable(''),
    options,
    placeholder = 'Search...',
    emptyText = 'No matches',
    disabled = false,
    class: className = '',
    contentClass = '',
  }: Props = $props()

  const filtered = $derived.by(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    )
  })
</script>

<ComboboxPrimitive.Root
  type="single"
  bind:value
  {onValueChange}
  {disabled}
  onOpenChange={(open) => {
    if (!open) search = ''
  }}
>
  <div class={cn('relative flex items-center', className)}>
    <ComboboxPrimitive.Input
      {placeholder}
      oninput={(e) => {
        search = e.currentTarget.value
      }}
      class="flex h-9 w-full rounded-md border border-input bg-card py-1.5 pr-8 pl-3 text-sm text-foreground shadow-xs placeholder:text-muted-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
    />
    <ComboboxPrimitive.Trigger
      class="absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground cursor-pointer"
    >
      <ChevronsUpDown class="h-3.5 w-3.5" />
    </ComboboxPrimitive.Trigger>
  </div>
  <ComboboxPrimitive.Portal>
    <ComboboxPrimitive.Content
      sideOffset={4}
      class={cn(
        'z-50 max-h-64 min-w-[var(--bits-combobox-anchor-width)] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md outline-none',
        contentClass
      )}
    >
      <ComboboxPrimitive.Viewport class="p-1">
        {#if filtered.length === 0}
          <div class="px-2.5 py-4 text-center text-xs text-muted-foreground">{emptyText}</div>
        {:else}
          {#each filtered as option (option.value)}
            <ComboboxPrimitive.Item
              value={option.value}
              label={option.label}
              disabled={option.disabled}
              class="relative flex w-full items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-sm outline-none select-none cursor-pointer data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            >
              {#snippet children({ selected })}
                <span class="truncate">{option.label}</span>
                {#if selected}
                  <Check class="h-3.5 w-3.5 shrink-0 text-primary" />
                {/if}
              {/snippet}
            </ComboboxPrimitive.Item>
          {/each}
        {/if}
      </ComboboxPrimitive.Viewport>
    </ComboboxPrimitive.Content>
  </ComboboxPrimitive.Portal>
</ComboboxPrimitive.Root>

