<script lang="ts">
  import { Copy, Pencil, Plus, Search, Trash2 } from '@lucide/svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import { i18n } from '@/i18n/index.svelte'
  import type { Route } from '@/lib/api'
  import HealthBadge from '@/lib/components/common/HealthBadge.svelte'
  import { isPlainRecord } from '@/lib/components/form'
  import { Badge, Button, Card, Input, toast } from '@/lib/ui'
  import { wsManager } from '@/lib/ws-manager.svelte'
  import type { HealthStatus } from '@/types/health'
  import type { JSONSchema } from '@/types/schema'
  import RouteEditForm from './RouteEditForm.svelte'
  import RouteEditFormDialog from './RouteEditFormDialog.svelte'
  import { makeDuplicateKey } from './route-form-helpers'

  interface Props {
    routes: Record<string, unknown>
    activeSection: string
    middlewareItemSchema?: JSONSchema | null
    onChange: (next: Record<string, unknown>) => void
    onSwitchSection: (sectionId: string) => void
  }

  let {
    routes,
    activeSection,
    middlewareItemSchema,
    onChange,
    onSwitchSection,
  }: Props = $props()

  let searchQuery = $state('')
  let editDialogOpen = $state(false)
  let editingKey = $state('')
  let editingRoute = $state<Record<string, unknown>>({})

  // Persisted draft for "new-route" while switching between route-list and new-route
  let newRouteAlias = $state('')
  let newRouteDraft = $state<Record<string, unknown>>({})

  // Live route status from WS /route/list
  const liveStatusMap = new SvelteMap<string, HealthStatus>()

  $effect(() => {
    const sub = wsManager.subscribe<Route[]>({
      endpoint: '/route/list',
      format: 'json',
      deduplicate: true,
      onMessage(list) {
        if (!Array.isArray(list)) return
        liveStatusMap.clear()
        for (const item of list) {
          if (item.alias && item.health?.status) {
            liveStatusMap.set(item.alias, item.health.status as HealthStatus)
          }
        }
      },
    })
    return () => {
      sub.unsubscribe()
    }
  })

  const routeEntries = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase()
    const out: [string, Record<string, unknown>][] = []
    for (const key of Object.keys(routes)) {
      if (!Object.hasOwn(routes, key)) continue
      const val = routes[key]
      const rec = isPlainRecord(val) ? val : {}
      if (q) {
        const host = typeof rec.host === 'string' ? rec.host.toLowerCase() : ''
        const scheme = typeof rec.scheme === 'string' ? rec.scheme.toLowerCase() : 'http'
        if (!key.toLowerCase().includes(q) && !host.includes(q) && !scheme.includes(q)) {
          continue
        }
      }
      out.push([key, rec])
    }
    return out
  })

  function openEditDialog(key: string, routeObj: Record<string, unknown>) {
    editingKey = key
    editingRoute = routeObj
    editDialogOpen = true
  }

  function handleSaveEdited(nextAlias: string, nextRoute: Record<string, unknown>) {
    const next = { ...routes }
    if (nextAlias !== editingKey) {
      delete next[editingKey]
    }
    next[nextAlias] = nextRoute
    onChange(next)
  }

  function handleDuplicate(key: string, routeObj: Record<string, unknown>) {
    const existingKeys = Object.keys(routes)
    const dupKey = makeDuplicateKey(key, existingKeys)
    const next = {
      ...routes,
      [dupKey]: structuredClone($state.snapshot(routeObj)),
    }
    onChange(next)
    toast.success(i18n.t('config.provider.duplicated', { alias: dupKey }))
  }

  function handleDelete(key: string) {
    const next = { ...routes }
    delete next[key]
    onChange(next)
  }

  function handleCreateNewRoute() {
    const trimmed = newRouteAlias.trim()
    if (!trimmed) return
    if (Object.hasOwn(routes, trimmed)) {
      toast.error(i18n.t('config.provider.duplicateAlias', { alias: trimmed }))
      return
    }
    const next = {
      ...routes,
      [trimmed]: structuredClone($state.snapshot(newRouteDraft)),
    }
    onChange(next)
    newRouteAlias = ''
    newRouteDraft = {}
    toast.success(i18n.t('config.provider.addedRoute', { alias: trimmed }))
    onSwitchSection('route-list')
  }

  function describeTarget(rec: Record<string, unknown>): string {
    if (rec.scheme === 'fileserver') {
      return typeof rec.root === 'string' && rec.root ? rec.root : '—'
    }
    const host = typeof rec.host === 'string' && rec.host ? rec.host : 'localhost'
    const port = rec.port !== undefined && rec.port !== '' ? `:${String(rec.port)}` : ''
    return `${host}${port}`
  }
</script>

{#if activeSection === 'new-route'}
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-foreground">
          {i18n.t('config.sections.newRoute.title')}
        </h2>
        <p class="text-xs text-muted-foreground">
          {i18n.t('config.sections.newRoute.description')}
        </p>
      </div>
      <Button
        variant="default"
        size="sm"
        disabled={!newRouteAlias.trim()}
        onclick={handleCreateNewRoute}
      >
        <Plus class="h-3.5 w-3.5" />
        <span>{i18n.t('config.provider.addRouteButton')}</span>
      </Button>
    </div>

    <RouteEditForm
      alias={newRouteAlias}
      route={newRouteDraft}
      {middlewareItemSchema}
      onAliasChange={(next) => {
        newRouteAlias = next
      }}
      onChange={(next) => {
        newRouteDraft = next
      }}
    />
  </div>
{:else}
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="relative min-w-56 flex-1">
        <Search
          class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          bind:value={searchQuery}
          placeholder={i18n.t('config.provider.searchRoutes')}
          aria-label={i18n.t('config.provider.searchRoutes')}
          class="h-9 pl-8 text-xs"
        />
      </div>
      <Button
        variant="outline"
        size="sm"
        onclick={() => onSwitchSection('new-route')}
      >
        <Plus class="h-3.5 w-3.5" />
        <span>{i18n.t('config.sections.newRoute.title')}</span>
      </Button>
    </div>

    {#if routeEntries.length === 0}
      <div class="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        {i18n.t('config.provider.noRoutes')}
      </div>
    {:else}
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        {#each routeEntries as [key, rec] (key)}
          {@const scheme = typeof rec.scheme === 'string' && rec.scheme ? rec.scheme : 'http'}
          {@const liveStatus = liveStatusMap.get(key)}
          <Card class="flex flex-col justify-between gap-3 p-3.5">
            <div class="space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="truncate font-mono text-sm font-semibold text-foreground">{key}</div>
                  <div class="truncate font-mono text-xs text-muted-foreground">
                    {describeTarget(rec)}
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-1.5">
                  <Badge variant="outline" class="font-mono text-[10px] uppercase">
                    {scheme}
                  </Badge>
                  {#if liveStatus}
                    <HealthBadge status={liveStatus} />
                  {/if}
                </div>
              </div>
              {#if typeof rec.agent === 'string' && rec.agent}
                <Badge variant="secondary" class="font-mono text-[10px]">{rec.agent}</Badge>
              {/if}
            </div>

            <div class="flex items-center justify-end gap-1 border-t border-border/60 pt-2">
              <Button
                variant="ghost"
                size="xs"
                onclick={() => openEditDialog(key, rec)}
              >
                <Pencil class="h-3 w-3" />
                <span>{i18n.t('home.actions.edit')}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onclick={() => handleDuplicate(key, rec)}
              >
                <Copy class="h-3 w-3" />
                <span>{i18n.t('config.provider.duplicate')}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                class="text-muted-foreground hover:text-destructive"
                onclick={() => handleDelete(key)}
              >
                <Trash2 class="h-3 w-3" />
                <span>{i18n.t('config.provider.delete')}</span>
              </Button>
            </div>
          </Card>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<RouteEditFormDialog
  bind:open={editDialogOpen}
  initialAlias={editingKey}
  initialRoute={editingRoute}
  {middlewareItemSchema}
  onSave={handleSaveEdited}
/>
