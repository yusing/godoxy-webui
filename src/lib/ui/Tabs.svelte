<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  export interface TabItem {
    value: string
    label: string
    disabled?: boolean
  }

  interface Props {
    value?: string
    onValueChange?: (value: string) => void
    items?: TabItem[]
    listClass?: string
    class?: string
    list?: Snippet
    children?: Snippet
  }

  let {
    value = $bindable(''),
    onValueChange,
    items,
    listClass = '',
    class: className = '',
    list,
    children,
  }: Props = $props()
</script>

<TabsPrimitive.Root bind:value {onValueChange} class={cn('flex flex-col gap-2', className)}>
  {#if list}
    {@render list()}
  {:else if items && items.length > 0}
    <TabsPrimitive.List
      class={cn(
        'inline-flex h-9 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted p-1 text-muted-foreground',
        listClass
      )}
    >
      {#each items as item (item.value)}
        <TabsPrimitive.Trigger
          value={item.value}
          disabled={item.disabled}
          class="inline-flex items-center justify-center rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
        >
          {item.label}
        </TabsPrimitive.Trigger>
      {/each}
    </TabsPrimitive.List>
  {/if}
  {@render children?.()}
</TabsPrimitive.Root>

