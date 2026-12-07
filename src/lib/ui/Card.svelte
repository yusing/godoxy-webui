<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '@/lib/utils'

  interface Props extends HTMLAttributes<HTMLDivElement> {
    title?: string
    description?: string
    header?: Snippet
    footer?: Snippet
    children?: Snippet
    class?: string
    contentClass?: string
  }

  let {
    title,
    description,
    header,
    footer,
    children,
    class: className = '',
    contentClass = '',
    ...rest
  }: Props = $props()
</script>

<div
  class={cn(
    'rounded-lg border border-border bg-card text-card-foreground shadow-xs',
    className
  )}
  {...rest}
>
  {#if header}
    <div class="border-b border-border px-4 py-3">
      {@render header()}
    </div>
  {:else if title || description}
    <div class="flex flex-col gap-1 border-b border-border px-4 py-3">
      {#if title}
        <h3 class="text-sm font-semibold leading-none tracking-tight">{title}</h3>
      {/if}
      {#if description}
        <p class="text-xs text-muted-foreground">{description}</p>
      {/if}
    </div>
  {/if}
  {#if children}
    <div class={cn(!/(?:^|\s)p[xytrbl]?-/.test(contentClass) && 'p-4', contentClass)}>
      {@render children()}
    </div>
  {/if}
  {#if footer}
    <div class="border-t border-border px-4 py-3">
      {@render footer()}
    </div>
  {/if}
</div>

