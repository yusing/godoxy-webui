<script lang="ts">
  import { page } from '$app/state'
  import { Check, Info, Loader2, RefreshCw, RotateCcw, Save } from '@lucide/svelte'
  import { onDestroy, onMount } from 'svelte'
  import { i18n } from '@/i18n/index.svelte'
  import type { SystemInfo } from '@/lib/api'
  import CodeMirrorEditor from '@/lib/components/common/CodeMirrorEditor.svelte'
  import {
    loadConfigSchemas,
    middlewareUseToSnakeCase,
    type LoadedConfigSchemas,
  } from '@/lib/components/config/config-helpers'
  import {
    clearMtlsProfileCache,
    middlewaresListToMap,
    middlewaresMapToList,
    stringifyRouteRules,
  } from '@/lib/components/config/route-form-helpers'
  import {
    ListInput,
    MapInput,
    NamedListInput,
    SectionedForm,
    cleanRecord,
    isPlainRecord,
    type FormSectionDef,
  } from '@/lib/components/form'
  import DirtyGuardModal from '@/lib/components/shell/DirtyGuardModal.svelte'
  import GoDoxyErrorAlert from '@/lib/components/shell/GoDoxyErrorAlert.svelte'
  import { ConfigDocumentSession } from '@/lib/config-session.svelte'
  import { languageController } from '@/lib/language.svelte'
  import {
    createPref,
    type HomeSortMethod,
    type RoutesDisplaySettings,
    type UILanguage,
    type UITheme,
  } from '@/lib/persisted.svelte'
  import { selectDisks } from '@/lib/stats-utils'
  import { themeController } from '@/lib/theme.svelte'
  import {
    Alert,
    Button,
    RadioGroup,
    Select,
    Skeleton,
    Switch,
    Tooltip,
    toast,
    type RadioOption,
    type SelectOption,
  } from '@/lib/ui'
  import { wsManager } from '@/lib/ws-manager.svelte'

  const UNSET = '__godoxy_unset__'

  // Persisted client preferences
  const sortMethodPref = createPref('home.sortMethod')
  const secondDrivePref = createPref('home.selectedSecondDrive')
  const homeUiPref = createPref('home.ui')
  const routesDisplayPref = createPref('routes.displaySettings')

  // Isolated ConfigDocumentSession locked to config.yml (never shared with Config Editor)
  const webuiSession = new ConfigDocumentSession<Record<string, unknown>>()

  let schemas = $state<LoadedConfigSchemas | null>(null)
  let systemInfo = $state<SystemInfo | null>(null)
  let activeSection = $state(page.url.searchParams.get('section') || 'appearance')
  let saveJustSucceeded = $state(false)
  let saveTimer: ReturnType<typeof setTimeout> | null = null
  let dirtyGuardRef = $state<{ requestAction: (fn: () => void | Promise<void>) => void } | null>(
    null
  )

  onMount(() => {
    void loadConfigSchemas().then((loaded) => {
      schemas = loaded
    })
    void webuiSession.load({ type: 'config', filename: 'config.yml' })
  })

  // Subscribe to /metrics/system_info for non-root mounts
  $effect(() => {
    const sub = wsManager.subscribe<SystemInfo>({
      endpoint: '/metrics/system_info',
      query: { interval: '2s' },
      deduplicate: true,
      onMessage(data) {
        systemInfo = data
      },
    })
    return () => {
      sub.unsubscribe()
    }
  })

  onDestroy(() => {
    webuiSession.destroy()
    sortMethodPref.destroy()
    secondDrivePref.destroy()
    homeUiPref.destroy()
    routesDisplayPref.destroy()
    if (saveTimer) clearTimeout(saveTimer)
  })

  const sections = $derived<FormSectionDef[]>([
    {
      id: 'appearance',
      label: i18n.t('settings.sections.appearance.title'),
      description: i18n.t('settings.sections.appearance.description'),
      badge: i18n.t('settings.scope.local'),
      badgeVariant: 'muted',
    },
    {
      id: 'apps',
      label: i18n.t('settings.sections.apps.title'),
      description: i18n.t('settings.sections.apps.description'),
      badge: i18n.t('settings.scope.local'),
      badgeVariant: 'muted',
    },
    {
      id: 'routes-list',
      label: i18n.t('settings.sections.routesList.title'),
      description: i18n.t('settings.sections.routesList.description'),
      badge: i18n.t('settings.scope.local'),
      badgeVariant: 'muted',
    },
    {
      id: 'webui-route',
      label: i18n.t('settings.sections.webuiRoute.title'),
      description: i18n.t('settings.sections.webuiRoute.description'),
      badge: i18n.t('settings.scope.server'),
      badgeVariant: 'info',
      dirty: webuiSession.isDirty,
    },
  ])

  const themeOptions = $derived<RadioOption[]>([
    { value: 'light', label: i18n.t('theme.light') },
    { value: 'dark', label: i18n.t('theme.dark') },
    { value: 'system', label: i18n.t('theme.system') },
  ])

  const languageOptions = $derived<RadioOption[]>([
    { value: 'system', label: i18n.t('language.system') },
    { value: 'en', label: 'English' },
    { value: 'zh-CN', label: '简体中文' },
    { value: 'zh-TW', label: '繁體中文' },
  ])

  const sortOptions = $derived<RadioOption[]>([
    { value: 'alphabetical', label: i18n.t('settings.apps.sortAlphabetical') },
    { value: 'clicks', label: i18n.t('settings.apps.sortClicks') },
    { value: 'custom', label: i18n.t('settings.apps.sortCustom') },
  ])

  const diskSelection = $derived(selectDisks(systemInfo?.disks, secondDrivePref.value))
  const secondDriveOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...diskSelection.secondaryOptions.map((mount) => ({ value: mount, label: mount })),
  ])

  const routesSwitches = $derived<
    { key: keyof RoutesDisplaySettings; label: string; description: string }[]
  >([
    {
      key: 'dockerOnly',
      label: i18n.t('routes.filters.dockerOnly'),
      description: i18n.t('settings.routesList.dockerOnlyDesc'),
    },
    {
      key: 'proxmoxOnly',
      label: i18n.t('routes.filters.proxmoxOnly'),
      description: i18n.t('settings.routesList.proxmoxOnlyDesc'),
    },
    {
      key: 'hideUnknown',
      label: i18n.t('routes.filters.hideUnknown'),
      description: i18n.t('settings.routesList.hideUnknownDesc'),
    },
    {
      key: 'hideExcluded',
      label: i18n.t('routes.filters.hideExcluded'),
      description: i18n.t('settings.routesList.hideExcludedDesc'),
    },
    {
      key: 'hideUptimebar',
      label: i18n.t('routes.filters.hideUptimebar'),
      description: i18n.t('settings.routesList.hideUptimebarDesc'),
    },
  ])

  const parsedConfig = $derived<Record<string, unknown>>(
    isPlainRecord(webuiSession.parsedObject) ? webuiSession.parsedObject : {}
  )
  const webuiObj = $derived<Record<string, unknown>>(
    isPlainRecord(parsedConfig.webui) ? parsedConfig.webui : {}
  )
  const mtlsProfileKeys = $derived(
    isPlainRecord(parsedConfig.inbound_mtls_profiles)
      ? Object.keys(parsedConfig.inbound_mtls_profiles)
      : []
  )
  const mtlsOptions = $derived<SelectOption[]>([
    { value: UNSET, label: i18n.t('form.noneOption') },
    ...mtlsProfileKeys.map((k) => ({ value: k, label: k })),
  ])

  const webuiAccessLogSchema = $derived(
    schemas?.ConfigSchema.properties?.webui?.properties?.access_log
  )

  function updateWebuiField(key: string, val: unknown) {
    const nextWebui = { ...webuiObj }
    if (val === undefined) {
      delete nextWebui[key]
    } else {
      nextWebui[key] = val
    }
    const nextConfig = { ...parsedConfig }
    const cleaned = cleanRecord(nextWebui)
    if (cleaned) {
      nextConfig.webui = cleaned
    } else {
      delete nextConfig.webui
    }
    webuiSession.updateFromForm(nextConfig)
  }

  async function handleSaveWebui(): Promise<boolean> {
    const ok = await webuiSession.save()
    if (ok) {
      clearMtlsProfileCache()
      saveJustSucceeded = true
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        saveJustSucceeded = false
      }, 2000)
      toast.success(i18n.t('config.saveSuccess', { filename: 'config.yml' }))
    } else {
      toast.error(i18n.t('config.saveFailed'))
    }
    return ok
  }

  function handleReloadWebui() {
    dirtyGuardRef?.requestAction(async () => {
      await webuiSession.load({ type: 'config', filename: 'config.yml' })
    })
  }
</script>

<svelte:head>
  <title>{i18n.t('settings.title')} · {i18n.t('app.title')}</title>
</svelte:head>

<div class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
  <header class="mb-6 space-y-1">
    <h1 class="text-xl font-semibold tracking-tight text-foreground">
      {i18n.t('settings.title')}
    </h1>
    <p class="text-sm text-muted-foreground">
      {i18n.t('settings.description')}
    </p>
  </header>

  <SectionedForm {sections} bind:activeSection syncQueryParam="section" navPosition="left">
    {#snippet sectionContent(section)}
      {#if section.id === 'appearance'}
        <div class="space-y-5">
          <div class="space-y-2">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('settings.appearance.colorTheme')}
            </div>
            <RadioGroup
              value={themeController.preference}
              options={themeOptions}
              orientation="horizontal"
              onValueChange={(v) => {
                if (v === 'light' || v === 'dark' || v === 'system') {
                  themeController.setTheme(v as UITheme)
                }
              }}
            />
          </div>

          <div class="space-y-2 border-t border-border/60 pt-4">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('settings.appearance.language')}
            </div>
            <RadioGroup
              value={languageController.preference}
              options={languageOptions}
              orientation="horizontal"
              onValueChange={(v) => {
                if (v === 'system' || v === 'en' || v === 'zh-CN' || v === 'zh-TW') {
                  languageController.setLanguage(v as UILanguage)
                }
              }}
            />
          </div>

          <div class="flex items-start justify-between gap-4 border-t border-border/60 pt-4">
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <span>{i18n.t('settings.appearance.themeAwareIcons')}</span>
                <Tooltip text={i18n.t('settings.appearance.themeAwareIconsTooltip')}>
                  {#snippet children({ props })}
                    <button
                      {...props}
                      type="button"
                      class="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label={i18n.t('settings.appearance.themeAwareIconsTooltip')}
                    >
                      <Info class="h-3.5 w-3.5" />
                    </button>
                  {/snippet}
                </Tooltip>
              </div>
              <p class="text-xs text-muted-foreground">
                {i18n.t('settings.appearance.themeAwareIconsDesc')}
              </p>
            </div>
            <Switch
              checked={homeUiPref.value.iconThemeAware}
              ariaLabel={i18n.t('settings.appearance.themeAwareIcons')}
              onCheckedChange={(checked) => {
                homeUiPref.value = { ...homeUiPref.value, iconThemeAware: checked }
              }}
            />
          </div>
        </div>
      {:else if section.id === 'apps'}
        <div class="space-y-5">
          <div class="space-y-2">
            <div class="text-xs font-medium text-foreground">
              {i18n.t('settings.apps.sortMethod')}
            </div>
            <RadioGroup
              value={sortMethodPref.value}
              options={sortOptions}
              orientation="horizontal"
              onValueChange={(v) => {
                if (v === 'alphabetical' || v === 'clicks' || v === 'custom') {
                  sortMethodPref.value = v as HomeSortMethod
                }
              }}
            />
          </div>

          {#if diskSelection.secondaryOptions.length > 0}
            <div class="space-y-1.5 border-t border-border/60 pt-4">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('settings.apps.secondDrive')}
              </div>
              <p class="text-xs text-muted-foreground">
                {i18n.t('settings.apps.secondDriveDesc')}
              </p>
              <Select
                value={secondDrivePref.value || UNSET}
                options={secondDriveOptions}
                ariaLabel={i18n.t('settings.apps.secondDrive')}
                onValueChange={(v) => {
                  secondDrivePref.value = v === UNSET ? '' : v
                }}
                class="max-w-sm"
              />
            </div>
          {/if}

          <div class="flex items-start justify-between gap-4 border-t border-border/60 pt-4">
            <div class="min-w-0 space-y-0.5">
              <div class="text-sm font-medium text-foreground">
                {i18n.t('settings.apps.segmentByCategories')}
              </div>
              <p class="text-xs text-muted-foreground">
                {i18n.t('settings.apps.segmentByCategoriesDesc')}
              </p>
            </div>
            <Switch
              checked={homeUiPref.value.segmentedByCategories}
              ariaLabel={i18n.t('settings.apps.segmentByCategories')}
              onCheckedChange={(checked) => {
                homeUiPref.value = { ...homeUiPref.value, segmentedByCategories: checked }
              }}
            />
          </div>

          {#if !homeUiPref.value.showKeyboardHints}
            <div class="flex items-center justify-between gap-4 border-t border-border/60 pt-4">
              <div class="min-w-0 space-y-0.5">
                <div class="text-sm font-medium text-foreground">
                  {i18n.t('settings.apps.keyboardHints')}
                </div>
                <p class="text-xs text-muted-foreground">
                  {i18n.t('settings.apps.keyboardHintsDesc')}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onclick={() => {
                  homeUiPref.value = { ...homeUiPref.value, showKeyboardHints: true }
                  toast.success(i18n.t('settings.apps.keyboardHintsRestored'))
                }}
              >
                <RotateCcw class="h-3.5 w-3.5" />
                <span>{i18n.t('settings.apps.restoreKeyboardHints')}</span>
              </Button>
            </div>
          {/if}
        </div>
      {:else if section.id === 'routes-list'}
        <div class="divide-y divide-border/60">
          {#each routesSwitches as item (item.key)}
            <div class="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div class="min-w-0 space-y-0.5">
                <div class="text-sm font-medium text-foreground">{item.label}</div>
                <p class="text-xs text-muted-foreground">{item.description}</p>
              </div>
              <Switch
                checked={routesDisplayPref.value[item.key]}
                ariaLabel={item.label}
                onCheckedChange={(checked) => {
                  routesDisplayPref.value = {
                    ...routesDisplayPref.value,
                    [item.key]: checked,
                  }
                }}
              />
            </div>
          {/each}
        </div>
      {:else if section.id === 'webui-route'}
        {#if webuiSession.isLoading || !schemas}
          <div class="space-y-3">
            <Skeleton class="h-9 w-full" />
            <Skeleton class="h-28 w-full" />
          </div>
        {:else if webuiSession.loadError}
          <Alert variant="destructive" title={i18n.t('config.loadError')}>
            {webuiSession.loadError}
          </Alert>
        {:else}
          <div class="space-y-5 rounded-lg border border-primary/25 bg-primary/[0.03] p-4 sm:p-5">
            <ListInput
              label={i18n.t('settings.webuiRoute.aliases')}
              description={i18n.t('settings.webuiRoute.aliasesDesc')}
              values={Array.isArray(webuiObj.aliases) ? webuiObj.aliases.map(String) : undefined}
              placeholder="godoxy"
              onChange={(val) => updateWebuiField('aliases', val)}
            />

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('config.routeForm.inboundMtlsProfile')}
              </div>
              <Select
                value={typeof webuiObj.inbound_mtls_profile === 'string' &&
                webuiObj.inbound_mtls_profile
                  ? webuiObj.inbound_mtls_profile
                  : UNSET}
                options={mtlsOptions}
                ariaLabel={i18n.t('config.routeForm.inboundMtlsProfile')}
                onValueChange={(v) =>
                  updateWebuiField('inbound_mtls_profile', v === UNSET ? undefined : v)}
                class="max-w-sm"
              />
            </div>

            <div class="rounded-md border-l-2 border-border/70 bg-muted/25 p-3.5">
              <MapInput
                schema={webuiAccessLogSchema}
                fieldKey="access_log"
                value={isPlainRecord(webuiObj.access_log) ? webuiObj.access_log : undefined}
                onChange={(val) => updateWebuiField('access_log', val)}
              />
            </div>

            <NamedListInput
              schema={schemas.MiddlewareComposeSchema.definitions?.MiddlewareComposeItem}
              fieldKey="middlewares"
              label={i18n.t('routes.cards.middlewares')}
              keyField="use"
              normalizeKey={middlewareUseToSnakeCase}
              items={middlewaresMapToList(webuiObj.middlewares)}
              addLabel={i18n.t('config.entrypoint.addMiddleware')}
              onChange={(val) => updateWebuiField('middlewares', middlewaresListToMap(val))}
            />

            <div class="space-y-1.5">
              <div class="text-xs font-medium text-foreground">
                {i18n.t('routes.cards.rules')}
              </div>
              <CodeMirrorEditor
                language="rules-block"
                value={stringifyRouteRules(webuiObj.rules)}
                placeholder={i18n.t('playground.rulesPlaceholder')}
                minHeight="220px"
                maxHeight="45vh"
                onChange={(next) =>
                  updateWebuiField('rules', next.trim().length > 0 ? next : undefined)}
              />
            </div>

            {#if webuiSession.validateError}
              <GoDoxyErrorAlert
                error={webuiSession.validateError}
                title={i18n.t('config.validationError')}
              />
            {/if}

            <div
              class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
            >
              <p class="text-xs text-muted-foreground">
                {i18n.t('settings.webuiRoute.saveNote')}
              </p>
              <div class="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={webuiSession.isLoading || webuiSession.isSaving}
                  onclick={handleReloadWebui}
                >
                  <RefreshCw class="h-3.5 w-3.5" />
                  <span>{i18n.t('config.reload')}</span>
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  disabled={webuiSession.isSaving || !webuiSession.isDirty}
                  onclick={() => void handleSaveWebui()}
                >
                  {#if webuiSession.isSaving}
                    <Loader2 class="h-3.5 w-3.5 animate-spin" />
                    <span>{i18n.t('config.saving')}</span>
                  {:else if saveJustSucceeded}
                    <Check class="h-3.5 w-3.5" />
                    <span>{i18n.t('config.saved')}</span>
                  {:else}
                    <Save class="h-3.5 w-3.5" />
                    <span>{i18n.t('config.save')}</span>
                  {/if}
                </Button>
              </div>
            </div>
          </div>
        {/if}
      {/if}
    {/snippet}
  </SectionedForm>
</div>

<DirtyGuardModal
  bind:this={dirtyGuardRef}
  isDirty={webuiSession.isDirty}
  onSave={handleSaveWebui}
/>
