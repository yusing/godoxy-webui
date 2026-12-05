<script lang="ts">
  import { Checkbox as CheckboxPrimitive } from 'bits-ui'
  import { Check, Minus } from '@lucide/svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    checked?: boolean
    indeterminate?: boolean
    onCheckedChange?: (checked: boolean) => void
    disabled?: boolean
    id?: string
    name?: string
    ariaLabel?: string
    class?: string
  }

  let {
    checked = $bindable(false),
    indeterminate = $bindable(false),
    onCheckedChange,
    disabled = false,
    id,
    name,
    ariaLabel,
    class: className = '',
  }: Props = $props()
</script>

<CheckboxPrimitive.Root
  bind:checked
  bind:indeterminate
  {onCheckedChange}
  {disabled}
  {id}
  {name}
  aria-label={ariaLabel}
  class={cn(
    'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-input bg-card text-primary-foreground shadow-xs transition-colors cursor-pointer data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
    className
  )}
>
  {#snippet children({ checked: isChecked, indeterminate: isIndeterminate })}
    {#if isIndeterminate}
      <Minus class="h-3 w-3 stroke-[2.5]" />
    {:else if isChecked}
      <Check class="h-3 w-3 stroke-[2.5]" />
    {/if}
  {/snippet}
</CheckboxPrimitive.Root>

