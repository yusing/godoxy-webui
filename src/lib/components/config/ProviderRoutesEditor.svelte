<script lang="ts">
  import {
    Activity,
    CheckCircle2,
    Copy,
    LayoutGrid,
    Lock,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Trash2,
  } from '@lucide/svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import { stringify as stringifyYAML } from 'yaml'
  import { i18n } from '@/i18n/index.svelte'
  import type { Route } from '@/lib/api'
  import AppIcon from '@/lib/components/common/AppIcon.svelte'
  import HealthBadge from '@/lib/components/common/HealthBadge.svelte'
  import { isPlainRecord } from '@/lib/components/form'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import type { GoDoxyErrorInput } from '@/lib/components/shell/error-tree'
  import { Alert, Button, Card, Input, toast } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { wsManager, type WSSubscription } from '@/lib/ws-manager.svelte'
  import type { HealthStatus } from '@/types/health'
  import type { JSONSchema } from '@/types/schema'
  import RouteEditForm from './RouteEditForm.svelte'
  import RouteEditFormDialog from './RouteEditFormDialog.svelte'
  import { makeDuplicateKey } from './route-form-helpers'

  const DEFAULT_CIDR_ALLOW = [
    '192.168.0.0/16',
    '10.0.0.0/16',
    '127.0.0.1/32',
    '100.64.0.0/12',
  ] as const

  type PrivateCidrState = 'on' | 'off' | 'mixed'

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
  let newValidateState = $state<'idle' | 'valid' | 'error'>('idle')
  let newValidateError = $state<GoDoxyErrorInput>(null)
  let newWsSub = $state<WSSubscription | null>(null)
  let newRouteScrollEl = $state<HTMLDivElement | null>(null)

  const trimmedNewAlias = $derived(newRouteAlias.trim())
  const isNewDuplicateAlias = $derived(
    trimmedNewAlias.length > 0 && Object.hasOwn(routes, trimmedNewAlias)
  )

  const newValidationYaml = $derived.by(() => {
    const payload: Record<string, unknown> = { ...newRouteDraft }
    if (trimmedNewAlias) {
      payload.alias = trimmedNewAlias
    }
    try {
      return stringifyYAML(payload)
    } catch {
      return ''
    }
  })

  $effect(() => {
    if (activeSection !== 'new-route') {
      newWsSub = null
      return
    }
    const sub = wsManager.subscribe<unknown>({
      endpoint: '/route/validate',
      format: 'json',
      deduplicate: false,
      onOpen() {
        if (newValidationYaml) {
          sub.send(newValidationYaml)
        }
      },
      onMessage(payload) {
        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          if ('error' in obj && obj.error) {
            newValidateState = 'error'
            newValidateError = obj.error as GoDoxyErrorInput
            return
          }
          if (obj.message === 'route validated') {
            newValidateState = 'valid'
            newValidateError = null
            return
          }
        }
        newValidateState = 'valid'
        newValidateError = null
      },
    })
    newWsSub = sub
    return () => {
      sub.unsubscribe()
      if (newWsSub === sub) newWsSub = null
    }
  })

  $effect(() => {
    if (activeSection !== 'new-route' || !newWsSub) return
    const payload = newValidationYaml
    const sub = newWsSub
    const timer = setTimeout(() => {
      if (payload) {
        sub.send(payload)
      }
    }, 200)
    return () => clearTimeout(timer)
  })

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

  function handleResetNewRoute() {
    newRouteAlias = ''
    newRouteDraft = {}
    newValidateState = 'idle'
    newValidateError = null
  }

  function handleCreateNewRoute() {
    if (!trimmedNewAlias || isNewDuplicateAlias) {
      if (isNewDuplicateAlias) {
        toast.error(i18n.t('config.provider.duplicateAlias', { alias: trimmedNewAlias }))
      }
      return
    }
    const next = {
      ...routes,
      [trimmedNewAlias]: structuredClone($state.snapshot(newRouteDraft)),
    }
    onChange(next)
    handleResetNewRoute()
    toast.success(i18n.t('config.provider.addedRoute', { alias: trimmedNewAlias }))
    onSwitchSection('route-list')
  }

  function describeTarget(rec: Record<string, unknown>): string {
    if (rec.scheme === 'fileserver') {
      const root = typeof rec.root === 'string' && rec.root ? rec.root : '/'
      return `fileserver -> ${root}`
    }
    const scheme = typeof rec.scheme === 'string' && rec.scheme ? rec.scheme : 'http'
    const host = typeof rec.host === 'string' && rec.host ? rec.host : 'localhost'
    const rawPort = rec.port !== undefined && rec.port !== '' ? String(rec.port) : ''
    if (scheme === 'tcp' || scheme === 'udp') {
      const [listenPort, proxyPort] = rawPort.includes(':') ? rawPort.split(':', 2) : ['', rawPort]
      return `${scheme}://:${listenPort || '?'} -> ${host}:${proxyPort || '?'}`
    }
    const defaultPort = scheme === 'https' ? '443' : '80'
    const port = rawPort ? rawPort.replace(/^:/, '') : defaultPort
    return `https://:443 -> ${scheme}://${host}:${port}`
  }

  function routeSubtitle(key: string, rec: Record<string, unknown>): string {
    const scheme = typeof rec.scheme === 'string' && rec.scheme ? rec.scheme : 'http'
    const isTemplate = key.startsWith('x-')
    if (scheme === 'fileserver') return isTemplate ? 'File Server Template' : 'File Server'
    if (scheme === 'tcp') return 'TCP Stream'
    if (scheme === 'udp') return 'UDP Stream'
    return isTemplate ? 'Reverse Proxy Template' : 'Reverse Proxy'
  }

  function getPrivateCidrState(rec: Record<string, unknown>): PrivateCidrState {
    if (!isPlainRecord(rec.middlewares)) return 'off'
    const cidr = rec.middlewares.cidr_whitelist
    if (!isPlainRecord(cidr) || !Array.isArray(cidr.allow) || cidr.allow.length === 0) {
      return 'off'
    }
    const current = cidr.allow.map(String)
    if (
      current.length === DEFAULT_CIDR_ALLOW.length &&
      DEFAULT_CIDR_ALLOW.every((item) => current.includes(item))
    ) {
      return 'on'
    }
    return 'mixed'
  }

  function isHealthcheckEnabled(rec: Record<string, unknown>): boolean {
    const hc = rec.healthcheck
    if (typeof hc === 'object' && hc !== null && !Array.isArray(hc)) {
      return (hc as Record<string, unknown>).disable !== true
    }
    return true
  }

  function isDashboardEnabled(rec: Record<string, unknown>): boolean {
    const hp = rec.homepage
    if (typeof hp === 'object' && hp !== null && !Array.isArray(hp)) {
      return (hp as Record<string, unknown>).show !== false
    }
    return true
  }

  function updateRouteField(key: string, updater: (draft: Record<string, unknown>) => void) {
    const current = routes[key]
    if (!isPlainRecord(current)) return
    const draft = structuredClone($state.snapshot(current))
    updater(draft)
    onChange({ ...routes, [key]: draft })
  }

  function togglePrivate(key: string) {
    updateRouteField(key, (draft) => {
      const state = getPrivateCidrState(draft)
      if (state === 'mixed') return
      const mws = isPlainRecord(draft.middlewares) ? { ...draft.middlewares } : {}
      if (state === 'on') {
        delete mws.cidr_whitelist
      } else {
        mws.cidr_whitelist = { allow: [...DEFAULT_CIDR_ALLOW] }
      }
      if (Object.keys(mws).length === 0) {
        delete draft.middlewares
      } else {
        draft.middlewares = mws
      }
    })
  }

  function toggleHealthcheck(key: string) {
    updateRouteField(key, (draft) => {
      const hc = isPlainRecord(draft.healthcheck) ? { ...draft.healthcheck } : {}
      if (hc.disable === true) {
        delete hc.disable
      } else {
        hc.disable = true
      }
      if (Object.keys(hc).length === 0) {
        delete draft.healthcheck
      } else {
        draft.healthcheck = hc
      }
    })
  }

  function toggleDashboard(key: string) {
    updateRouteField(key, (draft) => {
      const hp = isPlainRecord(draft.homepage) ? { ...draft.homepage } : {}
      if (hp.show === false) {
        delete hp.show
      } else {
        hp.show = false
      }
      if (Object.keys(hp).length === 0) {
        delete draft.homepage
      } else {
        draft.homepage = hp
      }
    })
  }
</script>

{#if activeSection === 'new-route'}
  <div class="flex h-full min-h-0 flex-col gap-4">
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-foreground">
          {i18n.t('config.sections.newRoute.title')}
        </h2>
        <p class="text-xs text-muted-foreground">
          {i18n.t('config.sections.newRoute.description')}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!newRouteAlias && Object.keys(newRouteDraft).length === 0}
          onclick={handleResetNewRoute}
        >
          <RotateCcw class="h-3.5 w-3.5" />
          <span>{i18n.t('config.provider.resetDraft')}</span>
        </Button>
        <Button
          variant="default"
          size="sm"
          disabled={!trimmedNewAlias || isNewDuplicateAlias}
          onclick={handleCreateNewRoute}
        >
          <Plus class="h-3.5 w-3.5" />
          <span>{i18n.t('config.provider.addRouteButton')}</span>
        </Button>
      </div>
    </div>

    {#if isNewDuplicateAlias}
      <Alert variant="destructive" class="shrink-0">
        {i18n.t('config.provider.duplicateAlias', { alias: trimmedNewAlias })}
      </Alert>
    {:else if newValidateState === 'valid'}
      <Alert variant="success" title={i18n.t('config.routeForm.routeValid')} class="shrink-0">
        {#snippet icon()}
          <CheckCircle2 class="h-4 w-4" />
        {/snippet}
        {i18n.t('config.routeForm.routeValidDesc')}
      </Alert>
    {:else if newValidateState === 'error' && newValidateError}
      <div class="max-h-48 shrink-0 overflow-y-auto">
        <GoDoxyErrorAlert
          error={newValidateError}
          title={i18n.t('config.validationError')}
        />
      </div>
    {/if}

    <div bind:this={newRouteScrollEl} class="min-h-0 flex-1 overflow-y-auto">
      <RouteEditForm
        alias={newRouteAlias}
        route={newRouteDraft}
        {middlewareItemSchema}
        scrollRoot={newRouteScrollEl}
        onAliasChange={(next) => {
          newRouteAlias = next
        }}
        onChange={(next) => {
          newRouteDraft = next
        }}
      />
    </div>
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
      <div class="px-4 py-10 text-center text-sm text-muted-foreground">
        {i18n.t('config.provider.noRoutes')}
      </div>
    {:else}
      <div class="@container">
      <div class="grid grid-cols-1 gap-3 @[620px]:grid-cols-2">
        {#each routeEntries as [key, rec] (key)}
          {@const scheme = typeof rec.scheme === 'string' && rec.scheme ? rec.scheme : 'http'}
          {@const liveStatus = liveStatusMap.get(key)}
          {@const isStream = scheme === 'tcp' || scheme === 'udp'}
          {@const isFS = scheme === 'fileserver'}
          {@const privState = getPrivateCidrState(rec)}
          {@const hcOn = isHealthcheckEnabled(rec)}
          {@const dashOn = isDashboardEnabled(rec)}
          {@const hpIcon = isPlainRecord(rec.homepage) ? (rec.homepage.icon as string | undefined) : undefined}
          <Card
            class="group overflow-hidden transition-colors hover:border-foreground/25"
            contentClass="flex flex-col gap-2.5 p-3"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex min-w-0 flex-1 items-center gap-2.5">
                <AppIcon alias={key} url={hpIcon} name={key} size={32} />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate text-sm font-semibold text-foreground">{key}</span>
                    {#if liveStatus}
                      <HealthBadge status={liveStatus} class="shrink-0" />
                    {/if}
                  </div>
                  <div class="truncate text-xs text-muted-foreground">
                    {routeSubtitle(key, rec)}
                  </div>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  class="h-7 w-7 text-muted-foreground hover:text-foreground"
                  aria-label={i18n.t('home.actions.edit')}
                  title={i18n.t('home.actions.edit')}
                  onclick={() => openEditDialog(key, rec)}
                >
                  <Pencil class="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="h-7 w-7 text-muted-foreground hover:text-foreground"
                  aria-label={i18n.t('config.provider.duplicate')}
                  title={i18n.t('config.provider.duplicate')}
                  onclick={() => handleDuplicate(key, rec)}
                >
                  <Copy class="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="h-7 w-7 text-destructive/80 hover:bg-destructive/15 hover:text-destructive"
                  aria-label={i18n.t('config.provider.delete')}
                  title={i18n.t('config.provider.delete')}
                  onclick={() => handleDelete(key)}
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              {#if !isStream && !isFS}
                <button
                  type="button"
                  disabled={privState === 'mixed'}
                  aria-pressed={privState === 'mixed' ? 'mixed' : privState === 'on'}
                  title={privState === 'mixed' ? i18n.t('config.provider.customCidrTooltip') : undefined}
                  onclick={() => togglePrivate(key)}
                  class={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                    privState === 'mixed'
                      ? 'cursor-not-allowed border-border/70 bg-muted/40 text-muted-foreground opacity-70'
                      : privState === 'on'
                        ? 'cursor-pointer border-border bg-accent text-foreground'
                        : 'cursor-pointer border-border/50 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                  )}
                >
                  <Lock class="h-3 w-3" />
                  <span>{i18n.t('config.provider.chips.private')}</span>
                </button>
              {/if}
              <button
                type="button"
                aria-pressed={hcOn}
                onclick={() => toggleHealthcheck(key)}
                class={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                  hcOn
                    ? 'border-border bg-accent text-foreground'
                    : 'border-border/50 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                )}
              >
                <Activity class="h-3 w-3" />
                <span>{i18n.t('config.provider.chips.healthcheck')}</span>
              </button>
              {#if !isStream}
                <button
                  type="button"
                  aria-pressed={dashOn}
                  onclick={() => toggleDashboard(key)}
                  class={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                    dashOn
                      ? 'border-border bg-accent text-foreground'
                      : 'border-border/50 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground'
                  )}
                >
                  <LayoutGrid class="h-3 w-3" />
                  <span>{i18n.t('config.provider.chips.dashboard')}</span>
                </button>
              {/if}
            </div>

            <div class="truncate rounded-md bg-muted/40 px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
              {describeTarget(rec)}
            </div>
          </Card>
        {/each}
      </div>
      </div>
    {/if}
  </div>
{/if}

<RouteEditFormDialog
  bind:open={editDialogOpen}
  initialAlias={editingKey}
  initialRoute={editingRoute}
  existingAliases={Object.keys(routes).filter((k) => k !== editingKey)}
  {middlewareItemSchema}
  onSave={handleSaveEdited}
/>
