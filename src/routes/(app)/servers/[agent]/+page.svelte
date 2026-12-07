<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { i18n } from '@/i18n/index.svelte'
  import ServerTelemetryWorkspace from '@/lib/components/servers/ServerTelemetryWorkspace.svelte'
  import { getServersContext } from '@/lib/components/servers/servers-store.svelte'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { providerName } from '@/lib/format'
  import { Skeleton } from '@/lib/ui'

  const serversCtx = getServersContext()

  const agentParam = $derived(page.params.agent ? decodeURIComponent(page.params.agent) : '')
  const agent = $derived(agentParam ? (serversCtx.agentsByName.get(agentParam) ?? null) : null)

  $effect(() => {
    if (
      serversCtx.loaded &&
      !serversCtx.agentsLoadError &&
      agentParam &&
      !serversCtx.agentsByName.has(agentParam)
    ) {
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      void goto('/servers', { replaceState: true })
    }
  })

  const displayName = $derived(agent ? providerName(agent.name) : agentParam)
</script>

<svelte:head>
  <title>{displayName} · {i18n.t('nav.servers')} · {i18n.t('app.title')}</title>
</svelte:head>

{#if !serversCtx.loaded && !agent}
  <div class="space-y-3 p-4 sm:p-6">
    <Skeleton class="h-10 w-64" />
    <Skeleton class="h-24 w-full" />
    <Skeleton class="h-72 w-full" />
  </div>
{:else if serversCtx.agentsLoadError && !agent}
  <div class="p-4 sm:p-6">
    <GoDoxyErrorAlert error={i18n.t('servers.loadError')} />
  </div>
{:else if agent}
  <ServerTelemetryWorkspace {agent} />
{/if}
