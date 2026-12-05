<script lang="ts">
  import type { Component, Snippet } from 'svelte'
  import { shouldIgnoreGlobalShortcut } from '@/lib/components/shell/shortcuts'
  import Titlebar from '@/lib/components/shell/Titlebar.svelte'

  let { children }: { children: Snippet } = $props()

  let commandPaletteOpen = $state(false)
  let CommandPaletteComponent = $state<Component<{ open?: boolean }> | null>(null)

  function ensureCommandPaletteLoaded() {
    if (CommandPaletteComponent) return
    void import('@/lib/components/shell/CommandPalette.svelte').then((mod) => {
      CommandPaletteComponent = mod.default
    })
  }

  function openCommandPalette() {
    ensureCommandPaletteLoaded()
    commandPaletteOpen = true
  }

  function handleGlobalKeyDown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      if (shouldIgnoreGlobalShortcut(event.target)) return
      event.preventDefault()
      if (!commandPaletteOpen) {
        ensureCommandPaletteLoaded()
      }
      commandPaletteOpen = !commandPaletteOpen
    }
  }

  $effect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown)
    }
  })
</script>

<div class="flex min-h-dvh flex-col bg-background text-foreground">
  <Titlebar
    onOpenCommandPalette={openCommandPalette}
  />
  <main class="flex min-h-0 flex-1 flex-col">
    {@render children()}
  </main>
  {#if CommandPaletteComponent}
    <CommandPaletteComponent bind:open={commandPaletteOpen} />
  {/if}
</div>

