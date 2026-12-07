<script lang="ts">
  import { page } from '$app/state'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { api } from '@/lib/api-client'
  import RouteDetailWorkspace from '@/lib/components/routes/RouteDetailWorkspace.svelte'
  import { getRoutesContext } from '@/lib/components/routes/routes-store.svelte'
  import { Skeleton } from '@/lib/ui'

  const routesCtx = getRoutesContext()

  const alias = $derived(page.params.alias ? decodeURIComponent(page.params.alias) : '')
  let fallbackRoute = $state<RouteWithPublicURLs | null>(null)
  let fallbackLoading = $state(false)

  const liveRoute = $derived(alias ? (routesCtx.routesByAlias.get(alias) ?? null) : null)
  const route = $derived(liveRoute ?? fallbackRoute)
  const uptime = $derived(alias ? (routesCtx.uptimeByAlias.get(alias) ?? null) : null)

  $effect(() => {
    const currentAlias = alias
    if (!currentAlias || liveRoute) {
      fallbackRoute = null
      fallbackLoading = false
      return
    }
    let cancelled = false
    fallbackLoading = true
    api.route
      .route(currentAlias)
      .then((res) => {
        if (!cancelled && res.data) {
          fallbackRoute = res.data as RouteWithPublicURLs
        }
      })
      .catch(() => {
        if (!cancelled) fallbackRoute = null
      })
      .finally(() => {
        if (!cancelled) fallbackLoading = false
      })
    return () => {
      cancelled = true
    }
  })

  const displayName = $derived(route?.homepage?.name?.trim() || route?.alias || alias)
</script>

<svelte:head>
  <title>{displayName} · {i18n.t('nav.routes')} · {i18n.t('app.title')}</title>
</svelte:head>

{#if !route && (!routesCtx.loaded || fallbackLoading)}
  <div class="space-y-3 p-4 sm:p-5">
    <Skeleton class="h-10 w-64" />
    <Skeleton class="h-8 w-full" />
    <Skeleton class="h-80 w-full" />
  </div>
{:else if !route}
  <div class="p-4 sm:p-5">
    <div class="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      {i18n.t('routes.notFound', { alias })}
    </div>
  </div>
{:else}
  <RouteDetailWorkspace
    {route}
    {uptime}
    uptimePeriod={routesCtx.uptimePeriod}
    onPeriodChange={(p) => routesCtx.setUptimePeriod(p)}
  />
{/if}

