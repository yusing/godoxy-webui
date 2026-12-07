<script module lang="ts">
  import { defineMeta } from '@storybook/sveltekit'
  import type { HealthInfoWithoutDetail, HomepageItem } from '@/lib/api'
  import { Button, toast } from '@/lib/ui'
  import AppEditDialog from './AppEditDialog.svelte'
  import AppItemCard from './AppItemCard.svelte'
  import EventsList from './EventsList.svelte'
  import IconSearchField from './IconSearchField.svelte'
  import SystemStats from './SystemStats.svelte'

  const { Story } = defineMeta({
    title: 'Home/Apps & Widgets',
    tags: ['autodocs'],
  })
</script>

<script lang="ts">
  const categories = ['Monitoring', 'Media', 'Development', 'Storage']

  const sampleItems: { item: HomepageItem; health: HealthInfoWithoutDetail }[] = [
    {
      item: {
        alias: 'grafana',
        name: 'Grafana',
        category: 'Monitoring',
        description: 'Cluster metrics, alerts, and dashboards',
        icon: '',
        url: 'https://grafana.home.arpa',
        origin_url: 'http://10.0.1.14:3000',
        provider: 'docker',
        container_id: 'c8f1a2b3d4e5',
        show: true,
        favorite: true,
        clicks: 142,
        sort_order: 0,
        all_sort_order: 0,
        fav_sort_order: 0,
        widgets: [{ label: 'Dashboards', value: '24' }],
      },
      health: { status: 'healthy', latency: 2_400_000, uptime: 86400 * 14, sleep_in: 0 },
    },
    {
      item: {
        alias: 'jellyfin',
        name: 'Jellyfin',
        category: 'Media',
        description: 'Self-hosted media server with hardware transcoding',
        icon: '',
        url: 'https://jellyfin.home.arpa',
        origin_url: 'http://10.0.1.20:8096',
        provider: 'docker',
        container_id: 'a9b8c7d6e5f4',
        show: true,
        favorite: false,
        clicks: 68,
        sort_order: 1,
        all_sort_order: 1,
        fav_sort_order: 1,
        widgets: [],
      },
      health: { status: 'napping', latency: 0, uptime: 0, sleep_in: 0 },
    },
    {
      item: {
        alias: 'immich',
        name: 'Immich',
        category: 'Media',
        description: 'Photo & video backup library',
        icon: '',
        url: 'https://immich.home.arpa',
        origin_url: 'http://10.0.1.22:2283',
        provider: 'docker',
        container_id: 'f1e2d3c4b5a6',
        show: true,
        favorite: true,
        clicks: 94,
        sort_order: 2,
        all_sort_order: 2,
        fav_sort_order: 2,
        widgets: [],
      },
      health: { status: 'starting', latency: 18_000_000, uptime: 12, sleep_in: 0 },
    },
    {
      item: {
        alias: 'forgejo',
        name: 'Forgejo',
        category: 'Development',
        description: 'Git forge & CI runner hub',
        icon: '',
        url: 'https://git.home.arpa',
        origin_url: 'http://10.0.1.30:3000',
        provider: 'file',
        show: true,
        favorite: false,
        clicks: 51,
        sort_order: 3,
        all_sort_order: 3,
        fav_sort_order: 3,
        widgets: [],
      },
      health: { status: 'unhealthy', latency: 0, uptime: 0, sleep_in: 0 },
    },
  ]

  let editOpen = $state(false)
  let iconUrl = $state('https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/grafana.svg')
</script>

<Story name="AppItemCard Grid">
  <div class="grid max-w-4xl gap-3 sm:grid-cols-2">
    {#each sampleItems as entry, idx (entry.item.alias)}
      <AppItemCard
        item={entry.item}
        health={entry.health}
        {categories}
        active={idx === 0}
        showCategoryPill={true}
        onEdit={(it) => toast(`Edit ${it.name}`)}
        onMoveToCategory={(it, cat) => toast(`Moved ${it.name} to ${cat}`)}
        onRequestNewCategory={(it) => toast(`New category for ${it.name}`)}
        onToggleVisible={(it) => toast(`Toggled visibility for ${it.name}`)}
        onToggleFavorite={(it) => toast(`Toggled favorite for ${it.name}`)}
      />
    {/each}
  </div>
</Story>

<Story name="IconSearchField">
  <div class="max-w-md space-y-2">
    <label class="text-xs font-medium text-muted-foreground" for="story-icon-search">
      Application Icon URL or Catalog Keyword
    </label>
    <IconSearchField id="story-icon-search" bind:value={iconUrl} />
    <p class="font-mono text-[11px] text-muted-foreground">Value: {iconUrl}</p>
  </div>
</Story>

<Story name="AppEditDialog">
  <div>
    <Button variant="outline" onclick={() => (editOpen = true)}>Open App Edit Dialog</Button>
    <AppEditDialog bind:open={editOpen} item={sampleItems[0]!.item} {categories} />
  </div>
</Story>

<Story name="SystemStats">
  <div class="max-w-5xl space-y-2">
    <SystemStats />
    <p class="text-[11px] text-muted-foreground">
      Live stats stream over WebSocket; renders structured skeleton placeholders offline.
    </p>
  </div>
</Story>

<Story name="EventsList">
  <div class="max-w-sm">
    <EventsList />
  </div>
</Story>
