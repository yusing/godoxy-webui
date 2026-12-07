<script lang="ts">
  import { AlertCircle, ChevronDown, ChevronRight } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import { Alert } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import {
    buildErrorTree,
    renderAnsiToSafeHtml,
    type ErrorTreeNode,
    type GoDoxyErrorInput,
  } from './error-tree'

  interface Props {
    error: GoDoxyErrorInput
    title?: string
    class?: string
  }

  let { error, title, class: className = '' }: Props = $props()

  const nodes = $derived(buildErrorTree(error))
  const collapsedIds = new SvelteSet<string>()

  function toggleNode(id: string) {
    if (collapsedIds.has(id)) {
      collapsedIds.delete(id)
    } else {
      collapsedIds.add(id)
    }
  }
</script>

{#snippet renderNodes(items: ErrorTreeNode[], depth: number)}
  {@const hasSiblingWithChildren = items.some((item) => item.children.length > 0)}
  <ul class={cn('space-y-1', depth > 0 && 'mt-1 ml-3 border-l border-destructive/25 pl-2.5')}>
    {#each items as node (node.id)}
      {@const hasChildren = node.children.length > 0}
      {@const isCollapsed = collapsedIds.has(node.id)}
      <li class="min-w-0">
        <div class="flex items-start gap-1.5">
          {#if hasChildren}
            <button
              type="button"
              onclick={() => toggleNode(node.id)}
              class="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-destructive/80 hover:bg-destructive/15 cursor-pointer"
              aria-expanded={!isCollapsed}
            >
              {#if isCollapsed}
                <ChevronRight class="h-3.5 w-3.5" />
              {:else}
                <ChevronDown class="h-3.5 w-3.5" />
              {/if}
            </button>
          {:else if hasSiblingWithChildren}
            <span class="h-4 w-4 shrink-0" aria-hidden="true"></span>
          {/if}
          <div class="min-w-0 flex-1 break-words whitespace-pre-wrap font-mono text-[11px] leading-snug">
            {#if node.subject}
              <span class="font-semibold text-destructive">{node.subject}:</span>
              {#if node.message}
                <span> </span>
              {/if}
            {/if}
            {#if node.message}
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              <span>{@html renderAnsiToSafeHtml(node.message)}</span>
            {/if}
          </div>
        </div>
        {#if hasChildren && !isCollapsed}
          {@render renderNodes(node.children, depth + 1)}
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#if nodes.length > 0}
  <Alert variant="destructive" {title} class={className}>
    {#snippet icon()}
      <AlertCircle class="h-4 w-4" />
    {/snippet}
    {@render renderNodes(nodes, 0)}
  </Alert>
{/if}

