<script lang="ts">
  import { goto, replaceState } from '$app/navigation'
  import { page } from '$app/state'
  import {
    AlertCircle,
    Check,
    CheckCircle2,
    Code2,
    GitCompare,
    Loader2,
    PanelLeftClose,
    PanelLeftOpen,
    RefreshCw,
    Save,
  } from '@lucide/svelte'
  import { Pane, PaneGroup, PaneResizer } from 'paneforge'
  import { onDestroy, onMount } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { api } from '@/lib/api-client'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import ConfigSidebar, { type FileListMap } from '@/lib/components/config/ConfigSidebar.svelte'
  import ConfigYmlEditor from '@/lib/components/config/ConfigYmlEditor.svelte'
  import DiffReviewModal from '@/lib/components/config/DiffReviewModal.svelte'
  import MiddlewareComposeEditor from '@/lib/components/config/MiddlewareComposeEditor.svelte'
  import ProviderRoutesEditor from '@/lib/components/config/ProviderRoutesEditor.svelte'
  import {
    getSectionsForFileType,
    loadConfigSchemas,
    type LoadedConfigSchemas,
  } from '@/lib/components/config/config-helpers'
  import { clearMtlsProfileCache } from '@/lib/components/config/route-form-helpers'
  import { isPlainRecord } from '@/lib/components/form'
  import DirtyGuardModal from '@/lib/components/shell/DirtyGuardModal.svelte'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { ConfigDocumentSession, type ConfigFileType } from '@/lib/config-session.svelte'
  import {
    Alert,
    Badge,
    Button,
    Sheet,
    Skeleton,
    Tooltip,
    toast,
  } from '@/lib/ui'
  import { cn } from '@/lib/utils'
  import { viewport } from '@/lib/viewport.svelte'

  function parseFileType(raw: string | undefined): ConfigFileType {
    if (raw === 'provider' || raw === 'middleware') return raw
    return 'config'
  }

  const routeType = $derived<ConfigFileType>(parseFileType(page.params.type))
  const routeFilename = $derived(page.params.filename || 'config.yml')
  const routeIsNew = $derived(page.url.searchParams.get('new') === '1')
  const routeSectionParam = $derived(page.url.searchParams.get('section') ?? '')

  const session = new ConfigDocumentSession<Record<string, unknown>>()

  let schemas = $state<LoadedConfigSchemas | null>(null)
  let files = $state<FileListMap>({ config: ['config.yml'], provider: [], middleware: [] })
  let activeSection = $state('')
  let sidebarCollapsed = $state(false)
  let showYamlPane = $state(true)
  let mobileSidebarOpen = $state(false)
  let mobileTab = $state<'form' | 'yaml' | 'validation'>('form')
  let diffOpen = $state(false)
  let saveJustSucceeded = $state(false)
  let saveBadgeTimer: ReturnType<typeof setTimeout> | null = null

  let formScrollEl = $state<HTMLDivElement | null>(null)
  let configYmlRef = $state<{ scrollToSection: (id: string) => void } | null>(null)
  let dirtyGuardRef = $state<{ requestAction: (fn: () => void | Promise<void>) => void } | null>(
    null
  )

  const sections = $derived(getSectionsForFileType(routeType))

  const activeYamlSchema = $derived.by(() => {
    if (!schemas) return undefined
    if (routeType === 'provider') return schemas.RoutesSchema as Record<string, unknown>
    if (routeType === 'middleware') return schemas.MiddlewareComposeSchema as Record<string, unknown>
    return schemas.ConfigSchema as Record<string, unknown>
  })

  const parsedRecord = $derived<Record<string, unknown>>(
    isPlainRecord(session.parsedObject) ? session.parsedObject : {}
  )

  async function fetchFileList() {
    try {
      const res = await api.file.list()
      const data = res.data as Partial<FileListMap> | undefined
      files = {
        config: Array.isArray(data?.config) && data.config.length > 0 ? data.config : ['config.yml'],
        provider: Array.isArray(data?.provider) ? data.provider : [],
        middleware: Array.isArray(data?.middleware) ? data.middleware : [],
      }
    } catch {
      // keep existing list
    }
  }

  onMount(() => {
    void loadConfigSchemas().then((loaded) => {
      schemas = loaded
    })
    void fetchFileList()
  })

  // Load file whenever route params change
  $effect(() => {
    const type = routeType
    const filename = routeFilename
    const isNewFile = routeIsNew
    void session.load({ type, filename, isNewFile })
  })

  // Sync activeSection with URL ?section=
  $effect(() => {
    const available = sections
    if (available.length === 0) return
    if (routeSectionParam && available.some((s) => s.id === routeSectionParam)) {
      activeSection = routeSectionParam
    } else if (!available.some((s) => s.id === activeSection)) {
      activeSection = available[0]!.id
    }
  })

  function handleGlobalKeyDown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      void handleSave()
    }
  }

  // Global Cmd+S / Ctrl+S shortcut
  $effect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown)
    }
  })

  onDestroy(() => {
    session.destroy()
    if (saveBadgeTimer) clearTimeout(saveBadgeTimer)
  })

  async function handleSave(): Promise<boolean> {
    if (session.isSaving) return false
    const wasNew = Boolean(session.file.isNewFile)
    const ok = await session.save()
    if (ok) {
      saveJustSucceeded = true
      if (saveBadgeTimer) clearTimeout(saveBadgeTimer)
      saveBadgeTimer = setTimeout(() => {
        saveJustSucceeded = false
      }, 2000)
      if (session.file.type === 'config') {
        clearMtlsProfileCache()
      }
      toast.success(i18n.t('config.saveSuccess', { filename: session.file.filename }))
      if (wasNew) {
        const cleanUrl = new URL(page.url.href)
        cleanUrl.searchParams.delete('new')
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        replaceState(cleanUrl, page.state)
        void fetchFileList()
      }
    } else {
      toast.error(i18n.t('config.saveFailed'))
    }
    return ok
  }

  function handleReload() {
    dirtyGuardRef?.requestAction(async () => {
      await session.load({
        type: routeType,
        filename: routeFilename,
        isNewFile: session.file.isNewFile,
      })
      void fetchFileList()
    })
  }

  function handleSelectFile(type: ConfigFileType, filename: string) {
    mobileSidebarOpen = false
    if (type === routeType && filename === routeFilename) return
    const defaultSec = getSectionsForFileType(type)[0]?.id ?? ''
    const params = new URLSearchParams()
    if (defaultSec) params.set('section', defaultSec)
    const target = `/config/${encodeURIComponent(type)}/${encodeURIComponent(filename)}?${params.toString()}`
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(target)
  }

  function handleCreateFile(type: 'provider' | 'middleware', filename: string) {
    mobileSidebarOpen = false
    const defaultSec = getSectionsForFileType(type)[0]?.id ?? ''
    const params = new URLSearchParams({ new: '1' })
    if (defaultSec) params.set('section', defaultSec)
    const target = `/config/${encodeURIComponent(type)}/${encodeURIComponent(filename)}?${params.toString()}`
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(target)
  }

  function handleSelectSection(sectionId: string) {
    activeSection = sectionId
    mobileSidebarOpen = false
    if (viewport.isMobile) {
      mobileTab = 'form'
    }
    if (routeType === 'config') {
      configYmlRef?.scrollToSection(sectionId)
    } else if (typeof window !== 'undefined') {
      const nextUrl = new URL(page.url.href)
      nextUrl.searchParams.set('section', sectionId)
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      replaceState(nextUrl, page.state)
    }
  }
</script>

{#snippet formPaneContent()}
  <div bind:this={formScrollEl} class="h-full overflow-y-auto p-4 sm:p-5">
    {#if session.isLoading || !schemas}
      <div class="space-y-4">
        <Skeleton class="h-10 w-64" />
        <Skeleton class="h-44 w-full" />
        <Skeleton class="h-44 w-full" />
      </div>
    {:else if session.loadError}
      <Alert variant="destructive" title={i18n.t('config.loadError')}>
        {session.loadError}
      </Alert>
    {:else if routeType === 'config'}
      <ConfigYmlEditor
        bind:this={configYmlRef}
        config={parsedRecord}
        {schemas}
        changedPaths={session.changedPaths}
        bind:activeSection
        scrollRoot={formScrollEl}
        onChange={(next) => session.updateFromForm(next)}
      />
    {:else if routeType === 'provider'}
      {#key `${routeType}:${routeFilename}`}
        <ProviderRoutesEditor
          routes={parsedRecord}
          {activeSection}
          middlewareItemSchema={schemas.MiddlewareComposeSchema.definitions?.MiddlewareComposeItem}
          onChange={(next) => session.updateFromForm(next)}
          onSwitchSection={handleSelectSection}
        />
      {/key}
    {:else if routeType === 'middleware'}
      {#key `${routeType}:${routeFilename}`}
        <MiddlewareComposeEditor
          compose={parsedRecord}
          middlewareItemSchema={schemas.MiddlewareComposeSchema.definitions?.MiddlewareComposeItem}
          onChange={(next) => session.updateFromForm(next)}
        />
      {/key}
    {:else}
      <div class="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {i18n.t('config.editorLoading')}
      </div>
    {/if}
  </div>
{/snippet}

{#snippet yamlPaneContent()}
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
      <div class="flex min-w-0 items-center gap-2">
        <span class="truncate font-mono text-xs font-semibold text-foreground">
          {routeFilename}
        </span>
        {#if session.file.isNewFile}
          <Badge variant="secondary" class="text-[10px]">{i18n.t('config.newFileBadge')}</Badge>
        {/if}
        {#if session.isDirty}
          <Badge variant="warning" class="text-[10px]">{i18n.t('config.unsavedBadge')}</Badge>
        {/if}
      </div>
      {#if !session.validateError}
        <span class="inline-flex items-center gap-1 text-[11px] font-medium text-tone-running">
          <CheckCircle2 class="h-3.5 w-3.5" />
          <span>{i18n.t('config.validYaml')}</span>
        </span>
      {:else}
        <span class="inline-flex items-center gap-1 text-[11px] font-medium text-destructive">
          <AlertCircle class="h-3.5 w-3.5" />
          <span>{i18n.t('config.validationError')}</span>
        </span>
      {/if}
    </div>

    <div class="min-h-0 flex-1 overflow-hidden">
      <CodeMirrorEditor
        language="yaml"
        schema={activeYamlSchema}
        value={session.yamlText}
        minHeight="100%"
        maxHeight="100%"
        class="h-full rounded-none border-0"
        onChange={(next) => session.updateFromYaml(next)}
      />
    </div>

    {#if session.validateError && !viewport.isMobile}
      <div class="max-h-44 overflow-y-auto border-t border-destructive/30">
        <GoDoxyErrorAlert
          error={session.validateError}
          title={i18n.t('config.validationError')}
          class="rounded-none border-0"
        />
      </div>
    {/if}
  </div>
{/snippet}

{#snippet sidebarContent()}
  <ConfigSidebar
    activeFile={session.file}
    {files}
    {sections}
    {activeSection}
    changedPaths={session.changedPaths}
    isDirty={session.isDirty}
    isSaving={session.isSaving}
    {saveJustSucceeded}
    isLoading={session.isLoading}
    onSelectSection={handleSelectSection}
    onSelectFile={handleSelectFile}
    onCreateFile={handleCreateFile}
    onReload={handleReload}
    onOpenDiff={() => {
      diffOpen = true
    }}
    onSave={() => void handleSave()}
  />
{/snippet}

<svelte:head>
  <title>{routeFilename} · {i18n.t('app.title')}</title>
</svelte:head>

<div class="flex h-[calc(100dvh-3rem)] w-full min-w-0 overflow-hidden bg-background">
  {#if viewport.isMobile}
    <Sheet bind:open={mobileSidebarOpen} side="left" title={i18n.t('nav.config')}>
      {@render sidebarContent()}
    </Sheet>
  {:else if !sidebarCollapsed}
    <aside class="flex w-[280px] shrink-0 flex-col border-r border-border bg-card/50">
      <div class="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span class="truncate font-mono text-xs font-semibold text-foreground">
          {routeFilename}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={i18n.t('config.collapseSidebar')}
          onclick={() => {
            sidebarCollapsed = true
          }}
          class="h-7 w-7"
        >
          <PanelLeftClose class="h-4 w-4" />
        </Button>
      </div>
      <div class="min-h-0 flex-1">
        {@render sidebarContent()}
      </div>
    </aside>
  {/if}

  <main class="flex min-w-0 flex-1 flex-col overflow-hidden">
    <!-- Unified main action toolbar -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/60 px-3 py-2">
      <div class="flex min-w-0 items-center gap-2">
        {#if viewport.isMobile || sidebarCollapsed}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={i18n.t('config.expandSidebar')}
            onclick={() => {
              if (viewport.isMobile) {
                mobileSidebarOpen = true
              } else {
                sidebarCollapsed = false
              }
            }}
            class="h-7 w-7 shrink-0"
          >
            <PanelLeftOpen class="h-4 w-4" />
          </Button>
        {/if}
        <span class="truncate font-mono text-xs font-semibold text-foreground">
          {routeFilename}
        </span>
        {#if session.file.isNewFile}
          <Badge variant="secondary" class="text-[10px]">{i18n.t('config.newFileBadge')}</Badge>
        {/if}
        {#if session.isDirty}
          <Badge variant="warning" class="text-[10px]">{i18n.t('config.unsavedBadge')}</Badge>
        {/if}
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        {#if viewport.isMobile}
          <div
            role="tablist"
            aria-label={i18n.t('config.viewMode')}
            class="inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'form'}
              onclick={() => {
                mobileTab = 'form'
              }}
              class={cn(
                'rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                mobileTab === 'form'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {i18n.t('config.tabs.form')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'yaml'}
              onclick={() => {
                mobileTab = 'yaml'
              }}
              class={cn(
                'rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                mobileTab === 'yaml'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {i18n.t('config.tabs.yaml')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'validation'}
              onclick={() => {
                mobileTab = 'validation'
              }}
              class={cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                mobileTab === 'validation'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{i18n.t('config.tabs.validation')}</span>
              {#if session.validateError}
                <Badge variant="destructive" class="h-4 px-1 text-[10px]">1</Badge>
              {/if}
            </button>
          </div>
        {:else}
          <Button
            variant={showYamlPane ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={showYamlPane}
            onclick={() => {
              showYamlPane = !showYamlPane
            }}
            class="h-8 gap-1.5 px-2.5 text-xs"
          >
            <Code2 class="h-3.5 w-3.5" />
            <span>{showYamlPane ? i18n.t('config.hideYaml') : i18n.t('config.showYaml')}</span>
          </Button>
        {/if}

        <Tooltip text={i18n.t('config.reload')}>
          {#snippet children({ props })}
            <Button
              {...props}
              variant="outline"
              size="icon-sm"
              disabled={session.isLoading}
              aria-label={i18n.t('config.reload')}
              onclick={handleReload}
            >
              <RefreshCw class={cn('h-3.5 w-3.5', session.isLoading && 'animate-spin')} />
            </Button>
          {/snippet}
        </Tooltip>

        <Tooltip text={i18n.t('config.diff.button')}>
          {#snippet children({ props })}
            <Button
              {...props}
              variant="outline"
              size="icon-sm"
              class="relative"
              aria-label={i18n.t('config.diff.button')}
              onclick={() => {
                diffOpen = true
              }}
            >
              <GitCompare class="h-3.5 w-3.5" />
              {#if session.changedPaths.length > 0}
                <span
                  class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
                >
                  {session.changedPaths.length}
                </span>
              {/if}
            </Button>
          {/snippet}
        </Tooltip>

        <Button
          variant={session.isDirty ? 'default' : 'outline'}
          size="sm"
          disabled={session.isSaving || (!session.isDirty && !session.file.isNewFile)}
          onclick={() => void handleSave()}
          class="h-8 gap-1.5 px-2.5 text-xs"
        >
          {#if session.isSaving}
            <Loader2 class="h-3.5 w-3.5 animate-spin" />
            <span>{i18n.t('config.saving')}</span>
          {:else if saveJustSucceeded}
            <Check class="h-3.5 w-3.5 text-tone-running" />
            <span>{i18n.t('config.saved')}</span>
          {:else}
            <Save class="h-3.5 w-3.5" />
            <span>{i18n.t('config.save')}</span>
            <kbd class="hidden rounded border border-current/25 px-1 font-mono text-[10px] sm:inline">
              ⌘S
            </kbd>
          {/if}
        </Button>
      </div>
    </div>

    {#if viewport.isMobile}
      {#if session.validateError && mobileTab !== 'validation'}
        <div
          class="flex items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive"
        >
          <div class="flex min-w-0 items-center gap-1.5">
            <AlertCircle class="h-3.5 w-3.5 shrink-0" />
            <span class="truncate">{session.validateError.message}</span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            class="shrink-0 text-destructive hover:bg-destructive/15"
            onclick={() => {
              mobileTab = 'validation'
            }}
          >
            {i18n.t('config.tabs.validation')}
          </Button>
        </div>
      {/if}

      <div class="min-h-0 flex-1 overflow-hidden">
        {#if mobileTab === 'form'}
          {@render formPaneContent()}
        {:else if mobileTab === 'yaml'}
          {@render yamlPaneContent()}
        {:else}
          <div class="h-full overflow-y-auto p-4">
            {#if session.validateError}
              <GoDoxyErrorAlert
                error={session.validateError}
                title={i18n.t('config.validationError')}
              />
            {:else}
              <Alert variant="success" title={i18n.t('config.validYaml')}>
                {i18n.t('config.noValidationErrors')}
              </Alert>
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <div class="min-h-0 flex-1 overflow-hidden">
        {#if showYamlPane}
          <PaneGroup direction="horizontal" autoSaveId="godoxy-config-split" class="h-full w-full">
            <Pane defaultSize={60} minSize={30} class="min-w-0 overflow-hidden">
              {@render formPaneContent()}
            </Pane>
            <PaneResizer
              class="w-1.5 shrink-0 cursor-col-resize bg-border/60 transition-colors hover:bg-primary/50"
            />
            <Pane defaultSize={40} minSize={25} class="min-w-0 overflow-hidden bg-card/30">
              {@render yamlPaneContent()}
            </Pane>
          </PaneGroup>
        {:else}
          <div class="h-full w-full overflow-hidden">
            {@render formPaneContent()}
          </div>
        {/if}
      </div>
    {/if}
  </main>
</div>

<DiffReviewModal
  bind:open={diffOpen}
  filename={routeFilename}
  originalObject={session.originalObject}
  parsedObject={session.parsedObject}
  changedPaths={session.changedPaths}
  saving={session.isSaving}
  onSave={handleSave}
/>

<DirtyGuardModal
  bind:this={dirtyGuardRef}
  isDirty={session.isDirty}
  onSave={handleSave}
/>
