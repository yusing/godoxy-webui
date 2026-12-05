<script lang="ts">
  import { page } from '$app/state'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteWithPublicURLs } from '@/lib/api'
  import { api } from '@/lib/api-client'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import HealthBadge from '@/lib/components/common/HealthBadge.svelte'
  import ContainerControls from '@/lib/components/routes/ContainerControls.svelte'
  import RouteLogsCard from '@/lib/components/routes/RouteLogsCard.svelte'
  import RouteStatsBar from '@/lib/components/routes/RouteStatsBar.svelte'
  import { getRoutesContext } from '@/lib/components/routes/routes-store.svelte'
  import { formatPercent } from '@/lib/format'
  import { Badge, Skeleton } from '@/lib/ui'

  const routesCtx = getRoutesContext()

  const alias = $derived(page.params.alias ? decodeURIComponent(page.params.alias) : '')
  let fallbackRoute = $state<RouteWithPublicURLs | null>(null)
  let fallbackLoading = $state(false)
  let proxmoxStatus = $state<string | null>(null)

  const liveRoute = $derived(alias ? (routesCtx.routesByAlias.get(alias) ?? null) : null)
  const route = $derived(liveRoute ?? fallbackRoute)
  const uptime = $derived(alias ? (routesCtx.uptimeByAlias.get(alias) ?? null) : null)

  $effect(() => {
    const currentAlias = alias
    proxmoxStatus = null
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

<div class="flex flex-col gap-4 p-4 sm:p-5">
  {#if !route && (!routesCtx.loaded || fallbackLoading)}
    <div class="space-y-3">
      <Skeleton class="h-10 w-64" />
      <Skeleton class="h-8 w-full" />
      <Skeleton class="h-80 w-full" />
    </div>
  {:else if !route}
    <div class="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      {i18n.t('routes.notFound', { alias })}
    </div>
  {:else}
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex min-w-0 items-center gap-3">
        <AppIcon
          alias={route.alias}
          url={route.homepage?.icon || undefined}
          name={displayName}
          size={36}
        />
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="truncate text-lg font-semibold tracking-tight text-foreground">
              {displayName}
            </h1>
            <HealthBadge status={route.health?.status ?? uptime?.current_status} />
            {#if uptime}
              <Badge variant="muted" class="font-mono text-xs tabular-nums">
                {formatPercent(uptime.uptime)}
              </Badge>
            {/if}
          </div>
          {#if displayName !== route.alias}
            <p class="truncate font-mono text-xs text-muted-foreground">{route.alias}</p>
          {/if}
        </div>
      </div>

      <ContainerControls {route} {proxmoxStatus} />
    </div>

    <RouteStatsBar
      {route}
      onProxmoxStatusChange={(status) => {
        proxmoxStatus = status
      }}
    />

    {#if route.container || route.proxmox}
      <RouteLogsCard {route} />
    {/if}
  {/if}
</div>

