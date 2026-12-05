<script lang="ts">
  import { Switch as SwitchPrimitive } from 'bits-ui'
  import { cn } from '@/lib/utils'

  interface Props {
    checked?: boolean
    onCheckedChange?: (checked: boolean) => void
    disabled?: boolean
    id?: string
    name?: string
    ariaLabel?: string
    class?: string
  }

  let {
    checked = $bindable(false),
    onCheckedChange,
    disabled = false,
    id,
    name,
    ariaLabel,
    class: className = '',
  }: Props = $props()
</script>

<SwitchPrimitive.Root
  bind:checked
  {onCheckedChange}
  {disabled}
  {id}
  {name}
  aria-label={ariaLabel}
  class={cn(
    'inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-input transition-colors cursor-pointer data-[state=checked]:bg-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
    className
  )}
>
  <SwitchPrimitive.Thumb
    class="pointer-events-none block h-4 w-4 translate-x-0.5 rounded-full bg-card shadow-xs transition-transform data-[state=checked]:translate-x-4"
  />
</SwitchPrimitive.Root>

