<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import type { Snippet } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { RoutesContext, setRoutesContext } from '@/lib/components/routes/routes-store.svelte'
  import RoutesSidebar from '@/lib/components/routes/RoutesSidebar.svelte'
  import { Sheet } from '@/lib/ui'
  import { viewport } from '@/lib/viewport.svelte'

  let { children }: { children: Snippet } = $props()

  const routesCtx = setRoutesContext(new RoutesContext())

  $effect(() => {
    return routesCtx.start()
  })

  const hasSelectedAlias = $derived(Boolean(page.params.alias))
  const selectedAliasTitle = $derived(
    page.params.alias ? decodeURIComponent(page.params.alias) : i18n.t('nav.routes')
  )
</script>

<div class="flex min-h-0 flex-1 overflow-hidden md:h-[calc(100dvh-3rem)]">
  <div class="h-full min-h-0 w-full shrink-0 md:w-[320px] lg:w-[350px]">
    <RoutesSidebar />
  </div>

  {#if !viewport.isMobile}
    <div class="min-h-0 min-w-0 flex-1 overflow-y-auto">
      {@render children()}
    </div>
  {:else if hasSelectedAlias}
    <Sheet
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          // eslint-disable-next-line svelte/no-navigation-without-resolve
          void goto('/routes')
        }
      }}
      side="right"
      title={selectedAliasTitle}
      class="w-full max-w-full"
    >
      {@render children()}
    </Sheet>
  {/if}
</div>

