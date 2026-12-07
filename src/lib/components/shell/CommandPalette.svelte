<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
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
  import { api } from '@/lib/api-client'
  import { CONFIG_SECTIONS } from '@/lib/components/config/config-helpers'
  import { languageController } from '@/lib/language.svelte'
  import type { UILanguage, UITheme } from '@/lib/persisted.svelte'
  import { themeController } from '@/lib/theme.svelte'
  import { Command } from 'bits-ui'
  import CommandDialog from '@/lib/ui/CommandDialog.svelte'
  import { wsManager } from '@/lib/ws-manager.svelte'

  interface Props {
    open?: boolean
  }

  let { open = $bindable(false) }: Props = $props()

  let query = $state('')
  let homepageApps = $state<{ alias: string; name: string; url: string }[]>([])
  let routeAliases = $state<string[]>([])
  let agentNames = $state<string[]>([])
  let configFiles = $state<{ type: 'config' | 'provider' | 'middleware'; filename: string }[]>([])
  let isLoadingEntries = false
  const docsUrl = import.meta.env.VITE_DOCS_URL || 'https://docs.godoxy.dev'

  const configSections = $derived(
    CONFIG_SECTIONS.map((s) => ({
      id: s.id,
      title: i18n.t(`${s.i18nKey}.title`),
    }))
  )

  async function loadDynamicEntries() {
    if (isLoadingEntries) return
    isLoadingEntries = true
    try {
      const [appsRes, routesRes, agentsRes, filesRes] = await Promise.allSettled([
        api.homepage.items(),
        api.route.list(),
        api.agent.list(),
        api.file.list(),
      ])

      if (appsRes.status === 'fulfilled' && Array.isArray(appsRes.value.data)) {
        const seen = new SvelteMap<string, { alias: string; name: string; url: string }>()
        for (const cat of appsRes.value.data) {
          for (const item of cat.items ?? []) {
            if (item.show && item.url && !seen.has(item.alias)) {
              seen.set(item.alias, {
                alias: item.alias,
                name: item.name || item.alias,
                url: item.url,
              })
            }
          }
        }
        homepageApps = [...seen.values()].toSorted((a, b) => a.name.localeCompare(b.name))
      }

      if (routesRes.status === 'fulfilled' && Array.isArray(routesRes.value.data)) {
        routeAliases = routesRes.value.data
          .map((r) => r.alias)
          .filter((a): a is string => typeof a === 'string' && a.length > 0)
          .toSorted()
      }

      if (agentsRes.status === 'fulfilled' && Array.isArray(agentsRes.value.data)) {
        agentNames = agentsRes.value.data
          .map((a) => a.name)
          .filter((n): n is string => typeof n === 'string' && n.length > 0)
          .toSorted()
      }

      if (filesRes.status === 'fulfilled' && filesRes.value.data) {
        const data = filesRes.value.data
        const next: { type: 'config' | 'provider' | 'middleware'; filename: string }[] = []
        for (const filename of data.config ?? []) {
          next.push({ type: 'config', filename })
        }
        for (const filename of data.provider ?? []) {
          next.push({ type: 'provider', filename })
        }
        for (const filename of data.middleware ?? []) {
          next.push({ type: 'middleware', filename })
        }
        configFiles = next
      }
    } finally {
      isLoadingEntries = false
    }
  }

  $effect(() => {
    if (open) {
      void loadDynamicEntries()
    } else {
      query = ''
    }
  })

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

  function launchApp(app: { alias: string; url: string }) {
    open = false
    void api.homepage.itemClick({ which: app.alias }).catch(() => {})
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
      <Command.Item value="docs documentation wiki" onSelect={() => openExternal(docsUrl)} class={itemClass}>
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
          wsManager.reconnectAll()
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

