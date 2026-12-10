<script lang="ts">
  import { Filter, Search, X } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { RouteUptimeAggregate, RouteWithPublicURLs } from '@/lib/api'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import { isOverlayOpen, shouldIgnoreGlobalShortcut } from '@/lib/components/shell/shortcuts'
  import { formatPercent } from '@/lib/format'
  import type { RoutesDisplaySettings } from '@/lib/persisted.svelte'
  import { Badge, Button, Input, Popover, Select, Skeleton, Switch, type BadgeVariant } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { filterRoutesList, routeRowKey, UPTIME_PERIODS, type RoutesUptimePeriod } from './routes-utils'
  import RouteUptimeBar from './RouteUptimeBar.svelte'

  interface Props {
    /** Routes sorted by alias. */
    routes: RouteWithPublicURLs[]
    uptimeByAlias: ReadonlyMap<string, RouteUptimeAggregate>
    /** False until the first route list arrives; shows skeleton rows. */
    loaded: boolean
    selectedAlias?: string
    settings: RoutesDisplaySettings
    /** Period of the uptime badges and bars in the list. */
    uptimePeriod?: RoutesUptimePeriod
    onUptimePeriodChange?: (period: RoutesUptimePeriod) => void
    /** Search box text; filters by alias or homepage name. */
    query?: string
    onSettingsChange?: (settings: RoutesDisplaySettings) => void
    onSelect?: (alias: string) => void
  }

  let {
    routes,
    uptimeByAlias,
    loaded,
    selectedAlias = '',
    settings,
    uptimePeriod = '1h',
    onUptimePeriodChange,
    query = $bindable(''),
    onSettingsChange,
    onSelect,
  }: Props = $props()

  let activeIndex = $state(-1)
  let searchInputEl = $state<HTMLInputElement | null>(null)
  let listContainerEl = $state<HTMLDivElement | null>(null)

  const filteredRoutes = $derived(filterRoutesList(routes, uptimeByAlias, settings, query))

  const activeFilterCount = $derived.by(() => {
    let count = 0
    if (settings.dockerOnly) count += 1
    if (settings.proxmoxOnly) count += 1
    if (settings.hideUnknown) count += 1
    if (settings.hideExcluded) count += 1
    if (settings.hideUptimebar) count += 1
    return count
  })

  function updateSetting<K extends keyof RoutesDisplaySettings>(key: K, value: boolean) {
    onSettingsChange?.({ ...settings, [key]: value })
  }

  function uptimeBadgeVariant(status: string | undefined): BadgeVariant {
    switch (status) {
      case 'healthy':
        return 'success'
      case 'unhealthy':
      case 'error':
        return 'destructive'
      case 'napping':
        return 'warning'
      case 'starting':
        return 'info'
      default:
        return 'muted'
    }
  }

  function uptimeStatusTitle(status: string | undefined): string {
    switch (status) {
      case 'healthy':
        return i18n.t('health.healthy')
      case 'unhealthy':
      case 'error':
        return i18n.t('health.unhealthy')
      case 'napping':
        return i18n.t('health.napping')
      case 'starting':
        return i18n.t('health.starting')
      default:
        return i18n.t('health.unknown')
    }
  }

  $effect(() => {
    if (filteredRoutes.length === 0) {
      activeIndex = -1
    } else if (activeIndex >= filteredRoutes.length) {
      activeIndex = filteredRoutes.length - 1
    }
  })

  $effect(() => {
    const idx = activeIndex
    const container = listContainerEl
    if (idx < 0 || !container) return
    const target = container.querySelector<HTMLElement>(`[data-route-index="${idx}"]`)
    target?.scrollIntoView({ block: 'nearest' })
  })

  function handleWindowKeydown(event: KeyboardEvent) {
    if (isOverlayOpen()) return

    if (event.key === 'Escape') {
      if (query || activeIndex !== -1) {
        event.preventDefault()
        query = ''
        activeIndex = -1
        searchInputEl?.blur()
      }
      return
    }

    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.key.length === 1 &&
      /\S/.test(event.key) &&
      !shouldIgnoreGlobalShortcut(event.target)
    ) {
      searchInputEl?.focus()
    }
  }

  function handleSidebarKeydown(event: KeyboardEvent) {
    if (filteredRoutes.length === 0 || isOverlayOpen()) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      activeIndex = activeIndex < 0 ? 0 : Math.min(filteredRoutes.length - 1, activeIndex + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      activeIndex = activeIndex <= 0 ? 0 : activeIndex - 1
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      const target = filteredRoutes[activeIndex]
      if (target) {
        event.preventDefault()
        onSelect?.(target.alias)
      }
    }
  }

  $effect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleWindowKeydown)
    return () => {
      window.removeEventListener('keydown', handleWindowKeydown)
    }
  })

  const filterRows: { key: keyof RoutesDisplaySettings; labelKey: string }[] = [
    { key: 'dockerOnly', labelKey: 'routes.filters.dockerOnly' },
    { key: 'proxmoxOnly', labelKey: 'routes.filters.proxmoxOnly' },
    { key: 'hideUnknown', labelKey: 'routes.filters.hideUnknown' },
    { key: 'hideExcluded', labelKey: 'routes.filters.hideExcluded' },
    { key: 'hideUptimebar', labelKey: 'routes.filters.hideUptimebar' },
  ]
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside
  aria-label={i18n.t('routes.sidebarLabel')}
  onkeydown={handleSidebarKeydown}
  class="flex h-full min-h-0 flex-col border-border bg-card md:border-r"
>
  <div class="flex items-center gap-2 border-b border-border p-3">
    <div class="relative flex-1">
      <Search
        class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        bind:ref={searchInputEl}
        bind:value={query}
        placeholder={i18n.t('routes.searchPlaceholder')}
        aria-label={i18n.t('routes.searchPlaceholder')}
        class="h-8 pr-7 pl-8 text-xs"
      />
      {#if query}
        <button
          type="button"
          onclick={() => {
            query = ''
          }}
          aria-label={i18n.t('home.search.clear')}
          class="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      {/if}
    </div>

    {#if !settings.hideUptimebar}
      <Select
        value={uptimePeriod}
        onValueChange={(value) => onUptimePeriodChange?.(value as RoutesUptimePeriod)}
        options={UPTIME_PERIODS.map((p) => ({ value: p, label: p }))}
        ariaLabel={i18n.t('routes.uptimePeriod')}
        class="h-8 w-auto shrink-0 gap-1 px-2 font-mono text-xs"
      />
    {/if}

    <Popover align="end" class="w-64">
      {#snippet trigger({ props })}
        <Button
          {...props}
          variant="outline"
          size="icon-sm"
          aria-label={i18n.t('routes.filters.title')}
          class="relative"
        >
          <Filter class="h-3.5 w-3.5" />
          {#if activeFilterCount > 0}
            <span
              class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
            >
              {activeFilterCount}
            </span>
          {/if}
        </Button>
      {/snippet}

      <div class="space-y-2.5">
        <div class="text-xs font-semibold text-foreground">{i18n.t('routes.filters.title')}</div>
        <div class="space-y-2">
          {#each filterRows as row (row.key)}
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="text-foreground">{i18n.t(row.labelKey)}</span>
              <Switch
                checked={settings[row.key]}
                onCheckedChange={(checked) => updateSetting(row.key, checked)}
                ariaLabel={i18n.t(row.labelKey)}
              />
            </div>
          {/each}
        </div>
      </div>
    </Popover>
  </div>

  <div bind:this={listContainerEl} class="min-h-0 flex-1 overflow-y-auto p-2">
    {#if !loaded}
      <div class="space-y-2">
        {#each [1, 2, 3, 4, 5, 6] as idx (idx)}
          <Skeleton class="h-14 w-full rounded-md" />
        {/each}
      </div>
    {:else if filteredRoutes.length === 0}
      <div class="flex h-40 items-center justify-center px-4 text-center text-xs text-muted-foreground">
        {i18n.t('routes.emptyList')}
      </div>
    {:else}
      <div role="listbox" aria-label={i18n.t('nav.routes')} class="space-y-1">
        {#each filteredRoutes as route, idx (routeRowKey(route, idx))}
          {@const uptime = uptimeByAlias.get(route.alias)}
          {@const status = route.health?.status ?? uptime?.current_status}
          {@const isSelected = selectedAlias === route.alias}
          {@const isFocused = activeIndex === idx}
          {@const displayName = route.homepage?.name?.trim() || route.alias}
          <button
            type="button"
            role="option"
            aria-selected={isSelected}
            data-route-index={idx}
            tabindex={isFocused || isSelected || (activeIndex === -1 && !selectedAlias && idx === 0) ? 0 : -1}
            onclick={() => {
              activeIndex = idx
              onSelect?.(route.alias)
            }}
            class={cn(
              'flex w-full flex-col gap-1.5 rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer',
              isSelected
                ? 'border-primary/50 bg-accent text-accent-foreground'
                : isFocused
                  ? 'border-primary/30 bg-accent/50'
                  : 'border-transparent hover:bg-accent/40'
            )}
          >
            <div class="flex items-center gap-2">
              <AppIcon
                alias={route.alias}
                url={route.homepage?.icon || undefined}
                name={displayName}
                size={24}
              />
              <div class="min-w-0 flex-1">
                <div class="truncate text-xs font-semibold text-foreground">{displayName}</div>
                {#if displayName !== route.alias}
                  <div class="truncate font-mono text-[10px] text-muted-foreground">{route.alias}</div>
                {/if}
              </div>
              {#if uptime}
                <Badge
                  variant={uptimeBadgeVariant(status)}
                  title={uptimeStatusTitle(status)}
                  class="font-mono text-[10px] tabular-nums"
                >
                  {formatPercent(uptime.uptime)}
                </Badge>
              {/if}
            </div>

            {#if !settings.hideUptimebar}
              <RouteUptimeBar statuses={uptime?.statuses ?? []} />
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
</aside>
