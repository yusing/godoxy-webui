<script module lang="ts">
  import { defineMeta, type ArgTypes } from '@storybook/sveltekit'
  import { expect, screen, userEvent } from 'storybook/test'
  import type {
    HealthMap,
    HomepageCategory,
    HomepageItem,
    IconMetaSearch,
    SystemInfo,
  } from '@/lib/api'
  import { toast } from '@/lib/ui'
  import AppEditDialog from './AppEditDialog.svelte'
  import AppItemCard from './AppItemCard.svelte'
  import AppsGridView from './AppsGridView.svelte'
  import EventsListView from './EventsListView.svelte'
  import type { HomeEvent } from './events'
  import IconSearchFieldView from './IconSearchFieldView.svelte'
  import SystemStatsView from './SystemStatsView.svelte'

  const { Story } = defineMeta({
    title: 'Home/Apps & Widgets',
    tags: ['autodocs'],
  })

  // Overlay stories render in their own iframe on the docs page so dialogs and
  // fixed sheets do not cover each other.
  const isolatedDocs = { docs: { story: { inline: false, iframeHeight: 560 } } }

  const GiB = 1024 ** 3

  // ---- System stats fixtures (shape of /metrics/system_info and /stats) ----

  const liveSystemInfo: SystemInfo = {
    timestamp: 1_796_630_018,
    cpu_average: 9.03,
    memory: {
      total: 31.3 * GiB,
      used: 12.7 * GiB,
      available: 18.6 * GiB,
      used_percent: 40.59,
    },
    disks: {
      overlay: {
        path: '/',
        fstype: 'ext4',
        total: 899 * GiB,
        used: 705.8 * GiB,
        free: 193.2 * GiB,
        used_percent: 78.48,
        inodesUsedPercent: 12.4,
      },
      sdb1: {
        path: '/mnt/media',
        fstype: 'xfs',
        total: 7450 * GiB,
        used: 5121 * GiB,
        free: 2329 * GiB,
        used_percent: 68.74,
        inodesUsedPercent: 3.1,
      },
    },
    disks_io: {},
    network: {
      bytes_sent: 246_091_641_973,
      bytes_recv: 281_673_421_795,
      upload_speed: 1_248_000,
      download_speed: 6_912_000,
    },
    sensors: [],
  }

  const highLoadSystemInfo: SystemInfo = {
    ...liveSystemInfo,
    cpu_average: 94.37,
    memory: {
      total: 31.3 * GiB,
      used: 28.6 * GiB,
      available: 2.7 * GiB,
      used_percent: 91.42,
    },
    disks: {
      overlay: { ...liveSystemInfo.disks.overlay!, used: 873 * GiB, free: 26 * GiB, used_percent: 97.1 },
    },
    network: { ...liveSystemInfo.network, upload_speed: 48_200_000, download_speed: 112_500_000 },
  }

  // ---- Homepage fixtures (shape of /homepage/items and /health) ----

  type AppFixture = Pick<HomepageItem, 'alias' | 'name' | 'category'> & Partial<HomepageItem>

  function app(fixture: AppFixture, idx: number): HomepageItem {
    return {
      description: '',
      icon: '',
      url: `https://${fixture.alias}.home.arpa`,
      origin_url: '',
      provider: 'docker',
      show: true,
      favorite: false,
      clicks: 0,
      sort_order: idx,
      all_sort_order: idx,
      fav_sort_order: idx,
      widgets: [],
      ...fixture,
    }
  }

  const appItems: HomepageItem[] = [
    {
      alias: 'adguard',
      name: 'AdGuard Home',
      category: 'Networking',
      description: 'Network-wide DNS filtering',
      icon: '@selfhst/adguard-home.svg',
      origin_url: 'http://10.0.1.53:3000',
      container_id: '3f9c1e2a7b64',
      clicks: 37,
      widgets: [
        { label: 'Queries', value: '48.2k' },
        { label: 'Blocked', value: '12.6%' },
      ],
    },
    {
      alias: 'code-server',
      name: 'Code Server',
      category: 'Development',
      description: 'VS Code in the browser',
      icon: '@selfhst/code-server.svg',
      origin_url: 'http://10.0.1.31:8443',
      container_id: '8a1d2c3b4e5f',
      clicks: 112,
    },
    {
      alias: 'forgejo',
      name: 'Forgejo',
      category: 'Development',
      description: 'Git forge & CI runner hub',
      icon: '@selfhst/forgejo.svg',
      origin_url: 'http://10.0.1.30:3000',
      provider: 'routes.yml',
      clicks: 51,
    },
    {
      alias: 'grafana',
      name: 'Grafana',
      category: 'Monitoring',
      description: 'Cluster metrics, alerts, and dashboards',
      icon: '@selfhst/grafana.svg',
      origin_url: 'http://10.0.1.14:3000',
      container_id: 'c8f1a2b3d4e5',
      favorite: true,
      clicks: 142,
      widgets: [
        { label: 'Dashboards', value: '24' },
        { label: 'Alerts', value: '2 firing' },
      ],
    },
    {
      alias: 'home-assistant',
      name: 'Home Assistant',
      category: 'Home',
      description: 'Lights, climate, and presence automations',
      icon: '@selfhst/home-assistant.svg',
      origin_url: 'http://10.0.1.40:8123',
      provider: 'proxmox',
      proxmox: { node: 'pve', vmid: 105 },
      favorite: true,
      clicks: 205,
    },
    {
      alias: 'immich',
      name: 'Immich',
      category: 'Media',
      description: 'Photo & video backup library',
      icon: '@selfhst/immich.svg',
      origin_url: 'http://10.0.1.22:2283',
      container_id: 'f1e2d3c4b5a6',
      favorite: true,
      clicks: 94,
    },
    {
      alias: 'jellyfin',
      name: 'Jellyfin',
      category: 'Media',
      description: 'Media server with hardware transcoding',
      icon: '@selfhst/jellyfin.svg',
      origin_url: 'http://10.0.1.20:8096',
      container_id: 'a9b8c7d6e5f4',
      clicks: 68,
    },
    {
      alias: 'navidrome',
      name: 'Navidrome',
      category: 'Media',
      description: 'Music streaming for the FLAC library',
      icon: '@selfhst/navidrome.svg',
      origin_url: 'http://10.0.1.21:4533',
      container_id: 'b2c3d4e5f6a7',
      clicks: 23,
    },
    {
      alias: 'nextcloud',
      name: 'Nextcloud',
      category: 'Storage',
      description: 'Files, calendar, and contacts',
      icon: '@selfhst/nextcloud.svg',
      origin_url: 'http://10.0.1.25:80',
      container_id: 'd4e5f6a7b8c9',
      favorite: true,
      clicks: 88,
      widgets: [{ label: 'Users', value: '6' }],
    },
    {
      alias: 'uptime-kuma',
      name: 'Uptime Kuma',
      category: 'Monitoring',
      description: 'Status checks for external services',
      icon: '@selfhst/uptime-kuma.svg',
      origin_url: 'http://10.0.1.15:3001',
      container_id: 'e5f6a7b8c9d0',
      clicks: 19,
    },
    {
      alias: 'portainer',
      name: 'Portainer',
      category: 'Others',
      description: 'Legacy container UI',
      icon: '@selfhst/portainer.svg',
      origin_url: 'http://10.0.1.10:9000',
      container_id: '0a1b2c3d4e5f',
      show: false,
      clicks: 4,
    },
  ].map((fixture, idx) => app(fixture, idx))

  function buildCategories(items: HomepageItem[]): HomepageCategory[] {
    const userNames = [...new Set(items.map((item) => item.category))].toSorted()
    return [
      { name: 'Favorites', items: items.filter((item) => item.show && item.favorite) },
      { name: 'All', items },
      ...userNames.map((name) => ({ name, items: items.filter((item) => item.category === name) })),
      { name: 'Hidden', items: items.filter((item) => !item.show) },
    ]
  }

  const appCategories = buildCategories(appItems)
  const emptyCategories = buildCategories([])

  const ms = 1_000_000 // health latency and sleep_in are Go durations (ns)

  const appHealth: HealthMap = {
    adguard: { status: 'healthy', latency: 1.8 * ms, uptime: 86400 * 21, sleep_in: 0 },
    'code-server': { status: 'healthy', latency: 4.1 * ms, uptime: 5400, sleep_in: 25 * 60_000 * ms },
    forgejo: { status: 'unhealthy', latency: 0, uptime: 0, sleep_in: 0 },
    grafana: { status: 'healthy', latency: 2.4 * ms, uptime: 86400 * 14, sleep_in: 0 },
    'home-assistant': { status: 'healthy', latency: 7.9 * ms, uptime: 86400 * 3, sleep_in: 0 },
    immich: { status: 'starting', latency: 18 * ms, uptime: 12, sleep_in: 0 },
    jellyfin: { status: 'napping', latency: 0, uptime: 0, sleep_in: 0 },
    navidrome: { status: 'healthy', latency: 3.2 * ms, uptime: 86400 * 9, sleep_in: 0 },
    nextcloud: { status: 'healthy', latency: 46 * ms, uptime: 86400 * 30, sleep_in: 0 },
    'uptime-kuma': { status: 'unknown', latency: 0, uptime: 0, sleep_in: 0 },
    portainer: { status: 'healthy', latency: 5.5 * ms, uptime: 86400 * 2, sleep_in: 0 },
  }

  const homeUiDefaults = { showKeyboardHints: true, iconThemeAware: false, segmentedByCategories: false }

  const appsGridArgTypes: ArgTypes = {
    activeCategory: {
      control: 'select',
      options: ['all', 'favorites', 'hidden', 'Development', 'Home', 'Media', 'Monitoring', 'Networking', 'Storage'],
    },
    sortMethod: { control: 'inline-radio', options: ['alphabetical', 'clicks', 'custom'] },
    searchEngine: { control: 'inline-radio', options: ['duckduckgo', 'google'] },
  }

  const appsGridBaseArgs = {
    categories: appCategories,
    healthMap: appHealth,
    loaded: true,
    offline: false,
    activeCategory: 'all',
    query: '',
    sortMethod: 'alphabetical',
    homeUi: homeUiDefaults,
    searchEngine: 'duckduckgo',
  }
</script>

<script lang="ts">
  const now = Date.now()
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

  const sampleEvents: HomeEvent[] = [
    {
      uuid: 'ev-forgejo-down',
      level: 'warn',
      timestamp: minutesAgo(1),
      category: 'health',
      action: 'service_down',
      data: {
        name: 'forgejo',
        status: 'unhealthy',
        detail: 'dial tcp4 10.0.1.30:3000: connect: connection refused',
        url: 'http://10.0.1.30:3000',
      },
    },
    {
      uuid: 'ev-crowdsec-block',
      level: 'warn',
      timestamp: minutesAgo(3),
      category: 'http_event',
      action: 'blocked',
      data: {
        remote_ip: '203.0.113.42',
        request_url: '/wp-login.php',
        source: 'crowdsec',
        reason: 'ban: http-probing',
      },
    },
    {
      uuid: 'ev-jellyfin-sleep',
      level: 'info',
      timestamp: minutesAgo(12),
      category: 'idle_event',
      action: 'sleep',
      data: { route: 'jellyfin', container: 'jellyfin', status: 'stopped' },
    },
    {
      uuid: 'ev-grafana-up',
      level: 'info',
      timestamp: minutesAgo(25),
      category: 'health',
      action: 'service_up',
      data: { name: 'grafana', status: 'healthy', latency: 2.4, detail: 'OK' },
    },
    {
      uuid: 'ev-acl-block',
      level: 'info',
      timestamp: minutesAgo(40),
      category: 'acl_event',
      action: 'blocked',
      data: { ip: '198.51.100.7', reason: 'country not in allow list' },
    },
    {
      uuid: 'ev-immich-wake',
      level: 'info',
      timestamp: minutesAgo(62),
      category: 'idle_event',
      action: 'starting',
      data: { route: 'immich', container: 'immich-server' },
    },
    {
      uuid: 'ev-navidrome-added',
      level: 'info',
      timestamp: minutesAgo(130),
      category: 'pool.http_routes',
      action: 'added',
      data: { alias: 'navidrome', purl: 'http://10.0.1.21:4533' },
    },
    {
      uuid: 'ev-portainer-removed',
      level: 'info',
      timestamp: minutesAgo(300),
      category: 'pool.http_routes',
      action: 'removed',
      data: { name: 'portainer', display: 'Portainer' },
    },
    {
      uuid: 'ev-config-lifecycle',
      level: 'info',
      timestamp: minutesAgo(360),
      category: 'config',
      action: 'lifecycle',
      data: { committed: true, health: 'healthy', active_routes: 11 },
    },
  ]

  const iconResults: IconMetaSearch[] = [
    { Source: '@selfhst', Ref: 'grafana', SVG: true, WebP: true, PNG: true, Light: false, Dark: false },
    { Source: '@selfhst', Ref: 'grafana-loki', SVG: true, WebP: true, PNG: true, Light: false, Dark: false },
    { Source: '@walkxcode', Ref: 'grafana', SVG: true, WebP: false, PNG: true, Light: true, Dark: true },
  ]

  const findApp = (alias: string) => appItems.find((item) => item.alias === alias)!
  const userCategories = [...new Set(appItems.map((item) => item.category))].toSorted()

  const cardHandlers = {
    onEdit: (it: HomepageItem) => toast(`Edit ${it.name}`),
    onMoveToCategory: (it: HomepageItem, cat: string) => toast(`Move ${it.name} to ${cat}`),
    onRequestNewCategory: (it: HomepageItem) => toast(`New category for ${it.name}`),
    onToggleVisible: (it: HomepageItem) => toast(`Toggle visibility of ${it.name}`),
    onToggleFavorite: (it: HomepageItem) => toast(`Toggle favorite on ${it.name}`),
  }
</script>

<!-- SystemStats: /metrics/system_info + /stats -->

<Story name="System Stats / Loading" args={{ systemInfo: null, uptime: null, secondDrive: '' }}>
  {#snippet template(args)}
    <div class="max-w-6xl">
      <SystemStatsView systemInfo={args.systemInfo} uptime={args.uptime} secondDrive={args.secondDrive} />
    </div>
  {/snippet}
</Story>

<Story
  name="System Stats / Live"
  args={{ systemInfo: liveSystemInfo, uptime: 86400 * 6 + 3600 * 4 + 1260, secondDrive: '' }}
>
  {#snippet template(args)}
    <div class="max-w-6xl">
      <SystemStatsView systemInfo={args.systemInfo} uptime={args.uptime} secondDrive={args.secondDrive} />
    </div>
  {/snippet}
</Story>

<Story
  name="System Stats / High Load"
  args={{ systemInfo: highLoadSystemInfo, uptime: 1260, secondDrive: '' }}
>
  {#snippet template(args)}
    <div class="max-w-6xl">
      <SystemStatsView systemInfo={args.systemInfo} uptime={args.uptime} secondDrive={args.secondDrive} />
    </div>
  {/snippet}
</Story>

<Story
  name="System Stats / Second Drive"
  args={{ systemInfo: liveSystemInfo, uptime: 86400 * 41, secondDrive: '/mnt/media' }}
  argTypes={{ secondDrive: { control: 'inline-radio', options: ['', '/mnt/media'] } }}
>
  {#snippet template(args)}
    <div class="max-w-6xl">
      <SystemStatsView systemInfo={args.systemInfo} uptime={args.uptime} secondDrive={args.secondDrive} />
    </div>
  {/snippet}
</Story>

<!-- EventsList: /events -->

<Story name="Events / Connecting" args={{ events: [], connected: false, offline: false, wide: true }}>
  {#snippet template(args)}
    <div class="h-[420px] max-w-sm">
      <EventsListView events={args.events} connected={args.connected} offline={args.offline} wide={args.wide} />
    </div>
  {/snippet}
</Story>

<Story name="Events / Offline" args={{ events: [], connected: false, offline: true, wide: true }}>
  {#snippet template(args)}
    <div class="h-[420px] max-w-sm">
      <EventsListView events={args.events} connected={args.connected} offline={args.offline} wide={args.wide} />
    </div>
  {/snippet}
</Story>

<Story name="Events / Empty" args={{ events: [], connected: true, offline: false, wide: true }}>
  {#snippet template(args)}
    <div class="h-[420px] max-w-sm">
      <EventsListView events={args.events} connected={args.connected} offline={args.offline} wide={args.wide} />
    </div>
  {/snippet}
</Story>

<Story
  name="Events / Recent Activity"
  args={{ events: sampleEvents, connected: true, offline: false, wide: true }}
>
  {#snippet template(args)}
    <div class="h-[640px] max-w-sm">
      <EventsListView events={args.events} connected={args.connected} offline={args.offline} wide={args.wide} />
    </div>
  {/snippet}
</Story>

<Story
  name="Events / Mobile Sheet Collapsed"
  parameters={{ layout: 'fullscreen', ...isolatedDocs }}
  args={{ events: sampleEvents, connected: true, offline: false, wide: false, mobileExpanded: false }}
>
  {#snippet template(args)}
    <EventsListView
      events={args.events}
      connected={args.connected}
      offline={args.offline}
      wide={args.wide}
      mobileExpanded={args.mobileExpanded}
    />
  {/snippet}
</Story>

<Story
  name="Events / Mobile Sheet Expanded"
  parameters={{ layout: 'fullscreen', ...isolatedDocs }}
  args={{ events: sampleEvents, connected: true, offline: false, wide: false, mobileExpanded: true }}
>
  {#snippet template(args)}
    <EventsListView
      events={args.events}
      connected={args.connected}
      offline={args.offline}
      wide={args.wide}
      mobileExpanded={args.mobileExpanded}
    />
  {/snippet}
</Story>

<!-- AppsGrid: /homepage/items + /health -->

<Story
  name="Apps Grid / Loading"
  args={{ ...appsGridBaseArgs, categories: [], healthMap: {}, loaded: false }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[560px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Offline"
  args={{ ...appsGridBaseArgs, categories: [], healthMap: {}, loaded: false, offline: true }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[360px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / No Apps"
  args={{ ...appsGridBaseArgs, categories: emptyCategories, healthMap: {} }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[360px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story name="Apps Grid / All Apps" args={appsGridBaseArgs} argTypes={appsGridArgTypes}>
  {#snippet template(args)}
    <div class="flex h-[720px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Segmented By Category"
  args={{ ...appsGridBaseArgs, homeUi: { ...homeUiDefaults, segmentedByCategories: true } }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[900px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Favorites Tab"
  args={{ ...appsGridBaseArgs, activeCategory: 'favorites' }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[480px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Category Tab"
  args={{ ...appsGridBaseArgs, activeCategory: 'Media' }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[480px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Hidden Tab"
  args={{ ...appsGridBaseArgs, activeCategory: 'hidden' }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[360px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Search Matches"
  args={{ ...appsGridBaseArgs, query: 'graf' }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[360px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / No Search Matches"
  args={{ ...appsGridBaseArgs, query: 'paperless' }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[360px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Apps Grid / Custom Sort"
  args={{ ...appsGridBaseArgs, sortMethod: 'custom', homeUi: { ...homeUiDefaults, showKeyboardHints: false } }}
  argTypes={appsGridArgTypes}
>
  {#snippet template(args)}
    <div class="flex h-[720px] max-w-5xl flex-col">
      <AppsGridView {...args} />
    </div>
  {/snippet}
</Story>

<!-- AppItemCard: one card per health and content state -->

<Story name="App Card / Health States" asChild>
  <div class="grid max-w-4xl gap-3 sm:grid-cols-2">
    {#each ['grafana', 'immich', 'jellyfin', 'forgejo', 'uptime-kuma', 'code-server'] as alias (alias)}
      <AppItemCard
        item={findApp(alias)}
        health={appHealth[alias]}
        categories={userCategories}
        showCategoryPill
        {...cardHandlers}
      />
    {/each}
  </div>
</Story>

<Story name="App Card / Keyboard Active" asChild>
  <div class="grid max-w-md gap-3">
    <AppItemCard
      item={findApp('adguard')}
      health={appHealth.adguard}
      categories={userCategories}
      active
      showCategoryPill
      {...cardHandlers}
    />
  </div>
</Story>

<Story name="App Card / Hidden App" asChild>
  <div class="grid max-w-md gap-3">
    <AppItemCard
      item={findApp('portainer')}
      health={appHealth.portainer}
      categories={userCategories}
      showCategoryPill
      {...cardHandlers}
    />
  </div>
</Story>

<Story name="App Card / Drag Reorder" asChild>
  <div class="grid max-w-4xl gap-3 sm:grid-cols-3">
    <AppItemCard
      item={findApp('grafana')}
      health={appHealth.grafana}
      categories={userCategories}
      canReorder
      isFirst
      isDragging
      {...cardHandlers}
    />
    <AppItemCard
      item={findApp('immich')}
      health={appHealth.immich}
      categories={userCategories}
      canReorder
      isDropTarget
      {...cardHandlers}
    />
    <AppItemCard
      item={findApp('nextcloud')}
      health={appHealth.nextcloud}
      categories={userCategories}
      canReorder
      isLast
      {...cardHandlers}
    />
  </div>
</Story>

<!-- IconSearchField: /icons catalog search -->

<Story
  name="Icon Search / Empty"
  args={{ value: '', defaultKeyword: 'Grafana', showResults: false, results: [] }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Icon Search / Catalog Results"
  args={{
    value: '@selfhst/grafana.svg',
    defaultKeyword: 'Grafana',
    showResults: true,
    hasSearched: true,
    results: iconResults,
  }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Icon Search / Searching"
  args={{ value: '', defaultKeyword: 'Grafana', showResults: true, searching: true, results: [] }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Icon Search / No Matches"
  args={{ value: '', defaultKeyword: 'Paperless NGX', showResults: true, hasSearched: true, results: [] }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Icon Search / Search Failed"
  args={{ value: '', defaultKeyword: 'Grafana', showResults: true, searchError: true, hasSearched: true, results: [] }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<Story
  name="Icon Search / Invalid URL"
  args={{ value: '@selfhst/grafana', defaultKeyword: 'Grafana', showResults: false, results: [] }}
>
  {#snippet template(args)}
    <div class="max-w-md">
      <IconSearchFieldView {...args} />
    </div>
  {/snippet}
</Story>

<!-- AppEditDialog -->

<Story
  name="Edit Dialog / Custom Icon"
  parameters={isolatedDocs}
  args={{ open: true, item: findApp('grafana'), categories: userCategories, themeAware: false }}
>
  {#snippet template(args)}
    <AppEditDialog open={args.open} item={args.item} categories={args.categories} themeAware={args.themeAware} />
  {/snippet}
</Story>

<Story
  name="Edit Dialog / Default Icon"
  parameters={isolatedDocs}
  args={{
    open: true,
    item: { ...findApp('forgejo'), icon: '', description: '' },
    categories: userCategories,
    themeAware: false,
  }}
>
  {#snippet template(args)}
    <AppEditDialog open={args.open} item={args.item} categories={args.categories} themeAware={args.themeAware} />
  {/snippet}
</Story>

<Story
  name="Edit Dialog / Invalid Icon"
  parameters={isolatedDocs}
  args={{
    open: true,
    item: { ...findApp('jellyfin'), icon: '@selfhst/jellyfin' },
    categories: userCategories,
    themeAware: false,
  }}
>
  {#snippet template(args)}
    <AppEditDialog open={args.open} item={args.item} categories={args.categories} themeAware={args.themeAware} />
  {/snippet}
</Story>

<Story
  name="Edit Dialog / Category Dropdown"
  parameters={isolatedDocs}
  args={{ open: true, item: findApp('grafana'), categories: userCategories, themeAware: false }}
  play={async () => {
    const categoryInput = await screen.findByLabelText('Category')
    await expect(categoryInput).toHaveValue('Monitoring')
    await userEvent.click(categoryInput)
    const mediaOption = await screen.findByRole('option', { name: 'Media' })
    await expect(mediaOption).toBeVisible()
    await expect(await screen.findByRole('option', { name: 'Monitoring' })).toBeVisible()
    await userEvent.click(mediaOption)
    await expect(categoryInput).toHaveValue('Media')
  }}
>
  {#snippet template(args)}
    <AppEditDialog open={args.open} item={args.item} categories={args.categories} themeAware={args.themeAware} />
  {/snippet}
</Story>
