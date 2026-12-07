<script lang="ts">
  import { page } from '$app/state'
  import type { Snippet } from 'svelte'
  import AddAgentDialog from '@/lib/components/servers/AddAgentDialog.svelte'
  import ServersSidebar from '@/lib/components/servers/ServersSidebar.svelte'
  import { ServersContext, setServersContext } from '@/lib/components/servers/servers-store.svelte'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'

  let { children }: { children: Snippet } = $props()

  const serversCtx = setServersContext(new ServersContext())
  let addAgentOpen = $state(false)

  $effect(() => {
    return serversCtx.start()
  })

  const selectedAgent = $derived(page.params.agent ? decodeURIComponent(page.params.agent) : null)
</script>

<div
  class={cn(
    'flex min-h-0 flex-1 overflow-hidden',
    viewport.isXl ? 'h-[calc(100dvh-3rem)] flex-row' : 'flex-col'
  )}
>
  <div
    class={cn(
      viewport.isXl ? 'h-full w-[320px] 2xl:w-[350px] shrink-0 border-r border-border' : 'w-full border-b border-border'
    )}
  >
    <ServersSidebar
      {selectedAgent}
      onAddAgent={() => {
        addAgentOpen = true
      }}
    />
  </div>

  <div class="min-h-0 min-w-0 flex-1 overflow-y-auto">
    {@render children()}
  </div>
</div>

<AddAgentDialog
  bind:open={addAgentOpen}
  onAgentAdded={(agents) => {
    if (agents.length > 0) {
      serversCtx.setAgents(agents)
    } else {
      void serversCtx.refreshAgents()
    }
  }}
/>
