<script module lang="ts">
  export interface PaletteApp {
    alias: string
    name: string
    url: string
  }

  export interface PaletteConfigFile {
    type: 'config' | 'provider' | 'middleware'
    filename: string
  }
</script>

<script lang="ts">
  import { goto } from '$app/navigation'
  import {
    BookOpen,
    ExternalLink,
    FileCode2,
    Globe,
    LayoutGrid,
    Monitor,
    Moon,
    Play,
    RefreshCw,
    Route,
    Server,
    Settings,
    Sliders,
    Sun,
  } from '@lucide/svelte'
  import { i18n } from '@/i18n/index.svelte'
  import { CONFIG_SECTIONS } from '@/lib/components/config/config-helpers'
  import { docsUrl } from '@/lib/docs-url'
  import { languageController } from '@/lib/language.svelte'
  import type { UILanguage, UITheme } from '@/lib/persisted.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Command } from 'bits-ui'
  import CommandDialog from '@/lib/ui/CommandDialog.svelte'

  interface Props {
    open?: boolean
    /** Search text typed into the palette. */
    query?: string
    /** Visible homepage apps, sorted by name. */
    homepageApps?: PaletteApp[]
    routeAliases?: string[]
    agentNames?: string[]
    configFiles?: PaletteConfigFile[]
    /** Running GoDoxy version, so Docs opens the matching docs; empty opens the latest. */
    version?: string
    /** Called when an app entry is chosen, before it opens in a new tab. */
    onLaunchApp?: (app: PaletteApp) => void
    onReconnect: () => void
  }

  let {
    open = $bindable(false),
    query = $bindable(''),
    homepageApps = [],
    routeAliases = [],
    agentNames = [],
    configFiles = [],
    version = '',
    onLaunchApp,
    onReconnect,
  }: Props = $props()

  const configSections = $derived(
    CONFIG_SECTIONS.map((s) => ({
      id: s.id,
      title: i18n.t(`${s.i18nKey}.title`),
    }))
  )

  function navigate(path: string) {
    open = false
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(path)
  }

  function openExternal(url: string) {
    open = false
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  function applyTheme(next: UITheme) {
    themeController.setTheme(next)
    open = false
  }

  function applyLanguage(next: UILanguage) {
    languageController.setLanguage(next)
    open = false
  }

  function launchApp(app: PaletteApp) {
    open = false
    onLaunchApp?.(app)
    if (typeof window !== 'undefined' && app.url) {
      window.open(app.url, '_blank', 'noopener,noreferrer')
    }
  }

  const itemClass =
    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground outline-none select-none cursor-pointer data-[selected]:bg-accent data-[selected]:text-accent-foreground'
  const headingClass =
    'px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground'
</script>

<CommandDialog
  bind:open
  bind:value={query}
  title={i18n.t('commandPalette.title')}
  placeholder={i18n.t('commandPalette.placeholder')}
  emptyText={i18n.t('commandPalette.empty')}
>
  <Command.Group>
    <Command.GroupHeading class={headingClass}>
      {i18n.t('commandPalette.groups.pages')}
    </Command.GroupHeading>
    <Command.GroupItems>
      <Command.Item value="apps home dashboard" onSelect={() => navigate('/')} class={itemClass}>
        <LayoutGrid class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.apps')}</span>
      </Command.Item>
      <Command.Item value="routes proxy containers" onSelect={() => navigate('/routes')} class={itemClass}>
        <Route class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.routes')}</span>
      </Command.Item>
      <Command.Item value="servers agents metrics" onSelect={() => navigate('/servers')} class={itemClass}>
        <Server class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.servers')}</span>
      </Command.Item>
      <Command.Item value="config yaml editor" onSelect={() => navigate('/config')} class={itemClass}>
        <FileCode2 class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.config')}</span>
      </Command.Item>
      <Command.Item value="playground rules test" onSelect={() => navigate('/playground')} class={itemClass}>
        <Play class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.playground')}</span>
      </Command.Item>
      <Command.Item value="settings preferences" onSelect={() => navigate('/settings')} class={itemClass}>
        <Settings class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.settings')}</span>
      </Command.Item>
      <Command.Item
        value="webui route settings aliases mtls"
        onSelect={() => navigate('/settings?section=webui-route')}
        class={itemClass}
      >
        <Sliders class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('settings.sections.webuiRoute.title')}</span>
      </Command.Item>
      <Command.Item value="docs documentation wiki" onSelect={() => openExternal(docsUrl(version))} class={itemClass}>
        <BookOpen class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('nav.docs')}</span>
      </Command.Item>
    </Command.GroupItems>
  </Command.Group>

  {#if homepageApps.length > 0}
    <Command.Group>
      <Command.GroupHeading class={headingClass}>
        {i18n.t('commandPalette.groups.apps')}
      </Command.GroupHeading>
      <Command.GroupItems>
        {#each homepageApps as app (app.alias)}
          <Command.Item
            value="app {app.name} {app.alias}"
            onSelect={() => launchApp(app)}
            class={itemClass}
          >
            <ExternalLink class="h-4 w-4 text-muted-foreground" />
            <span class="truncate text-xs font-medium">{app.name}</span>
            {#if app.name !== app.alias}
              <span class="ml-auto truncate font-mono text-[11px] text-muted-foreground">{app.alias}</span>
            {/if}
          </Command.Item>
        {/each}
      </Command.GroupItems>
    </Command.Group>
  {/if}

  {#if routeAliases.length > 0}
    <Command.Group>
      <Command.GroupHeading class={headingClass}>
        {i18n.t('commandPalette.groups.routes')}
      </Command.GroupHeading>
      <Command.GroupItems>
        {#each routeAliases as alias (alias)}
          <Command.Item
            value="route {alias}"
            onSelect={() => navigate(`/routes/${encodeURIComponent(alias)}`)}
            class={itemClass}
          >
            <Route class="h-4 w-4 text-muted-foreground" />
            <span class="truncate font-mono text-xs">{alias}</span>
          </Command.Item>
        {/each}
      </Command.GroupItems>
    </Command.Group>
  {/if}

  {#if agentNames.length > 0}
    <Command.Group>
      <Command.GroupHeading class={headingClass}>
        {i18n.t('commandPalette.groups.servers')}
      </Command.GroupHeading>
      <Command.GroupItems>
        {#each agentNames as agent (agent)}
          <Command.Item
            value="server agent {agent}"
            onSelect={() => navigate(`/servers/${encodeURIComponent(agent)}`)}
            class={itemClass}
          >
            <Server class="h-4 w-4 text-muted-foreground" />
            <span class="truncate font-mono text-xs">{agent}</span>
          </Command.Item>
        {/each}
      </Command.GroupItems>
    </Command.Group>
  {/if}

  <Command.Group>
    <Command.GroupHeading class={headingClass}>
      {i18n.t('commandPalette.groups.config')}
    </Command.GroupHeading>
    <Command.GroupItems>
      {#each configFiles as file (`${file.type}:${file.filename}`)}
        <Command.Item
          value="config file {file.type} {file.filename}"
          onSelect={() =>
            navigate(`/config/${file.type}/${encodeURIComponent(file.filename)}`)}
          class={itemClass}
        >
          <FileCode2 class="h-4 w-4 text-muted-foreground" />
          <span class="truncate font-mono text-xs">{file.filename}</span>
          <span class="ml-auto text-[11px] text-muted-foreground">{file.type}</span>
        </Command.Item>
      {/each}
      {#each configSections as section (section.id)}
        <Command.Item
          value="config section {section.id} {section.title}"
          onSelect={() => navigate(`/config/config/config.yml?section=${section.id}`)}
          class={itemClass}
        >
          <Sliders class="h-4 w-4 text-muted-foreground" />
          <span class="truncate font-mono text-xs">config.yml · {section.title}</span>
        </Command.Item>
      {/each}
    </Command.GroupItems>
  </Command.Group>

  <Command.Group>
    <Command.GroupHeading class={headingClass}>
      {i18n.t('commandPalette.groups.actions')}
    </Command.GroupHeading>
    <Command.GroupItems>
      <Command.Item value="theme light mode" onSelect={() => applyTheme('light')} class={itemClass}>
        <Sun class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('commandPalette.actions.themeLight')}</span>
      </Command.Item>
      <Command.Item value="theme dark mode" onSelect={() => applyTheme('dark')} class={itemClass}>
        <Moon class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('commandPalette.actions.themeDark')}</span>
      </Command.Item>
      <Command.Item value="theme system auto" onSelect={() => applyTheme('system')} class={itemClass}>
        <Monitor class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('commandPalette.actions.themeSystem')}</span>
      </Command.Item>
      <Command.Item value="language english en" onSelect={() => applyLanguage('en')} class={itemClass}>
        <Globe class="h-4 w-4 text-muted-foreground" />
        <span>English</span>
      </Command.Item>
      <Command.Item value="language simplified chinese zh-CN" onSelect={() => applyLanguage('zh-CN')} class={itemClass}>
        <Globe class="h-4 w-4 text-muted-foreground" />
        <span>简体中文</span>
      </Command.Item>
      <Command.Item value="language traditional chinese zh-TW" onSelect={() => applyLanguage('zh-TW')} class={itemClass}>
        <Globe class="h-4 w-4 text-muted-foreground" />
        <span>繁體中文</span>
      </Command.Item>
      <Command.Item
        value="reconnect websockets refresh connection"
        onSelect={() => {
          onReconnect()
          open = false
        }}
        class={itemClass}
      >
        <RefreshCw class="h-4 w-4 text-muted-foreground" />
        <span>{i18n.t('commandPalette.actions.reconnectWs')}</span>
      </Command.Item>
    </Command.GroupItems>
  </Command.Group>
</CommandDialog>

