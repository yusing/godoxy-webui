<script lang="ts">
  import { Accordion as AccordionPrimitive } from 'bits-ui'
  import { ChevronDown } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  export interface AccordionItemData {
    value: string
    title: string
    disabled?: boolean
  }

  interface Props {
    type?: 'single' | 'multiple'
    value?: string | string[]
    items: AccordionItemData[]
    class?: string
    itemContent: Snippet<[AccordionItemData]>
  }

  let {
    type = 'multiple',
    value = $bindable(),
    items,
    class: className = '',
    itemContent,
  }: Props = $props()
</script>

{#if type === 'single'}
  <AccordionPrimitive.Root
    type="single"
    value={typeof value === 'string' ? value : undefined}
    onValueChange={(next) => {
      value = next
    }}
    class={cn('divide-y divide-border rounded-lg border border-border bg-card', className)}
  >
    {#each items as item (item.value)}
      <AccordionPrimitive.Item value={item.value} disabled={item.disabled}>
        <AccordionPrimitive.Header>
          <AccordionPrimitive.Trigger
            class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:bg-accent/50 cursor-pointer data-[state=open]:[&>svg]:rotate-180 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            <span class="truncate">{item.title}</span>
            <ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150" />
          </AccordionPrimitive.Trigger>
        </AccordionPrimitive.Header>
        <AccordionPrimitive.Content class="px-3.5 pb-3 text-xs text-muted-foreground">
          {@render itemContent(item)}
        </AccordionPrimitive.Content>
      </AccordionPrimitive.Item>
    {/each}
  </AccordionPrimitive.Root>
{:else}
  <AccordionPrimitive.Root
    type="multiple"
    value={Array.isArray(value) ? value : undefined}
    onValueChange={(next) => {
      value = next
    }}
    class={cn('divide-y divide-border rounded-lg border border-border bg-card', className)}
  >
    {#each items as item (item.value)}
      <AccordionPrimitive.Item value={item.value} disabled={item.disabled}>
        <AccordionPrimitive.Header>
          <AccordionPrimitive.Trigger
            class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:bg-accent/50 cursor-pointer data-[state=open]:[&>svg]:rotate-180 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            <span class="truncate">{item.title}</span>
            <ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150" />
          </AccordionPrimitive.Trigger>
        </AccordionPrimitive.Header>
        <AccordionPrimitive.Content class="px-3.5 pb-3 text-xs text-muted-foreground">
          {@render itemContent(item)}
        </AccordionPrimitive.Content>
      </AccordionPrimitive.Item>
    {/each}
  </AccordionPrimitive.Root>
{/if}

