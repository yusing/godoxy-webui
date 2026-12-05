<script lang="ts">
  import { Select as SelectPrimitive } from 'bits-ui'
  import { Check, ChevronDown } from '@lucide/svelte'
  import { cn } from '@/lib/utils'

  export interface SelectOption {
    value: string
    label: string
    disabled?: boolean
  }

  interface Props {
    value?: string
    onValueChange?: (value: string) => void
    options: SelectOption[]
    placeholder?: string
    disabled?: boolean
    name?: string
    ariaLabel?: string
    class?: string
    contentClass?: string
  }

  let {
    value = $bindable(''),
    onValueChange,
    options,
    placeholder = 'Select...',
    disabled = false,
    name,
    ariaLabel,
    class: className = '',
    contentClass = '',
  }: Props = $props()

  const selectedLabel = $derived(
    options.find((opt) => opt.value === value)?.label ?? placeholder
  )
</script>

<SelectPrimitive.Root type="single" bind:value {onValueChange} {disabled} {name}>
  <SelectPrimitive.Trigger
    aria-label={ariaLabel}
    class={cn(
      'inline-flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-xs transition-colors cursor-pointer hover:bg-accent/50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      className
    )}
  >
    <span class={cn('truncate', !value && 'text-muted-foreground')}>{selectedLabel}</span>
    <ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground" />
  </SelectPrimitive.Trigger>
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      sideOffset={4}
      class={cn(
        'z-50 max-h-64 min-w-[var(--bits-select-anchor-width)] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md outline-none',
        contentClass
      )}
    >
      <SelectPrimitive.Viewport class="p-1">
        {#each options as option (option.value)}
          <SelectPrimitive.Item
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
          </SelectPrimitive.Item>
        {/each}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
</SelectPrimitive.Root>

