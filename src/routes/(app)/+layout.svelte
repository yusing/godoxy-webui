<script lang="ts">
  import type { Snippet } from 'svelte'
  import CommandPalette from '@/lib/components/shell/CommandPalette.svelte'
  import Titlebar from '@/lib/components/shell/Titlebar.svelte'

  let { children }: { children: Snippet } = $props()

  let commandPaletteOpen = $state(false)
</script>

<div class="flex min-h-dvh flex-col bg-background text-foreground">
  <Titlebar
    onOpenCommandPalette={() => {
      commandPaletteOpen = true
    }}
  />
  <main class="flex min-h-0 flex-1 flex-col">
    {@render children()}
  </main>
  <CommandPalette bind:open={commandPaletteOpen} />
</div>

