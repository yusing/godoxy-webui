<script lang="ts">
  import { RadioGroup as RadioGroupPrimitive } from 'bits-ui'
  import { cn } from '@/lib/utils'

  export interface RadioOption {
    value: string
    label: string
    description?: string
    disabled?: boolean
  }

  interface Props {
    value?: string
    onValueChange?: (value: string) => void
    options: RadioOption[]
    disabled?: boolean
    name?: string
    orientation?: 'vertical' | 'horizontal'
    class?: string
  }

  let {
    value = $bindable(''),
    onValueChange,
    options,
    disabled = false,
    name,
    orientation = 'vertical',
    class: className = '',
  }: Props = $props()
</script>

<RadioGroupPrimitive.Root
  bind:value
  {onValueChange}
  {disabled}
  {name}
  {orientation}
  class={cn(
    'flex gap-2',
    orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap',
    className
  )}
>
  {#each options as option (option.value)}
    <label
      class={cn(
        'flex items-start gap-2.5 text-sm select-none cursor-pointer',
        (disabled || option.disabled) && 'cursor-not-allowed opacity-50'
      )}
    >
      <RadioGroupPrimitive.Item
        value={option.value}
        disabled={option.disabled}
        class="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-input bg-card transition-colors data-[state=checked]:border-primary"
      >
        {#snippet children({ checked })}
          {#if checked}
            <span class="h-2 w-2 rounded-full bg-primary"></span>
          {/if}
        {/snippet}
      </RadioGroupPrimitive.Item>
      <span class="flex flex-col">
        <span class="leading-snug font-medium text-foreground">{option.label}</span>
        {#if option.description}
          <span class="text-xs text-muted-foreground">{option.description}</span>
        {/if}
      </span>
    </label>
  {/each}
</RadioGroupPrimitive.Root>

