<script module lang="ts">
  import { defineMeta, type ArgTypes } from '@storybook/sveltekit'
  import AppIcon from './AppIcon.svelte'
  import CategoryIcon from './CategoryIcon.svelte'
  import HealthBadge from './HealthBadge.svelte'
  import SearchEngineIcon from './SearchEngineIcon.svelte'

  const { Story } = defineMeta({
    title: 'Common/Icons & Health',
    tags: ['autodocs'],
  })

  const healthArgTypes: ArgTypes = {
    status: {
      control: 'select',
      options: ['healthy', 'unhealthy', 'error', 'napping', 'starting', 'unknown'],
    },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
    compact: { control: 'boolean' },
    showLabel: { control: 'boolean' },
  }

  const appIconArgTypes: ArgTypes = {
    url: { control: 'text' },
    alias: { control: 'text' },
    name: { control: 'text' },
    size: { control: { type: 'range', min: 14, max: 64, step: 2 } },
    themeAware: { control: 'boolean' },
  }

  // Icon references in the forms GoDoxy stores them: catalog refs from the
  // icon search, an absolute URL, and route aliases resolved by the favicon
  // endpoint from the upstream app.
  const iconSources = [
    { label: 'Catalog (selfhst)', name: 'Grafana', url: '@selfhst/grafana.svg' },
    { label: 'Catalog (walkxcode)', name: 'Jellyfin', url: '@walkxcode/jellyfin.svg' },
    { label: 'Catalog light variant', name: 'Immich', url: '@selfhst/immich-light.svg' },
    {
      label: 'Absolute URL',
      name: 'Home Assistant',
      url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/home-assistant.svg',
    },
    { label: 'Route alias', name: 'Nextcloud', alias: 'nextcloud' },
    { label: 'No icon source', name: 'Legacy API' },
  ]

  const categories = [
    'favorites',
    'all',
    'hidden',
    'system',
    'development',
    'monitoring',
    'security',
    'media',
    'music',
    'video',
    'streaming',
    'docker',
    'container-management',
    'networking',
    'storage',
    'hardware',
    'cloud',
    'tools',
    'home',
    'documents',
    'rss',
    'load-balanced',
    'artificial-intelligence',
    'torrenting',
    'browsers',
    'web',
  ]
</script>

<!-- HealthBadge -->

<Story
  name="Health Badge"
  args={{ status: 'healthy', size: 'sm', compact: false, showLabel: true }}
  argTypes={healthArgTypes}
>
  {#snippet template(args)}
    <HealthBadge
      status={args.status}
      size={args.size}
      compact={args.compact}
      showLabel={args.showLabel}
    />
  {/snippet}
</Story>

<Story name="Health Badge / All States" asChild>
  <div class="space-y-4">
    {#each [{ compact: false, size: 'sm' as const }, { compact: false, size: 'md' as const }, { compact: true, size: 'sm' as const }] as variant (`${variant.compact}-${variant.size}`)}
      <div class="flex flex-wrap items-center gap-4">
        {#each ['healthy', 'unhealthy', 'napping', 'starting', 'unknown'] as status (status)}
          <HealthBadge {status} size={variant.size} compact={variant.compact} />
        {/each}
      </div>
    {/each}
    <div class="flex items-center gap-3">
      {#each ['healthy', 'unhealthy', 'napping', 'starting', 'unknown'] as status (status)}
        <HealthBadge {status} showLabel={false} />
      {/each}
    </div>
  </div>
</Story>

<!-- AppIcon -->

<Story
  name="App Icon"
  args={{ url: '@selfhst/grafana.svg', alias: '', name: 'Grafana', size: 36, themeAware: false }}
  argTypes={appIconArgTypes}
>
  {#snippet template(args)}
    <AppIcon
      url={args.url || undefined}
      alias={args.alias || undefined}
      name={args.name}
      size={args.size}
      themeAware={args.themeAware}
    />
  {/snippet}
</Story>

<Story name="App Icon / Icon Sources" asChild>
  <div class="grid max-w-3xl gap-2 sm:grid-cols-2">
    {#each iconSources as source (source.label)}
      <div class="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
        <AppIcon url={source.url} alias={source.alias} name={source.name} size={36} />
        <div class="min-w-0">
          <div class="truncate text-sm font-semibold">{source.name}</div>
          <div class="truncate font-mono text-xs text-muted-foreground">
            {source.url ?? (source.alias ? `alias: ${source.alias}` : source.label)}
          </div>
        </div>
      </div>
    {/each}
  </div>
</Story>

<Story name="App Icon / Sizes In Use" asChild>
  <div class="flex flex-wrap items-end gap-6">
    {#each [{ size: 14, use: 'Variant chip' }, { size: 22, use: 'Icon search row' }, { size: 36, use: 'App card, edit dialog' }, { size: 48, use: 'Large' }] as entry (entry.size)}
      <div class="flex flex-col items-center gap-1.5">
        <AppIcon url="@selfhst/grafana.svg" name="Grafana" size={entry.size} />
        <span class="text-xs text-muted-foreground">{entry.size}px · {entry.use}</span>
      </div>
    {/each}
  </div>
</Story>

<!-- SearchEngineIcon -->

<Story
  name="Search Engine Icon"
  args={{ engine: 'duckduckgo', class: 'h-8 w-8' }}
  argTypes={{
    engine: { control: 'inline-radio', options: ['duckduckgo', 'google'] },
    class: { control: 'text' },
  }}
>
  {#snippet template(args)}
    <SearchEngineIcon engine={args.engine} class={args.class} />
  {/snippet}
</Story>

<Story name="Search Engine Icon / Engine Picker" asChild>
  <div class="w-48 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
    {#each [{ engine: 'duckduckgo' as const, label: 'DuckDuckGo', selected: true }, { engine: 'google' as const, label: 'Google', selected: false }] as option (option.engine)}
      <div class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-xs">
        <span class="inline-flex items-center gap-2">
          <SearchEngineIcon engine={option.engine} class="h-3.5 w-3.5 shrink-0" />
          <span>{option.label}</span>
        </span>
        {#if option.selected}
          <span class="h-1.5 w-1.5 rounded-full bg-primary"></span>
        {/if}
      </div>
    {/each}
  </div>
</Story>

<!-- CategoryIcon -->

<Story name="Category Icon Gallery" asChild>
  <div class="grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
    {#each categories as cat (cat)}
      <div class="flex items-center gap-2 rounded-md border bg-card px-2.5 py-2 text-xs">
        <CategoryIcon category={cat} class="h-4 w-4 shrink-0 text-muted-foreground" />
        <span class="truncate font-mono">{cat}</span>
      </div>
    {/each}
  </div>
</Story>
