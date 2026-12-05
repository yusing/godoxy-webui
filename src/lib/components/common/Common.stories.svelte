<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import AppIcon from './AppIcon.svelte'
  import CategoryIcon from './CategoryIcon.svelte'
  import HealthBadge from './HealthBadge.svelte'

  const { Story } = defineMeta({
    title: 'Common/Icons & Health',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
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

<Story name="HealthBadge States">
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <HealthBadge status="healthy" />
      <HealthBadge status="unhealthy" />
      <HealthBadge status="napping" />
      <HealthBadge status="starting" />
      <HealthBadge status="unknown" />
    </div>
    <div class="flex flex-wrap items-center gap-3">
      <HealthBadge status="healthy" size="md" />
      <HealthBadge status="unhealthy" size="md" />
      <HealthBadge status="napping" size="md" />
      <HealthBadge status="starting" size="md" />
    </div>
    <div class="flex items-center gap-3">
      <span class="text-xs text-muted-foreground">Dot only:</span>
      <HealthBadge status="healthy" showLabel={false} />
      <HealthBadge status="unhealthy" showLabel={false} />
      <HealthBadge status="napping" showLabel={false} />
      <HealthBadge status="starting" showLabel={false} />
      <HealthBadge status="unknown" showLabel={false} />
    </div>
  </div>
</Story>

<Story name="AppIcon Fallbacks & Sizes">
  <div class="flex flex-wrap items-end gap-4">
    <div class="flex flex-col items-center gap-1.5">
      <AppIcon name="Grafana" size={24} />
      <span class="font-mono text-[11px] text-muted-foreground">24px</span>
    </div>
    <div class="flex flex-col items-center gap-1.5">
      <AppIcon name="Immich" size={32} />
      <span class="font-mono text-[11px] text-muted-foreground">32px</span>
    </div>
    <div class="flex flex-col items-center gap-1.5">
      <AppIcon name="Jellyfin" size={44} />
      <span class="font-mono text-[11px] text-muted-foreground">44px</span>
    </div>
    <div class="flex flex-col items-center gap-1.5">
      <AppIcon alias="unresolvable-demo" name="Fallback" size={36} themeAware />
      <span class="font-mono text-[11px] text-muted-foreground">fallback</span>
    </div>
  </div>
</Story>

<Story name="CategoryIcon Gallery">
  <div class="grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
    {#each categories as cat (cat)}
      <div class="flex items-center gap-2 rounded-md border bg-card px-2.5 py-2 text-xs">
        <CategoryIcon category={cat} class="h-4 w-4 shrink-0 text-muted-foreground" />
        <span class="truncate font-mono">{cat}</span>
      </div>
    {/each}
  </div>
</Story>
