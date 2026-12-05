<script lang="ts">
  import { PaneGroup } from 'paneforge'
  import type { Snippet } from 'svelte'
  import { cn } from '@/lib/utils'

  interface Props {
    direction?: 'horizontal' | 'vertical'
    autoSaveId?: string
    class?: string
    children?: Snippet
  }

  let {
    direction = 'horizontal',
    autoSaveId,
    class: className = '',
    children,
  }: Props = $props()
</script>

<PaneGroup {direction} {autoSaveId} class={cn('h-full w-full', className)}>
  {@render children?.()}
</PaneGroup>

